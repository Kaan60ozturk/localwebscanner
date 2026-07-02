import { useMemo } from 'react'
import type { Device } from '../../../shared/types'
import { useI18n } from '../i18n'
import { deviceName } from '../util'
import { IconRadar } from './icons'

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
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
    const n = Math.max(others.length, 1)
    const placed: Placed[] = others.map((device, i) => {
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2 + (hash(device.id) % 30) * 0.01
      const r = device.isGateway ? 22 : 36 + (hash(device.id) % 42)
      const cls = newIds.has(device.id)
        ? 'blip-alarm'
        : device.isGateway
          ? 'blip-gateway'
          : device.trust === 'trusted'
            ? 'blip-trusted'
            : 'blip-unknown'
      return {
        device,
        x: 50 + r * 0.5 * Math.cos(angle),
        y: 50 + r * 0.5 * Math.sin(angle),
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
            title={`${deviceName(p.device, t('devices.unknownVendor'))} · ${p.device.ip}`}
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
