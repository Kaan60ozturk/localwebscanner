import { useMemo } from 'react'
import type { Device } from '../../../shared/types'
import { useI18n } from '../i18n'

export function StatTiles({ devices, newIds }: { devices: Device[]; newIds: Set<string> }) {
  const { t } = useI18n()

  const stats = useMemo(() => {
    const online = devices.filter((d) => d.online).length
    const trusted = devices.filter((d) => d.trust === 'trusted').length
    const unknown = devices.filter((d) => d.trust === 'unknown' && !d.isSelf).length
    return { total: devices.length, online, trusted, unknown, isNew: newIds.size }
  }, [devices, newIds])

  return (
    <div className="stat-grid">
      <Tile value={stats.total} label={t('stats.total')} />
      <Tile value={stats.online} label={t('stats.online')} tone="accent" />
      <Tile value={stats.trusted} label={t('stats.trusted')} tone="good" />
      <Tile value={stats.isNew || stats.unknown} label={stats.isNew ? t('stats.new') : t('stats.unknown')} tone={stats.isNew ? 'warn' : undefined} />
    </div>
  )
}

function Tile({ value, label, tone }: { value: number; label: string; tone?: 'accent' | 'good' | 'warn' }) {
  return (
    <div className={`panel stat ${tone ?? ''}`}>
      <div className="value">{value}</div>
      <div className="label">{label}</div>
    </div>
  )
}
