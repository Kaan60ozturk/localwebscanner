import { useMemo } from 'react'
import type { Device } from '../../../shared/types'
import { useI18n } from '../i18n'

/**
 * Groups devices by when they were first seen into human-friendly buckets and
 * draws a horizontal bar chart — a compact "when did this network grow" view.
 */
export function PresenceTimeline({ devices }: { devices: Device[] }) {
  const { t, lang } = useI18n()

  const buckets = useMemo(() => {
    const now = Date.now()
    const day = 86400000
    const defs = [
      { key: 'today', max: day },
      { key: 'week', max: 7 * day },
      { key: 'month', max: 30 * day },
      { key: 'older', max: Infinity },
    ]
    const labels: Record<string, Record<string, string>> = {
      tr: { today: 'Bugün', week: 'Bu hafta', month: 'Bu ay', older: 'Daha eski' },
      en: { today: 'Today', week: 'This week', month: 'This month', older: 'Older' },
    }
    const counts: Record<string, number> = { today: 0, week: 0, month: 0, older: 0 }
    for (const d of devices) {
      const age = now - d.firstSeen
      const def = defs.find((b) => age < b.max)!
      counts[def.key]!++
    }
    const max = Math.max(1, ...Object.values(counts))
    return defs.map((b) => ({
      key: b.key,
      label: labels[lang]![b.key]!,
      count: counts[b.key]!,
      pct: (counts[b.key]! / max) * 100,
    }))
  }, [devices, lang])

  return (
    <div className="panel tl-wrap">
      <div className="panel-title">{t('timeline.title')}</div>
      <div className="tl-body">
        {buckets.map((b) => (
          <div className="tl-row" key={b.key}>
            <div className="tl-bar" title={`${b.label}: ${b.count}`}>
              <i style={{ width: `${b.count ? Math.max(b.pct, 5) : 0}%` }} />
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'flex-end', minWidth: 96 }}>
              <span className="tl-label">{b.label}</span>
              <span className="tl-count">{b.count}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
