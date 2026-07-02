import { useMemo } from 'react'
import type { Device } from '../../../shared/types'
import { isPrivateMac } from '../../../shared/mac'
import { useI18n } from '../i18n'
import { seriesVar } from '../util'

export function VendorDonut({ devices }: { devices: Device[] }) {
  const { t } = useI18n()

  const segments = useMemo(() => {
    const counts = new Map<string, number>()
    for (const d of devices) {
      const key = d.vendor ?? (isPrivateMac(d.mac) ? t('devices.privateMac') : t('devices.unknownVendor'))
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
    const top = sorted.slice(0, 7)
    const rest = sorted.slice(7)
    if (rest.length) {
      const otherTotal = rest.reduce((s, [, c]) => s + c, 0)
      top.push([t('vendors.other'), otherTotal])
    }
    return top.map(([name, count], i) => ({ name, count, color: seriesVar(i) }))
  }, [devices, t])

  const total = segments.reduce((s, x) => s + x.count, 0)
  const R = 38
  const C = 2 * Math.PI * R
  const GAP = total > 1 ? 0.012 : 0 // small surface gap between arcs

  let cumulative = 0
  const arcs = segments.map((seg) => {
    const frac = seg.count / total
    const dash = Math.max(frac - GAP, 0.002) * C
    const offset = -cumulative * C
    cumulative += frac
    return { ...seg, dash, offset }
  })

  return (
    <div className="panel donut-wrap">
      <div className="panel-title">{t('vendors.title')}</div>
      {total === 0 ? (
        <div className="log-empty" style={{ padding: '10px 2px' }}>
          {t('vendors.empty')}
        </div>
      ) : (
        <div className="donut-body">
          <svg className="donut-svg" width="128" height="128" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--panel-2)" strokeWidth="14" />
            {arcs.map((a) => (
              <circle
                key={a.name}
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke={a.color}
                strokeWidth="14"
                strokeDasharray={`${a.dash} ${C - a.dash}`}
                strokeDashoffset={a.offset}
                transform="rotate(-90 50 50)"
                strokeLinecap="butt"
              />
            ))}
            <text x="50" y="49" textAnchor="middle" className="donut-center-num">
              {total}
            </text>
            <text x="50" y="61" textAnchor="middle" className="donut-center-lbl">
              {t('stats.total')}
            </text>
          </svg>
          <div className="donut-legend">
            {segments.map((s) => (
              <div className="item" key={s.name}>
                <i style={{ background: s.color }} />
                <span className="nm" title={s.name}>
                  {s.name}
                </span>
                <span className="ct">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
