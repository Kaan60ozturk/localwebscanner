import type { Device } from '../../shared/types'
import { isPrivateMac } from '../../shared/mac'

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
