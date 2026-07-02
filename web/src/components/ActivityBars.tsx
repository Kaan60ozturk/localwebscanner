import { useEffect, useState } from 'react'
import type { DevicePresence } from '../../../shared/types'
import { fetchPresence } from '../api'
import { useI18n } from '../i18n'

/** 24-hour activity strip built from the background presence history. */
export function ActivityBars({ id }: { id: string }) {
  const { t } = useI18n()
  const [presence, setPresence] = useState<DevicePresence | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    fetchPresence(id)
      .then((r) => alive && setPresence(r))
      .catch(() => alive && setPresence(null))
    return () => {
      alive = false
    }
  }, [id])

  if (presence === undefined) return null // still loading — stay quiet

  const totalSamples = presence ? presence.hourSamples.reduce((a, b) => a + b, 0) : 0
  if (!presence || totalSamples === 0) {
    return <div className="note" style={{ marginBottom: 18 }}>{t('activity.empty')}</div>
  }

  const ratios = presence.hours.map((h, i) => {
    const s = presence.hourSamples[i] ?? 0
    return s > 0 ? h / s : 0
  })
  const active = ratios.map((r, i) => ({ r, i })).filter((x) => x.r >= 0.4)
  const range =
    active.length > 0
      ? `${String(active[0]!.i).padStart(2, '0')}:00 – ${String(active[active.length - 1]!.i).padStart(2, '0')}:00`
      : null

  return (
    <div style={{ marginBottom: 18 }}>
      <div className="act-bars">
        {ratios.map((r, i) => (
          <div key={i} className="act-bar" title={`${String(i).padStart(2, '0')}:00`}>
            <i style={{ height: `${r > 0 ? Math.max(r * 100, 10) : 0}%` }} />
          </div>
        ))}
      </div>
      <div className="act-axis">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
      </div>
      {range && <div className="act-range">{t('activity.usuallyActive', { range })}</div>}
    </div>
  )
}
