import { execFile } from 'node:child_process'
import os from 'node:os'

const platform = os.platform()

export interface PingResult {
  ip: string
  alive: boolean
  latencyMs: number | null
}

/**
 * Ping a single host with a short timeout. Uses the system `ping` binary so it
 * works without elevated privileges on Windows, macOS and Linux.
 *
 * Two echoes are sent per host on purpose: phones and tablets in Wi-Fi
 * power-save can take 500ms–2s to wake on first contact, so the first packet
 * wakes the radio and the second catches the reply — a single probe misses
 * most sleeping devices. We rely on stdout inspection rather than exit codes:
 * Windows `ping` can exit 0 even for "Destination host unreachable", so a hit
 * is only trusted when a TTL / reply line is present.
 */
export function pingHost(ip: string, timeoutMs = 1000): Promise<PingResult> {
  const args =
    platform === 'win32'
      ? ['-n', '2', '-w', String(timeoutMs), ip]
      : platform === 'darwin'
        ? ['-c', '2', '-t', '3', ip] // macOS: -t = total seconds before exit
        : ['-c', '2', '-W', '1', ip] // linux: -W wait seconds per reply

  return new Promise((resolve) => {
    execFile('ping', args, { timeout: timeoutMs * 2 + 1500, windowsHide: true }, (_err, stdout) => {
      const out = stdout ?? ''
      const alive = /ttl[=:]/i.test(out) || /bytes from/i.test(out)
      let latencyMs: number | null = null
      // Keyword-agnostic: Windows localises the "time" label (TR "süre", DE
      // "Zeit", …) and some locales use a comma decimal. Match "<n> ms" after
      // an = or < sign, which the "ms" unit anchors regardless of language.
      // Take the minimum across both echoes — the first often reflects the
      // radio waking up, so the warmed reply is the more representative latency.
      for (const m of out.matchAll(/[=<]\s*([\d.,]+)\s*ms/gi)) {
        const v = Number.parseFloat((m[1] ?? '').replace(',', '.'))
        if (Number.isFinite(v)) latencyMs = latencyMs == null ? v : Math.min(latencyMs, v)
      }
      resolve({ ip, alive, latencyMs })
    })
  })
}

/**
 * Ping every host with a bounded concurrency pool, reporting progress as each
 * probe settles. Returns only the hosts that answered.
 */
export async function pingSweep(
  hosts: string[],
  opts: { concurrency?: number; timeoutMs?: number; onProgress?: (done: number, total: number) => void } = {},
): Promise<PingResult[]> {
  const concurrency = opts.concurrency ?? 56
  const timeoutMs = opts.timeoutMs ?? 1000
  const total = hosts.length
  const results: PingResult[] = []
  let index = 0
  let done = 0

  async function worker() {
    while (index < hosts.length) {
      const ip = hosts[index++]!
      const res = await pingHost(ip, timeoutMs)
      done++
      opts.onProgress?.(done, total)
      if (res.alive) results.push(res)
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, hosts.length) }, () => worker())
  await Promise.all(workers)
  return results
}
