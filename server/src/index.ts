import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { api } from './routes/api.js'
import { PUBLIC_DIR, ensureDataDir } from './paths.js'
import { detectLocalNetwork } from './scanner/network.js'
import { reconcileScheduler } from './scanner/scheduler.js'

const PORT = Number(process.env.PORT ?? 4777)

async function main() {
  ensureDataDir()

  const app = express()
  app.use(express.json({ limit: '1mb' }))

  // Defence in depth: even though we bind to loopback, reject requests whose
  // Host header isn't localhost. This blocks DNS-rebinding attacks where a
  // malicious website tries to reach 127.0.0.1 as a same-origin target.
  const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])
  app.use((req, res, next) => {
    const host = (req.headers.host ?? '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '')
    if (host && !ALLOWED_HOSTS.has(host)) {
      res.status(403).json({ error: 'EvRadar only accepts local requests.' })
      return
    }
    next()
  })

  app.use('/api', api)

  // Serve the built SPA in production; in dev, Vite serves the frontend and
  // proxies /api here, so this block is simply inactive (no dist yet).
  const hasBuild = fs.existsSync(path.join(PUBLIC_DIR, 'index.html'))
  if (hasBuild) {
    app.use(express.static(PUBLIC_DIR))
    // SPA fallback: any non-API GET returns index.html.
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(PUBLIC_DIR, 'index.html'))
    })
  }

  // Bind to loopback only — EvRadar is used on the machine it runs on, and this
  // keeps a household's network data off the LAN entirely.
  app.listen(PORT, '127.0.0.1', () => {
    const url = `http://localhost:${PORT}`
    let subnet = 'unknown'
    try {
      subnet = detectLocalNetwork().cidr
    } catch {
      // No LAN yet — the UI surfaces this when the user runs a scan.
    }
    // eslint-disable-next-line no-console
    console.log(
      [
        '',
        '  ╭───────────────────────────────────────────╮',
        '  │   EvRadar — your network, on your radar     │',
        '  ╰───────────────────────────────────────────╯',
        '',
        `  ▸ Open:    ${url}`,
        `  ▸ Network: ${subnet}`,
        hasBuild ? '' : '  ▸ Dev mode: open the Vite URL (http://localhost:5173)',
        '',
      ].join('\n'),
    )

    if (hasBuild && process.env.EVRADAR_NO_OPEN !== '1') {
      // Auto-open the browser for non-technical users. Best-effort only.
      void openBrowser(url)
    }

    // Resume background presence monitoring if the user left it enabled.
    reconcileScheduler()
  })
}

async function openBrowser(url: string) {
  try {
    const { default: open } = await import('open')
    await open(url)
  } catch {
    // 'open' unavailable or blocked — the console URL is the fallback.
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('EvRadar failed to start:', err)
  process.exit(1)
})
