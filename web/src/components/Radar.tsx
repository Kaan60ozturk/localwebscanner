import { useMemo } from 'react'
import type { Device } from '../../../shared/types'
import { useI18n } from '../i18n'
import { deviceName } from '../util'
import { IconRadar } from './icons'

/**
 * Position is real, not random:
 *  - radius  = network latency (ping). Low latency sits near the centre ("close"),
 *    slow devices sit further out; devices reachable only via ARP (no ping reply)
 *    sit on the outer edge. Self is the centre.
 *  - angle   = a stable slot derived from the device's IP, so a device always
 *    lands in the same spot and never overlaps another (IPs are unique). The ×47
 *    permutation spreads sequential IPs apart instead of bunching them up.
 */
function angleFor(ip: string): number {
  const octet = Number(ip.split('.')[3])
  const slot = (((Number.isFinite(octet) ? octet : 0) * 47) % 256) / 256
  return slot * Math.PI * 2 - Math.PI / 2
}

function radiusFor(d: Device): number {
  if (d.latencyMs == null) return d.isGateway ? 0.26 : 0.92 // ARP-only / quiet → outer
  const latency = Math.min(Math.max(d.latencyMs, 0), 250)
  return 0.3 + (latency / 250) * 0.6 // 0.30 (fast) → 0.90 (slow); phones spread across the band
}

interface Placed {
  device: Device
  x: number
  y: number
  cls: string
}

export function Radar({
  devices,
  scanning,
  progress,
  newIds,
  durationMs,
  subnet,
  error,
  onStart,
  onSelect,
  selectedId,
}: {
  devices: Device[]
  scanning: boolean
  progress: { done: number; total: number } | null
  newIds: Set<string>
  durationMs: number | null
  subnet: string | null
  error: string | null
  onStart: () => void
  onSelect: (id: string) => void
  selectedId: string | null
}) {
  const { t } = useI18n()

  const { self, placed } = useMemo(() => {
    const self = devices.find((d) => d.isSelf) ?? null
    const others = devices.filter((d) => !d.isSelf)
    const placed: Placed[] = others.map((device) => {
      const angle = angleFor(device.ip)
      const rf = radiusFor(device)
      const cls = newIds.has(device.id)
        ? 'blip-alarm'
        : device.isGateway
          ? 'blip-gateway'
          : device.trust === 'trusted'
            ? 'blip-trusted'
            : 'blip-unknown'
      return {
        device,
        x: 50 + rf * 44 * Math.cos(angle),
        y: 50 + rf * 44 * Math.sin(angle),
        cls,
      }
    })
    return { self, placed }
  }, [devices, newIds])

  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <div className="panel radar-wrap">
      <div className="radar-head">
        <div className="panel-title" style={{ margin: 0 }}>
          {t('radar.title')}
        </div>
        <div className="radar-sub mono">{subnet ?? '—'}</div>
      </div>

      <div className="radar-stage">
        <svg className="radar-rings" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {[46, 34, 22, 10].map((r) => (
            <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="var(--grid)" strokeWidth="0.3" />
          ))}
          <circle cx="50" cy="50" r="46" fill="none" stroke="var(--border)" strokeWidth="0.4" />
          <line x1="4" y1="50" x2="96" y2="50" stroke="var(--grid)" strokeWidth="0.3" />
          <line x1="50" y1="4" x2="50" y2="96" stroke="var(--grid)" strokeWidth="0.3" />
        </svg>

        <div className="radar-sweep-layer">
          <div className="radar-sweep" />
        </div>

        {/* Self at the centre */}
        {self && (
          <>
            <div
              className="radar-blip blip-you"
              style={{ left: '50%', top: '50%' }}
              onClick={() => onSelect(self.id)}
              title={t('radar.you')}
            >
              <div className="core" />
            </div>
            <div className="radar-center-label">{t('common.you')}</div>
          </>
        )}

        {placed.map((p, i) => (
          <div
            key={p.device.id}
            className={`radar-blip ${p.cls} ${selectedId === p.device.id ? 'sel' : ''} ${
              newIds.has(p.device.id) ? 'new' : ''
            }`}
            style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${Math.min(i * 40, 900)}ms` }}
            onClick={() => onSelect(p.device.id)}
            title={`${deviceName(p.device, t('devices.unknownVendor'))} · ${p.device.ip}${
              p.device.latencyMs != null ? ` · ${Math.round(p.device.latencyMs)}ms` : ''
            }`}
          >
            <div className="core" />
          </div>
        ))}

        {devices.length === 0 && !scanning && (
          <div className="radar-empty">{t('scan.idleHint')}</div>
        )}
      </div>

      <div className="radar-legend">
        <span className="blip-you">
          <i /> {t('radar.legendYou')}
        </span>
        <span className="blip-gateway">
          <i /> {t('radar.legendGateway')}
        </span>
        <span className="blip-trusted">
          <i /> {t('radar.legendTrusted')}
        </span>
        <span className="blip-unknown">
          <i /> {t('radar.legendUnknown')}
        </span>
      </div>

      <div className="radar-hint">{t('radar.distanceHint')}</div>

      <div className="radar-controls">
        {scanning && progress && (
          <>
            <div className="scan-progress">
              <i style={{ width: `${pct}%` }} />
            </div>
            <div className="scan-progress-text">
              {t('scan.progress', { done: progress.done, total: progress.total })}
            </div>
          </>
        )}
        {error && <div className="scan-error">{t('scan.error', { msg: error })}</div>}
        <button className="btn btn-primary" onClick={onStart} disabled={scanning}>
          {scanning ? (
            <>
              <span className="spinner" /> {t('scan.scanning')}
            </>
          ) : (
            <>
              <IconRadar /> {devices.length ? t('scan.rescan') : t('scan.start')}
            </>
          )}
        </button>
        {durationMs != null && !scanning && (
          <div className="scan-progress-text">{t('scan.doneIn', { ms: durationMs })}</div>
        )}
      </div>
    </div>
  )
}
