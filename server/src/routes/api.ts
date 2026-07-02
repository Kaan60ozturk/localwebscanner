import { Router } from 'express'
import type { Request, Response } from 'express'
import type { ScanEvent, TrustLevel } from '../../../shared/types.js'
import { scanManager } from '../scanner/scanManager.js'
import { detectLocalNetwork } from '../scanner/network.js'
import { ouiCount } from '../scanner/oui.js'
import { reconcileScheduler } from '../scanner/scheduler.js'
import {
  getDevices,
  getDevice,
  updateDevice,
  deleteDevice,
  getSettings,
  saveSettings,
  publicSettings,
} from '../store/store.js'
import { getDevicePresence } from '../store/presence.js'
import { identifyDevice, testConnection } from '../ai/ai.js'

export const api = Router()

// ---- Network / devices -----------------------------------------------------

api.get('/network', (_req, res) => {
  try {
    const net = detectLocalNetwork()
    res.json({ subnet: net.cidr, address: net.address, gatewayGuess: net.gatewayGuess })
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) })
  }
})

api.get('/devices', (_req, res) => {
  res.json({ devices: getDevices() })
})

api.patch('/devices/:id', (req, res) => {
  const patch: { label?: string | null; trust?: TrustLevel } = {}
  if (typeof req.body?.label === 'string' || req.body?.label === null) patch.label = req.body.label
  if (['trusted', 'unknown', 'blocked'].includes(req.body?.trust)) patch.trust = req.body.trust
  const device = updateDevice(req.params.id, patch)
  if (!device) return res.status(404).json({ error: 'Device not found' })
  res.json({ device })
})

api.delete('/devices/:id', (req, res) => {
  const ok = deleteDevice(req.params.id)
  if (!ok) return res.status(404).json({ error: 'Device not found' })
  res.json({ ok: true })
})

api.get('/devices/:id/presence', (req, res) => {
  const presence = getDevicePresence(req.params.id)
  res.json({ presence })
})

// ---- Scanning --------------------------------------------------------------

api.post('/scan', (_req, res) => {
  const already = scanManager.isRunning()
  if (!already) void scanManager.start()
  res.json({ running: true, alreadyRunning: already })
})

api.get('/scan/stream', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.write(': connected\n\n')

  const send = (event: ScanEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`)
  }

  // If a scan is already in flight (e.g. started from another tab), replay what
  // has happened so far so this client's radar catches up.
  if (scanManager.isRunning()) {
    for (const event of scanManager.getBuffer()) send(event)
  }

  scanManager.on('event', send)
  const keepAlive = setInterval(() => res.write(': ping\n\n'), 20000)

  req.on('close', () => {
    clearInterval(keepAlive)
    scanManager.off('event', send)
    res.end()
  })
})

// ---- Settings --------------------------------------------------------------

api.get('/settings', (_req, res) => {
  res.json({ settings: publicSettings() })
})

api.put('/settings', (req, res) => {
  const body = req.body ?? {}
  const patch: Record<string, unknown> = {}
  if (body.language === 'tr' || body.language === 'en') patch.language = body.language
  if (body.theme === 'dark' || body.theme === 'light') patch.theme = body.theme
  if (['none', 'openai', 'anthropic'].includes(body.aiProvider)) patch.aiProvider = body.aiProvider
  if (typeof body.aiModel === 'string') patch.aiModel = body.aiModel
  // Only overwrite the stored key when a non-empty value is supplied, so the UI
  // can save other settings without wiping an existing key it never received.
  if (typeof body.aiApiKey === 'string' && body.aiApiKey.length > 0) patch.aiApiKey = body.aiApiKey
  if (body.aiApiKey === '') patch.aiApiKey = '' // explicit clear
  if (typeof body.presenceMonitoring === 'boolean') patch.presenceMonitoring = body.presenceMonitoring
  if (typeof body.notifyNewDevices === 'boolean') patch.notifyNewDevices = body.notifyNewDevices
  if (Number.isFinite(body.presenceIntervalMinutes)) {
    patch.presenceIntervalMinutes = Math.max(1, Math.min(1440, Math.round(body.presenceIntervalMinutes)))
  }
  saveSettings(patch)
  // Start/stop the background heartbeat to match the new settings.
  reconcileScheduler()
  res.json({ settings: publicSettings() })
})

// ---- Optional AI (BYOK) ----------------------------------------------------

api.post('/ai/identify/:id', async (req, res) => {
  const device = getDevice(req.params.id)
  if (!device) return res.status(404).json({ error: 'Device not found' })
  const settings = getSettings()
  if (settings.aiProvider === 'none' || !settings.aiApiKey) {
    return res.status(400).json({ error: 'AI is not configured' })
  }
  try {
    const result = await identifyDevice(
      { mac: device.mac, vendor: device.vendor, hostname: device.hostname, ip: device.ip },
      settings,
      settings.language,
    )
    res.json({ result })
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : String(err) })
  }
})

api.post('/ai/test', async (_req, res) => {
  const result = await testConnection(getSettings())
  res.status(result.ok ? 200 : 502).json(result)
})

// ---- Misc ------------------------------------------------------------------

api.get('/about', (_req, res) => {
  res.json({ version: '1.0.0', ouiEntries: ouiCount() })
})
