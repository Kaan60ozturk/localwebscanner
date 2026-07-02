import fs from 'node:fs'
import type { Device, DevicePresence } from '../../../shared/types.js'
import { PRESENCE_FILE, ensureDataDir } from '../paths.js'

/**
 * Bounded per-device activity history. For each device we keep a fixed 24-slot
 * hour-of-day histogram of how often it was seen online, plus a global sample
 * count per hour (the denominator). Storage is bounded forever (~200 bytes per
 * device) — we never log raw per-scan samples.
 */
interface DeviceRow {
  hours: number[] // 24
  firstTs: number
  lastTs: number
}
interface PresenceStore {
  hourSamples: number[] // 24
  devices: Record<string, DeviceRow>
}

const NINETY_DAYS = 90 * 86400000

function zeros(): number[] {
  return new Array(24).fill(0)
}

let cache: PresenceStore | null = null

function db(): PresenceStore {
  if (!cache) {
    let raw: Partial<PresenceStore> = {}
    try {
      raw = JSON.parse(fs.readFileSync(PRESENCE_FILE, 'utf8')) as Partial<PresenceStore>
    } catch {
      raw = {}
    }
    const devices = Object.create(null) as Record<string, DeviceRow>
    for (const [id, row] of Object.entries(raw.devices ?? {})) {
      if (id === '__proto__' || id === 'constructor' || id === 'prototype') continue
      devices[id] = {
        hours: normalise(row?.hours),
        firstTs: row?.firstTs ?? 0,
        lastTs: row?.lastTs ?? 0,
      }
    }
    cache = { hourSamples: normalise(raw.hourSamples), devices }
  }
  return cache
}

function normalise(arr: number[] | undefined): number[] {
  const out = zeros()
  if (Array.isArray(arr)) for (let i = 0; i < 24; i++) out[i] = Number(arr[i]) || 0
  return out
}

function persist(): void {
  ensureDataDir()
  const tmp = `${PRESENCE_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(db()), 'utf8')
  fs.renameSync(tmp, PRESENCE_FILE)
}

/** Fold one completed scan into the activity history (one write per scan). */
export function recordPresenceSample(devices: Device[], now: number): void {
  const store = db()
  const hour = new Date(now).getHours()
  store.hourSamples[hour] = (store.hourSamples[hour] ?? 0) + 1

  for (const d of devices) {
    if (!d.online || d.isSelf) continue
    let row = store.devices[d.id]
    if (!row) {
      row = { hours: zeros(), firstTs: now, lastTs: now }
      store.devices[d.id] = row
    }
    row.hours[hour] = (row.hours[hour] ?? 0) + 1
    row.lastTs = now
  }

  // Retention: forget devices not seen in 90 days.
  for (const [id, row] of Object.entries(store.devices)) {
    if (now - row.lastTs > NINETY_DAYS) delete store.devices[id]
  }

  persist()
}

export function getDevicePresence(id: string): DevicePresence | null {
  const store = db()
  if (id === '__proto__' || !Object.prototype.hasOwnProperty.call(store.devices, id)) return null
  return { hours: store.devices[id]!.hours, hourSamples: store.hourSamples }
}
