import { useCallback, useEffect, useState } from 'react'
import type { Device, ScanEvent } from '../../../shared/types'
import { fetchDevices, startScan as apiStartScan } from '../api'

export interface LogEntry {
  id: number
  kind: 'start' | 'found' | 'new' | 'done'
  ip?: string
  name?: string
  subnet?: string
  count?: number
}

export interface ScanState {
  devices: Record<string, Device>
  scanning: boolean
  progress: { done: number; total: number } | null
  subnet: string | null
  durationMs: number | null
  newIds: Set<string>
  log: LogEntry[]
  logSeq: number
  error: string | null
}

const INITIAL: ScanState = {
  devices: {},
  scanning: false,
  progress: null,
  subnet: null,
  durationMs: null,
  newIds: new Set(),
  log: [],
  logSeq: 0,
  error: null,
}

export function useScan() {
  const [state, setState] = useState<ScanState>(INITIAL)

  const setDevicesFromList = useCallback((list: Device[]) => {
    const map: Record<string, Device> = {}
    for (const d of list) map[d.id] = d
    setState((s) => ({ ...s, devices: map }))
  }, [])

  // Initial device load (device memory persists across restarts).
  useEffect(() => {
    fetchDevices().then(setDevicesFromList).catch(() => {})
  }, [setDevicesFromList])

  // Persistent SSE connection; the server streams live scan events here.
  useEffect(() => {
    const es = new EventSource('/api/scan/stream')
    es.onmessage = (msg) => {
      let event: ScanEvent
      try {
        event = JSON.parse(msg.data) as ScanEvent
      } catch {
        return
      }
      setState((s) => reduce(s, event))
      // After a scan, reconcile with the server's authoritative list so
      // remembered offline devices reappear and migrated id-ghosts are dropped.
      if (event.type === 'done') fetchDevices().then(setDevicesFromList).catch(() => {})
    }
    es.onerror = () => {
      // EventSource auto-reconnects; nothing to do.
    }
    return () => es.close()
  }, [setDevicesFromList])

  const startScan = useCallback(async () => {
    setState((s) => ({ ...s, error: null, newIds: new Set() }))
    try {
      await apiStartScan()
    } catch (err) {
      setState((s) => ({ ...s, error: err instanceof Error ? err.message : String(err) }))
    }
  }, [])

  const patchLocal = useCallback((device: Device) => {
    setState((s) => ({ ...s, devices: { ...s.devices, [device.id]: device } }))
  }, [])

  const removeLocal = useCallback((id: string) => {
    setState((s) => {
      const devices = { ...s.devices }
      delete devices[id]
      const newIds = new Set(s.newIds)
      newIds.delete(id)
      return { ...s, devices, newIds }
    })
  }, [])

  const dismissAlarm = useCallback(() => {
    setState((s) => ({ ...s, newIds: new Set() }))
  }, [])

  return { state, startScan, patchLocal, removeLocal, dismissAlarm }
}

/** Prepend a log entry, keeping the reducer pure (safe under StrictMode). */
function withLog(s: ScanState, entry: Omit<LogEntry, 'id'>): Pick<ScanState, 'log' | 'logSeq'> {
  return {
    log: [{ id: s.logSeq, ...entry }, ...s.log].slice(0, 60),
    logSeq: s.logSeq + 1,
  }
}

function reduce(s: ScanState, event: ScanEvent): ScanState {
  switch (event.type) {
    case 'start':
      // Background heartbeats refresh quietly: no spinner, no progress bar, no
      // log spam, and the existing unknown-device alarm is preserved.
      if (event.trigger === 'heartbeat') {
        return { ...s, subnet: event.subnet, error: null }
      }
      return {
        ...s,
        scanning: true,
        progress: { done: 0, total: event.total },
        subnet: event.subnet,
        durationMs: null,
        newIds: new Set(),
        error: null,
        ...withLog(s, { kind: 'start', subnet: event.subnet }),
      }
    case 'progress':
      // Only a visible (manual) scan drives the progress bar.
      return s.scanning ? { ...s, progress: { done: event.scanned, total: event.total } } : s
    case 'device': {
      const name =
        event.device.label || event.device.hostname || event.device.vendor || event.device.ip
      const newIds = new Set(s.newIds)
      if (event.isNew && !event.device.isSelf) newIds.add(event.device.id)
      const next = { ...s, devices: { ...s.devices, [event.device.id]: event.device }, newIds }
      // Log every device on a manual scan; on a heartbeat only log new arrivals.
      if (event.isNew || s.scanning) {
        return { ...next, ...withLog(s, { kind: event.isNew ? 'new' : 'found', ip: event.device.ip, name }) }
      }
      return next
    }
    case 'done': {
      // Keep remembered devices visible. A device stays "online" if it answered
      // recently (grace window), so a power-saving phone that missed this one
      // scan doesn't flicker offline. A server refetch reconciles afterwards.
      const GRACE_MS = 15 * 60 * 1000
      const map: Record<string, Device> = {}
      for (const [id, d] of Object.entries(s.devices)) {
        map[id] = { ...d, online: event.ts - d.lastSeen < GRACE_MS }
      }
      for (const d of event.devices) map[d.id] = d
      const next = { ...s, devices: map, progress: null }
      if (s.scanning) {
        return {
          ...next,
          scanning: false,
          durationMs: event.durationMs,
          ...withLog(s, { kind: 'done', count: event.devices.length }),
        }
      }
      return next // heartbeat: merge quietly
    }
    case 'error':
      return { ...s, scanning: false, progress: null, error: event.message }
    default:
      return s
  }
}
