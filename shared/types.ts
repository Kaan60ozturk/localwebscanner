// Shared types used by both the server and the web client.

/** How much we trust a device the radar has seen. */
export type TrustLevel = 'trusted' | 'unknown' | 'blocked'

/**
 * A capability a device advertises about itself over SSDP/mDNS multicast — the
 * device broadcasts these publicly on the LAN, so reading them is fully passive
 * (no interception). `id` is a normalised token the UI localises (e.g. 'cast',
 * 'printer', 'dlna-media'); `raw` keeps the original header for debugging.
 */
export interface DeviceService {
  kind: 'ssdp' | 'mdns'
  id: string
  raw?: string
}

/** A device as stored in device memory (persisted across scans). */
export interface Device {
  /** Stable identity. MAC when known, otherwise `ip:<address>` as a fallback key. */
  id: string
  /** Normalised MAC address (lowercase, colon-separated) or null when unresolved. */
  mac: string | null
  /** Most recently observed IPv4 address. */
  ip: string
  /** Vendor resolved from the MAC OUI prefix, or null. */
  vendor: string | null
  /** Friendly hostname from mDNS/DNS if discovered. */
  hostname: string | null
  /** User-assigned name; overrides hostname/vendor in the UI when set. */
  label: string | null
  /** User-set trust level. New devices start as `unknown`. */
  trust: TrustLevel
  /** Whether this is the machine running EvRadar. */
  isSelf: boolean
  /** Whether this is the network gateway (router). */
  isGateway: boolean
  /** Epoch ms of the first time this device was ever seen. */
  firstSeen: number
  /** Epoch ms of the most recent sighting. */
  lastSeen: number
  /** Whether the device responded in the most recent scan. */
  online: boolean
  /** Round-trip latency in ms from the last successful ping, or null. */
  latencyMs: number | null
  /** Services the device advertises over SSDP/mDNS, or null if none/unscanned. */
  services?: DeviceService[] | null
}

/** A live event streamed from the server while a scan runs. */
export type ScanEvent =
  | { type: 'start'; total: number; subnet: string; ts: number; trigger: 'manual' | 'heartbeat' }
  | { type: 'progress'; scanned: number; total: number }
  | { type: 'device'; device: Device; isNew: boolean }
  | { type: 'done'; devices: Device[]; durationMs: number; ts: number }
  | { type: 'error'; message: string }

/** Per-device activity history: how often it was seen online by hour of day. */
export interface DevicePresence {
  /** 24 slots — times this device was seen online in that hour of the day. */
  hours: number[]
  /** 24 slots — total scans recorded in that hour of the day (the denominator). */
  hourSamples: number[]
}

/** Persisted user settings. */
export interface Settings {
  language: 'tr' | 'en'
  theme: 'dark' | 'light'
  /** AI provider for optional enrichment. */
  aiProvider: 'none' | 'openai' | 'anthropic'
  /** BYOK API key. Stored locally only; never sent anywhere except the chosen provider. */
  aiApiKey: string
  aiModel: string
  /** Opt-in background heartbeat that re-scans periodically to catch devices as they wake. */
  presenceMonitoring: boolean
  /** Minutes between background scans when monitoring is on. */
  presenceIntervalMinutes: number
  /** Browser notification when a never-before-seen device joins. */
  notifyNewDevices: boolean
}

export interface AiIdentifyRequest {
  mac: string | null
  vendor: string | null
  hostname: string | null
  ip: string
}

export interface AiIdentifyResult {
  /** Best-guess human label for what this device probably is. */
  guess: string
  /** One-line rationale in the user's language. */
  reasoning: string
  /** Optional short security note (e.g. "unexpected device — verify it's yours"). */
  securityNote: string | null
}

export const DEFAULT_SETTINGS: Settings = {
  language: 'tr',
  theme: 'dark',
  aiProvider: 'none',
  aiApiKey: '',
  aiModel: '',
  presenceMonitoring: false,
  presenceIntervalMinutes: 5,
  notifyNewDevices: false,
}
