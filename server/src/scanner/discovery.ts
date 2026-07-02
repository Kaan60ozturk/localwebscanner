import dgram from 'node:dgram'
import type { DeviceService } from '../../../shared/types.js'

const SSDP_ADDR = '239.255.255.250'
const SSDP_PORT = 1900

/**
 * Passive-ish SSDP discovery: broadcast a standard M-SEARCH and collect the
 * unicast replies devices send back describing themselves. Devices advertise
 * these capabilities publicly on the LAN, so this never touches anyone's
 * traffic — it only reads what each device announces about itself.
 *
 * Returns a map of IP → the services it advertises. Fails soft: any socket
 * error (permissions, multicast filtered, port busy) resolves to an empty map
 * so a scan is never blocked by discovery.
 */
export function discoverServices(
  interfaceAddr: string,
  timeoutMs = 2500,
): Promise<Map<string, DeviceService[]>> {
  return new Promise((resolve) => {
    const byIp = new Map<string, Map<string, DeviceService>>()
    let done = false

    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })

    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      try {
        socket.close()
      } catch {
        /* already closed */
      }
      const out = new Map<string, DeviceService[]>()
      for (const [ip, services] of byIp) out.set(ip, [...services.values()])
      resolve(out)
    }

    const timer = setTimeout(finish, timeoutMs)

    socket.on('error', finish)

    socket.on('message', (msg, rinfo) => {
      const services = classify(msg.toString('utf8'))
      if (services.length === 0) return
      let bucket = byIp.get(rinfo.address)
      if (!bucket) {
        bucket = new Map()
        byIp.set(rinfo.address, bucket)
      }
      for (const s of services) if (!bucket.has(s.id)) bucket.set(s.id, s)
    })

    socket.on('listening', () => {
      try {
        socket.setMulticastInterface(interfaceAddr)
      } catch {
        /* fall back to the default interface */
      }
      // Two search targets: everything, plus root devices (some devices only
      // answer one). Sent twice for reliability against UDP loss.
      const search = (st: string) => {
        const payload = Buffer.from(
          [
            'M-SEARCH * HTTP/1.1',
            `HOST: ${SSDP_ADDR}:${SSDP_PORT}`,
            'MAN: "ssdp:discover"',
            'MX: 1',
            `ST: ${st}`,
            '',
            '',
          ].join('\r\n'),
        )
        try {
          socket.send(payload, SSDP_PORT, SSDP_ADDR)
        } catch {
          /* ignore transient send errors */
        }
      }
      search('ssdp:all')
      search('upnp:rootdevice')
      setTimeout(() => {
        if (!done) {
          search('ssdp:all')
        }
      }, 350)
    })

    try {
      // Bind an ephemeral port on the LAN interface; unicast replies land here.
      socket.bind(0, interfaceAddr)
    } catch {
      finish()
    }
  })
}

/** Map SSDP response headers to normalised service ids the UI can localise. */
function classify(response: string): DeviceService[] {
  const st = header(response, 'ST') ?? header(response, 'NT') ?? ''
  const server = header(response, 'SERVER') ?? ''
  const usn = header(response, 'USN') ?? ''
  const text = `${st} ${server} ${usn}`.toLowerCase()

  const ids = new Set<string>()
  const add = (cond: boolean, id: string) => {
    if (cond) ids.add(id)
  }

  add(text.includes('dial-multiscreen') || text.includes('chromecast'), 'cast')
  add(text.includes('roku'), 'roku')
  add(text.includes('sonos'), 'sonos')
  add(text.includes('spotify'), 'spotify')
  add(text.includes('airplay') || text.includes('raop') || text.includes('airtunes'), 'airplay')
  add(
    text.includes('internetgatewaydevice') ||
      text.includes('wandevice') ||
      text.includes('wanconnectiondevice'),
    'router',
  )
  add(text.includes('mediarenderer'), 'renderer')
  add(text.includes('mediaserver') || text.includes('contentdirectory'), 'dlna-media')
  add(text.includes('printer') || text.includes(':ipp') || text.includes('ipp:'), 'printer')
  add(
    text.includes('tvdevice') ||
      text.includes('webos') ||
      text.includes('bravia') ||
      text.includes('aquos') ||
      text.includes('vieramanager') ||
      text.includes('samsung') && text.includes('tv'),
    'smarttv',
  )
  add(
    text.includes('synology') ||
      text.includes('diskstation') ||
      text.includes('qnap') ||
      text.includes('freenas') ||
      text.includes('truenas'),
    'nas',
  )
  add(text.includes('homekit') || text.includes('hap.'), 'homekit')
  add(
    text.includes('onvif') || text.includes('hikvision') || text.includes('dahua') || text.includes('ipcamera'),
    'camera',
  )

  // Fall back to a generic UPnP marker so at least "advertises services" shows.
  if (ids.size === 0 && (st || server)) ids.add('upnp')

  return [...ids].map((id) => ({ kind: 'ssdp' as const, id, raw: st || server || undefined }))
}

function header(response: string, name: string): string | null {
  const re = new RegExp(`^${name}\\s*:\\s*(.+)$`, 'im')
  const m = response.match(re)
  return m && m[1] ? m[1].trim() : null
}
