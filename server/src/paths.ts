import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

/** Repository root (two levels up from server/src). */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url))

/** Directory holding runtime data (device memory, settings) and the OUI table. */
export const DATA_DIR = path.join(ROOT, 'data')

/** Built SPA served in production. */
export const PUBLIC_DIR = path.join(ROOT, 'server', 'public')

export const STORE_FILE = path.join(DATA_DIR, 'store.json')
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')
export const PRESENCE_FILE = path.join(DATA_DIR, 'presence.json')
export const OUI_FILE = path.join(DATA_DIR, 'oui.json')

export function ensureDataDir(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}
