import { scanManager } from './scanManager.js'
import { getSettings } from '../store/store.js'

/**
 * Opt-in background heartbeat. Re-runs the scan on an interval so devices are
 * caught whenever they briefly wake — a one-shot scan only sees who is awake at
 * that instant. Uses recursive setTimeout (never setInterval) so the next run
 * is armed only after the current one finishes, and skips while a scan is
 * already in flight, so heartbeats never stack up on a slow network.
 */
let timer: ReturnType<typeof setTimeout> | null = null
let stopped = true

function intervalMs(): number {
  const min = getSettings().presenceIntervalMinutes || 5
  return Math.max(1, Math.min(min, 1440)) * 60_000
}

function arm(delayMs: number): void {
  if (stopped) return
  timer = setTimeout(runOnce, delayMs)
}

async function runOnce(): Promise<void> {
  if (stopped) return
  try {
    if (!scanManager.isRunning()) await scanManager.start(Date.now(), 'heartbeat')
  } catch {
    /* a failed heartbeat should never kill the loop */
  }
  arm(intervalMs())
}

export function startScheduler(): void {
  if (!stopped) return
  stopped = false
  arm(4000) // first heartbeat shortly after enabling, then on the interval
}

export function stopScheduler(): void {
  stopped = true
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

/** Bring the scheduler in line with the current settings (called on settings change). */
export function reconcileScheduler(): void {
  stopScheduler()
  if (getSettings().presenceMonitoring) startScheduler()
}
