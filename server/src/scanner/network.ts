import os from 'node:os'

export interface LocalNetwork {
  /** This machine's IPv4 address on the chosen interface. */
  address: string
  /** Netmask, e.g. 255.255.255.0. */
  netmask: string
  /** CIDR string for display, e.g. 192.168.1.0/24. */
  cidr: string
  /** MAC address of the chosen interface, if exposed by the OS. */
  mac: string | null
  /** All host IPv4 addresses to probe (excludes network + broadcast + self). */
  hosts: string[]
  /** The gateway/router address (best-effort: .1 of the subnet). */
  gatewayGuess: string
}

function ipToInt(ip: string): number {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10))
  return ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0
}

function intToIp(n: number): string {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff].join('.')
}

function maskToPrefix(netmask: string): number {
  return ipToInt(netmask)
    .toString(2)
    .split('')
    .filter((b) => b === '1').length
}

function isPrivate(ip: string): boolean {
  return (
    ip.startsWith('192.168.') ||
    ip.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  )
}

/** Adapter names that belong to virtual switches, VPNs, and hypervisors — not
 * the physical LAN we want to scan. Matched against the interface name. */
const VIRTUAL_ADAPTER = /vethernet|wsl|hyper-?v|virtualbox|vmware|vmnet|docker|loopback|tailscale|zerotier|hamachi|tap-windows|npcap|utun|bridge/i

interface Candidate {
  info: os.NetworkInterfaceInfoIPv4
  name: string
}

/** Lower is better: strongly prefer a private, physical (non-virtual) NIC. */
function rank(c: Candidate): number {
  let score = 0
  if (isPrivate(c.info.address)) score -= 4
  if (VIRTUAL_ADAPTER.test(c.name)) score += 3
  if (c.info.address.startsWith('192.168.56.')) score += 3 // VirtualBox host-only default
  return score
}

/**
 * Pick the interface most likely carrying real LAN traffic and enumerate the
 * addresses worth probing. Prefers a private (RFC1918) physical NIC and
 * deprioritises virtual adapters (WSL/Hyper-V/VirtualBox/VMware/Docker), which
 * otherwise cause the scan to probe an empty virtual subnet. Skips loopback /
 * link-local and caps very large subnets to /24 so a scan stays fast.
 */
export function detectLocalNetwork(): LocalNetwork {
  const ifaces = os.networkInterfaces()
  const candidates: Candidate[] = []

  for (const [name, infos] of Object.entries(ifaces)) {
    if (!infos) continue
    for (const info of infos) {
      if (info.family !== 'IPv4') continue
      if (info.internal) continue
      if (info.address.startsWith('169.254.')) continue // link-local
      candidates.push({ info: info as os.NetworkInterfaceInfoIPv4, name })
    }
  }

  if (candidates.length === 0) {
    throw new Error(
      'No active LAN network interface found. Connect to Wi-Fi or Ethernet and try again.',
    )
  }

  const chosen = [...candidates].sort((a, b) => rank(a) - rank(b))[0]!.info

  const addressInt = ipToInt(chosen.address)
  let prefix = maskToPrefix(chosen.netmask)

  // Clamp to a /24 for anything wider than ~1022 hosts to keep scans quick.
  if (prefix < 24) prefix = 24

  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  const networkInt = (addressInt & maskInt) >>> 0
  const broadcastInt = (networkInt | (~maskInt >>> 0)) >>> 0

  const hosts: string[] = []
  for (let i = networkInt + 1; i < broadcastInt; i++) {
    const ip = intToIp(i)
    if (ip === chosen.address) continue // don't ping ourselves
    hosts.push(ip)
  }

  return {
    address: chosen.address,
    netmask: chosen.netmask,
    cidr: `${intToIp(networkInt)}/${prefix}`,
    mac: chosen.mac && chosen.mac !== '00:00:00:00:00:00' ? chosen.mac.toLowerCase() : null,
    hosts,
    gatewayGuess: intToIp(networkInt + 1),
  }
}
