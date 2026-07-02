import type { Device } from '../../shared/types'
import { isPrivateMac } from '../../shared/mac'

export type DeviceCategory =
  | 'self'
  | 'router'
  | 'phone'
  | 'laptop'
  | 'desktop'
  | 'tv'
  | 'speaker'
  | 'printer'
  | 'console'
  | 'camera'
  | 'nas'
  | 'iot'
  | 'unknown'

/**
 * Best-effort device category from what we know: advertised services (strongest
 * signal), then the gateway/self flags, then vendor/hostname keywords, then a
 * private-MAC = phone fallback. Drives both the list icon and the hologram shape.
 */
export function deviceType(d: Device): DeviceCategory {
  if (d.isSelf) return 'self'
  const svc = new Set((d.services ?? []).map((s) => s.id))
  if (d.isGateway || svc.has('router')) return 'router'
  if (svc.has('printer')) return 'printer'
  if (svc.has('camera')) return 'camera'
  if (svc.has('nas') || svc.has('dlna-media')) return 'nas'
  if (svc.has('cast') || svc.has('smarttv') || svc.has('renderer') || svc.has('roku')) return 'tv'
  if (svc.has('sonos') || svc.has('airplay') || svc.has('spotify')) return 'speaker'

  const t = `${d.label ?? ''} ${d.hostname ?? ''} ${d.vendor ?? ''}`.toLowerCase()
  const rules: [DeviceCategory, RegExp][] = [
    ['console', /xbox|playstation|\bps[45]\b|nintendo|\bswitch\b/],
    ['camera', /camera|hikvision|dahua|reolink|\bwyze\b|nest ?cam|\bring\b|foscam/],
    ['printer', /printer|laserjet|officejet|deskjet|\bepson\b|brother|\benvy\b|\bmfc\b/],
    ['speaker', /sonos|\becho\b|alexa|homepod|nest ?(audio|mini)|google ?home|\bbose\b|\bjbl\b|harman|soundbar/],
    ['tv', /\btv\b|bravia|webos|tizen|roku|chromecast|fire ?tv|shield|aquos|vestel|philips ?tv|smart ?tv/],
    ['nas', /synology|diskstation|\bqnap\b|truenas|freenas|\bnas\b/],
    ['router', /router|gateway|modem|unifi|ubiquiti|mikrotik|netgear|access ?point/],
    ['laptop', /macbook|\bmbp\b|thinkpad|latitude|elitebook|laptop|notebook|ideapad|zenbook/],
    ['desktop', /\bimac\b|desktop|workstation|mac ?mini|mac ?studio/],
    ['phone', /iphone|android|pixel|galaxy|redmi|\boneplus\b|\boppo\b|\bvivo\b|realme|ipad|tablet|\bphone\b/],
    ['iot', /esp(32|8266)?|espressif|tuya|sonoff|shelly|\bhue\b|tasmota|raspberry|\brpi\b|smart ?(plug|bulb|home)/],
  ]
  for (const [cat, re] of rules) if (re.test(t)) return cat

  if (/apple/.test(t)) return 'phone' // most Apple devices on home nets are phones
  if (isPrivateMac(d.mac)) return 'phone' // phones randomise their MAC
  return 'unknown'
}

/** Best display name for a device: user label > hostname > vendor > IP. */
export function deviceName(d: Device, unknownVendor: string): string {
  if (d.label) return d.label
  if (d.hostname) return d.hostname.replace(/\.(local|lan|home)$/i, '')
  if (d.vendor) return d.vendor
  if (d.mac && isPrivateMac(d.mac)) return unknownVendor
  return d.ip
}

/** Which categorical CSS variable a vendor maps to (stable by name). */
export function seriesVar(index: number): string {
  return `var(--series-${(index % 8) + 1})`
}

export function ipSort(a: string, b: string): number {
  const na = a.split('.').map(Number)
  const nb = b.split('.').map(Number)
  for (let i = 0; i < 4; i++) {
    const d = (na[i] ?? 0) - (nb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}
