/**
 * Regenerate data/oui.json from the authoritative IEEE MA-L registry.
 *
 *   npm run update-oui
 *
 * The registry maps the first three bytes of a MAC address (the OUI) to the
 * organisation that owns it. EvRadar ships a snapshot so it works offline;
 * run this to refresh it. Output is keyed by uppercase 6-hex prefix.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.join(fileURLToPath(new URL('../data/', import.meta.url)), 'oui.json')

const SOURCES = [
  'https://standards-oui.ieee.org/oui/oui.csv',
  'https://standards-oui.ieee.org/oui/oui.csv', // retried; IEEE occasionally rate-limits
]

/** Parse a single CSV line into fields, honouring double-quoted values. */
function parseCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      out.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

function cleanVendor(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 60)
}

async function fetchCsv(): Promise<string> {
  let lastErr: unknown
  for (const url of SOURCES) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'evradar-oui-updater' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (err) {
      lastErr = err
    }
  }
  throw new Error(`Could not download OUI registry: ${lastErr}`)
}

async function main() {
  process.stdout.write('Downloading IEEE OUI registry…\n')
  const csv = await fetchCsv()
  const lines = csv.split(/\r?\n/)
  const table: Record<string, string> = {}

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    if (!line) continue
    const fields = parseCsvLine(line)
    // Columns: Registry, Assignment (6-hex OUI), Organization Name, Address
    const assignment = fields[1]?.trim().toUpperCase()
    const org = fields[2]
    if (!assignment || assignment.length !== 6 || !/^[0-9A-F]{6}$/.test(assignment)) continue
    if (!org) continue
    table[assignment] = cleanVendor(org)
  }

  const count = Object.keys(table).length
  if (count < 1000) throw new Error(`Parsed only ${count} entries — registry format may have changed`)

  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, JSON.stringify(table), 'utf8')
  process.stdout.write(`Wrote ${count} vendor prefixes to ${OUT}\n`)
}

main().catch((err) => {
  process.stderr.write(`update-oui failed: ${err instanceof Error ? err.message : String(err)}\n`)
  process.exit(1)
})
