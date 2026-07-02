import fs from 'node:fs'
import type { Device, Settings } from '../../../shared/types.js'
import { DEFAULT_SETTINGS } from '../../../shared/types.js'
import { STORE_FILE, SETTINGS_FILE, ensureDataDir } from '../paths.js'

interface StoreShape {
  devices: Record<string, Device>
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T
  } catch {
    return fallback
  }
}

function writeJsonAtomic(file: string, value: unknown): void {
  ensureDataDir()
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8')
  fs.renameSync(tmp, file)
}

// ---- Device memory ---------------------------------------------------------

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

let cache: StoreShape | null = null

function db(): StoreShape {
  if (!cache) {
    const raw = readJson<{ devices?: Record<string, Device> }>(STORE_FILE, {})
    // Load into a null-prototype map so a crafted device id (e.g. "__proto__")
    // can never pollute Object.prototype on read or write.
    const devices = Object.create(null) as Record<string, Device>
    for (const [id, device] of Object.entries(raw.devices ?? {})) {
      if (RESERVED_KEYS.has(id)) continue
      devices[id] = device
    }
    cache = { devices }
  }
  return cache
}

/** Own-property lookup that never resolves an inherited/reserved key. */
function ownDevice(id: string): Device | undefined {
  if (RESERVED_KEYS.has(id)) return undefined
  const devices = db().devices
  return Object.prototype.hasOwnProperty.call(devices, id) ? devices[id] : undefined
}

function persist(): void {
  writeJsonAtomic(STORE_FILE, db())
}

export function getDevices(): Device[] {
  return Object.values(db().devices).sort((a, b) => ipSort(a.ip, b.ip))
}

export function getDevice(id: string): Device | undefined {
  return ownDevice(id)
}

/**
 * Resolve the existing record a fresh observation belongs to, tolerating the
 * fact that a device's identity can flip between its MAC and an `ip:<addr>`
 * fallback across scans. Without this, a device first seen without an ARP entry
 * (ip-keyed) and later resolved to a MAC would be reported as a brand-new
 * device twice and leave a duplicate "ghost" behind.
 */
function findExisting(
  observed: { id: string; ip: string; mac: string | null },
): Device | undefined {
  const store = db()
  const direct = ownDevice(observed.id)
  if (direct) return direct
  if (observed.mac) {
    // We now know the MAC but previously stored this host under its IP.
    const ghost = ownDevice(`ip:${observed.ip}`)
    if (ghost) return ghost
  } else {
    // This scan couldn't resolve a MAC, but a MAC-keyed record already lives at
    // this IP — update that one instead of spawning an ip-keyed duplicate.
    for (const d of Object.values(store.devices)) {
      if (d.mac && d.ip === observed.ip) return d
    }
  }
  return undefined
}

/**
 * Merge a freshly observed device into memory. Returns the merged record and
 * whether it had never been seen before (drives the "unknown device" alarm).
 * User-set fields (label, trust) and firstSeen always survive a scan.
 */
export function upsertDevice(
  observed: Omit<Device, 'firstSeen' | 'lastSeen' | 'label' | 'trust' | 'online'> & {
    latencyMs: number | null
  },
  now: number,
): { device: Device; isNew: boolean } {
  const store = db()
  const existing = findExisting(observed)
  const isNew = !existing

  // Prefer a MAC-based id when we have one (most stable); otherwise keep the
  // existing record's id so labels/trust don't get stranded on a ghost.
  const targetId = observed.mac ? observed.id : (existing?.id ?? observed.id)

  const device: Device = {
    id: targetId,
    ip: observed.ip,
    mac: observed.mac ?? existing?.mac ?? null,
    isSelf: observed.isSelf,
    isGateway: observed.isGateway,
    latencyMs: observed.latencyMs,
    label: existing?.label ?? null,
    trust: existing?.trust ?? 'unknown',
    firstSeen: existing?.firstSeen ?? now,
    lastSeen: now,
    online: true,
    // Keep a previously discovered vendor/hostname/services if this scan
    // couldn't resolve one (a device may stay quiet on some scans).
    vendor: observed.vendor ?? existing?.vendor ?? null,
    hostname: observed.hostname ?? existing?.hostname ?? null,
    services: observed.services ?? existing?.services ?? null,
  }

  // Remove any stale key (the ip-keyed ghost we just migrated from).
  if (existing && existing.id !== targetId) delete store.devices[existing.id]
  store.devices[targetId] = device
  return { device, isNew }
}

/** A device seen within this window still counts as online even if it missed
 * the latest scan — power-saving phones drop ~half of all probes, so a single
 * miss shouldn't flip them offline. Truly-departed devices fall off after it. */
const ONLINE_GRACE_MS = 15 * 60 * 1000

/**
 * Update online status after a scan: online if it answered this scan, or if it
 * was seen recently (grace window). Everything else becomes offline (but is
 * still remembered).
 */
export function markOffline(onlineIds: Set<string>, now: number): void {
  for (const [id, device] of Object.entries(db().devices)) {
    device.online = onlineIds.has(id) || now - device.lastSeen < ONLINE_GRACE_MS
  }
}

export function updateDevice(
  id: string,
  patch: Partial<Pick<Device, 'label' | 'trust'>>,
): Device | undefined {
  const device = ownDevice(id)
  if (!device) return undefined
  if (patch.label !== undefined) device.label = patch.label
  if (patch.trust !== undefined) device.trust = patch.trust
  persist()
  return device
}

export function deleteDevice(id: string): boolean {
  if (!ownDevice(id)) return false
  delete db().devices[id]
  persist()
  return true
}

export function commit(): void {
  persist()
}

function ipSort(a: string, b: string): number {
  const na = a.split('.').map(Number)
  const nb = b.split('.').map(Number)
  for (let i = 0; i < 4; i++) {
    const d = (na[i] ?? 0) - (nb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

// ---- Settings --------------------------------------------------------------

let settingsCache: Settings | null = null

export function getSettings(): Settings {
  if (!settingsCache) {
    settingsCache = { ...DEFAULT_SETTINGS, ...readJson<Partial<Settings>>(SETTINGS_FILE, {}) }
  }
  return settingsCache
}

export function saveSettings(patch: Partial<Settings>): Settings {
  settingsCache = { ...getSettings(), ...patch }
  writeJsonAtomic(SETTINGS_FILE, settingsCache)
  return settingsCache
}

/** Settings sent to the browser must never include the secret API key. */
export function publicSettings(): Omit<Settings, 'aiApiKey'> & { aiKeySet: boolean } {
  const { aiApiKey, ...rest } = getSettings()
  return { ...rest, aiKeySet: aiApiKey.length > 0 }
}
