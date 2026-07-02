import { execFile } from 'node:child_process'
import os from 'node:os'

const platform = os.platform()

export interface ArpEntry {
  ip: string
  mac: string
}

/** Normalise any MAC spelling (`AA-BB-C`, `a:b:c:...`) to `aa:bb:cc:dd:ee:ff`. */
export function normaliseMac(raw: string): string | null {
  const parts = raw.trim().split(/[:-]/)
  if (parts.length !== 6) return null
  const octets: string[] = []
  for (const p of parts) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(p)) return null
    octets.push(p.padStart(2, '0').toLowerCase())
  }
  return octets.join(':')
}

/** Broadcast, all-zero and multicast MACs are not real endpoints — drop them. */
export function isRealUnicastMac(mac: string): boolean {
  if (mac === 'ff:ff:ff:ff:ff:ff' || mac === '00:00:00:00:00:00') return false
  const first = Number.parseInt(mac.slice(0, 2), 16)
  // Least-significant bit of the first octet set => multicast.
  if ((first & 0x01) === 1) return false
  return true
}

/** A locally-administered MAC (privacy/random address) has the 0x02 bit set. */
export function isLocallyAdministered(mac: string): boolean {
  const first = Number.parseInt(mac.slice(0, 2), 16)
  return (first & 0x02) === 2
}

function isBroadcastOrMulticastIp(ip: string): boolean {
  if (ip.endsWith('.255')) return true
  const first = Number.parseInt(ip.split('.')[0] ?? '0', 10)
  return first >= 224 // 224.0.0.0+ multicast / reserved
}

/**
 * Pull IP↔MAC pairs out of `arp -a` (Windows/macOS) or `ip neigh` (Linux),
 * whichever is available, with a regex tolerant of every layout. The ARP cache
 * is the real source of truth — a ping sweep only exists to populate it.
 */
export async function readArpTable(): Promise<ArpEntry[]> {
  const raw = await runArpCommand()
  const seen = new Map<string, string>() // ip -> mac (last wins)

  // Match "<ipv4> ... <mac>" on a single line, in either order, any separator.
  const lineRe =
    /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})[^\n]*?([0-9a-fA-F]{1,2}(?:[:-][0-9a-fA-F]{1,2}){5})|([0-9a-fA-F]{1,2}(?:[:-][0-9a-fA-F]{1,2}){5})[^\n]*?(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/g

  for (const line of raw.split(/\r?\n/)) {
    lineRe.lastIndex = 0
    const m = lineRe.exec(line)
    if (!m) continue
    const ip = m[1] ?? m[4]
    const macRaw = m[2] ?? m[3]
    if (!ip || !macRaw) continue
    if (isBroadcastOrMulticastIp(ip)) continue
    const mac = normaliseMac(macRaw)
    if (!mac || !isRealUnicastMac(mac)) continue
    seen.set(ip, mac)
  }

  return [...seen.entries()].map(([ip, mac]) => ({ ip, mac }))
}

function runArpCommand(): Promise<string> {
  if (platform === 'linux') {
    return execToString('ip', ['neigh']).catch(() => execToString('arp', ['-a']))
  }
  return execToString('arp', ['-a'])
}

function execToString(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      if (err && !stdout) reject(err)
      else resolve(stdout ?? '')
    })
  })
}
