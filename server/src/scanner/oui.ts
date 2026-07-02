import fs from 'node:fs'
import { OUI_FILE } from '../paths.js'
import { isPrivateMac } from '../../../shared/mac.js'

let table: Record<string, string> | null = null

function load(): Record<string, string> {
  if (table) return table
  try {
    const raw = fs.readFileSync(OUI_FILE, 'utf8')
    table = JSON.parse(raw) as Record<string, string>
  } catch {
    table = {}
  }
  return table
}

/**
 * Resolve a MAC address to a vendor name using its OUI (first three octets).
 * Returns null when the prefix is unknown or the MAC is locally administered
 * (a randomised privacy address carries no real vendor).
 */
export function lookupVendor(mac: string | null): string | null {
  if (!mac) return null
  // A randomised/locally-administered MAC carries no real vendor — never return
  // a coincidental OUI match for one.
  if (isPrivateMac(mac)) return null
  const key = mac.replace(/[:-]/g, '').slice(0, 6).toUpperCase()
  if (key.length !== 6) return null
  return load()[key] ?? null
}

/** Number of OUI prefixes currently loaded — surfaced in the About panel. */
export function ouiCount(): number {
  return Object.keys(load()).length
}
