import { execFile } from 'node:child_process'
import os from 'node:os'

const platform = os.platform()

export interface PingResult {
  ip: string
  alive: boolean
  latencyMs: number | null
}

/**
 * Ping a single host once with a short timeout. Uses the system `ping` binary
 * so it works without elevated privileges on Windows, macOS and Linux.
 *
 * We rely on stdout inspection rather than exit codes: on Windows `ping` can
 * exit 0 even for "Destination host unreachable", so a positive result is only
 * trusted when a TTL / reply line is present.
 */
export function pingHost(ip: string, timeoutMs = 800): Promise<PingResult> {
  const args =
    platform === 'win32'
      ? ['-n', '1', '-w', String(timeoutMs), ip]
      : platform === 'darwin'
        ? ['-c', '1', '-t', '1', ip] // macOS: -t is TTL/deadline seconds
        : ['-c', '1', '-W', '1', ip] // linux: -W wait seconds

  return new Promise((resolve) => {
    execFile('ping', args, { timeout: timeoutMs + 1200, windowsHide: true }, (_err, stdout) => {
      const out = stdout ?? ''
      const alive = /ttl[=:]/i.test(out) || /bytes from/i.test(out)
      let latencyMs: number | null = null
      // Keyword-agnostic: Windows localises the "time" label (TR "süre", DE
      // "Zeit", …) and some locales use a comma decimal. Match "<n> ms" after
      // an = or < sign, which the "ms" unit anchors regardless of language.
      const m = out.match(/[=<]\s*([\d.,]+)\s*ms/i)
      if (m && m[1]) latencyMs = Number.parseFloat(m[1].replace(',', '.'))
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
  const concurrency = opts.concurrency ?? 48
  const timeoutMs = opts.timeoutMs ?? 800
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
