import { useMemo, useState } from 'react'
import type { Device } from '../../../shared/types'
import type { AiIdentifyResult } from '../../../shared/types'
import { isPrivateMac } from '../../../shared/mac'
import { useI18n, formatRelative } from '../i18n'
import { deviceName, ipSort, deviceType, type DeviceCategory } from '../util'
import { patchDevice, forgetDevice, identifyDevice } from '../api'
import { Hologram } from './Hologram'
import { ActivityBars } from './ActivityBars'
import {
  IconDevice, IconPhone, IconRouter, IconRadar, IconSearch, IconClose, IconTrash,
  IconSpark, IconAlert, IconCheck, IconTV, IconSpeaker, IconPrinter, IconCamera,
  IconConsole, IconLaptop, IconNas, IconChip,
} from './icons'

type Filter = 'all' | 'online' | 'unknown'

const CATEGORY_ICON: Record<DeviceCategory, typeof IconDevice> = {
  self: IconRadar,
  router: IconRouter,
  phone: IconPhone,
  laptop: IconLaptop,
  desktop: IconDevice,
  tv: IconTV,
  speaker: IconSpeaker,
  printer: IconPrinter,
  console: IconConsole,
  camera: IconCamera,
  nas: IconNas,
  iot: IconChip,
  unknown: IconDevice,
}

function DeviceIcon({ d }: { d: Device }) {
  const Icon = CATEGORY_ICON[deviceType(d)]
  return <Icon />
}

function iconClass(d: Device): string {
  if (d.isSelf) return 'you'
  if (d.isGateway) return 'gateway'
  if (d.trust === 'trusted') return 'trusted'
  return 'unknown'
}

export function DeviceList({
  devices,
  newIds,
  selectedId,
  onSelect,
  onPatch,
  onRemove,
  aiEnabled,
}: {
  devices: Device[]
  newIds: Set<string>
  selectedId: string | null
  onSelect: (id: string | null) => void
  onPatch: (d: Device) => void
  onRemove: (id: string) => void
  aiEnabled: boolean
}) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return devices
      .filter((d) => {
        if (filter === 'online' && !d.online) return false
        if (filter === 'unknown' && (d.trust !== 'unknown' || d.isSelf)) return false
        if (!q) return true
        const hay = `${d.label ?? ''} ${d.hostname ?? ''} ${d.vendor ?? ''} ${d.ip} ${d.mac ?? ''}`.toLowerCase()
        return hay.includes(q)
      })
      .sort((a, b) => {
        if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1
        if (a.isGateway !== b.isGateway) return a.isGateway ? -1 : 1
        return ipSort(a.ip, b.ip)
      })
  }, [devices, query, filter])

  const selected = selectedId ? devices.find((d) => d.id === selectedId) ?? null : null

  return (
    <div className="panel panel-pad">
      <div className="panel-title" style={{ marginBottom: 12 }}>
        {t('devices.title')}
        <span className="secondary" style={{ fontWeight: 500, letterSpacing: 0 }}>
          · {devices.length}
        </span>
      </div>

      <div className="dev-toolbar">
        <div style={{ position: 'relative', flex: 1 }}>
          <IconSearch
            style={{ position: 'absolute', left: 11, top: 11, color: 'var(--text-muted)' }}
            width={16}
            height={16}
          />
          <input
            className="field"
            style={{ paddingLeft: 34 }}
            placeholder={t('devices.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="seg">
          {(['all', 'online', 'unknown'] as Filter[]).map((f) => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
              {t(`devices.filter${f[0]!.toUpperCase()}${f.slice(1)}`)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="log-empty" style={{ padding: '18px 4px' }}>
          {t('devices.empty')}
        </div>
      ) : (
        <div className="dev-list">
          {filtered.map((d) => (
            <div
              key={d.id}
              className={`dev-row ${selectedId === d.id ? 'sel' : ''} ${newIds.has(d.id) ? 'newdev' : ''}`}
              onClick={() => onSelect(d.id)}
            >
              <div className={`dev-ico ${iconClass(d)}`}>
                <DeviceIcon d={d} />
              </div>
              <div className="dev-main">
                <div className="dev-name">
                  {deviceName(d, t('devices.unknownVendor'))}
                  {d.isSelf && <span className="chip chip-accent">{t('common.you')}</span>}
                  {newIds.has(d.id) && <span className="chip chip-critical">{t('trust.unknown')}</span>}
                </div>
                <div className="dev-meta mono">
                  {d.ip}
                  {d.mac ? ` · ${d.mac}` : ''}
                </div>
              </div>
              <div className="dev-right">
                <span className={`dev-dot ${d.online ? 'on' : 'off'}`} />
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <DeviceDetail
          key={selected.id}
          device={selected}
          isNew={newIds.has(selected.id)}
          aiEnabled={aiEnabled}
          onClose={() => onSelect(null)}
          onPatch={onPatch}
          onRemove={(id) => {
            onRemove(id)
            onSelect(null)
          }}
        />
      )}
    </div>
  )
}

function DeviceDetail({
  device,
  isNew,
  aiEnabled,
  onClose,
  onPatch,
  onRemove,
}: {
  device: Device
  isNew: boolean
  aiEnabled: boolean
  onClose: () => void
  onPatch: (d: Device) => void
  onRemove: (id: string) => void
}) {
  const { t, lang } = useI18n()
  const [draft, setDraft] = useState(device.label ?? '')
  const [ai, setAi] = useState<AiIdentifyResult | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  const saveName = async () => {
    const label = draft.trim() || null
    if (label === (device.label ?? null)) return
    try {
      onPatch(await patchDevice(device.id, { label }))
    } catch {
      /* ignore */
    }
  }

  const setTrust = async (trust: Device['trust']) => {
    try {
      onPatch(await patchDevice(device.id, { trust }))
    } catch {
      /* ignore */
    }
  }

  const runAi = async () => {
    setAiLoading(true)
    setAiError(null)
    try {
      setAi(await identifyDevice(device.id))
    } catch (err) {
      setAiError(err instanceof Error ? err.message : String(err))
    } finally {
      setAiLoading(false)
    }
  }

  const cat = deviceType(device)
  const rows: Array<[string, string]> = [
    ['IP', device.ip],
    ['MAC', device.mac ?? '—'],
    [t('devices.vendor'), device.vendor ?? (isPrivateMac(device.mac) ? t('devices.privateMac') : '—')],
    ['Hostname', device.hostname ?? '—'],
    [t('devices.firstSeen'), formatRelative(device.firstSeen, lang)],
    [t('devices.lastSeen'), formatRelative(device.lastSeen, lang)],
  ]

  return (
    <div className="overlay" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head" style={{ marginBottom: 4 }}>
          <span />
          <button className="btn icon-btn btn-ghost" onClick={onClose} aria-label={t('device.close')}>
            <IconClose />
          </button>
        </div>

        <Hologram category={cat} />
        <div className="holo-type">{t(`type.${cat}`)}</div>

        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <h2 style={{ marginBottom: 8 }}>{deviceName(device, t('devices.unknownVendor'))}</h2>
          <div className="dev-meta" style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            <span className={`chip ${device.online ? 'chip-good' : ''}`}>
              {device.online ? t('devices.online') : t('devices.offline')}
            </span>
            {isNew && <span className="chip chip-critical">{t('alarm.title')}</span>}
          </div>
        </div>

        {device.services && device.services.length > 0 && (
          <>
            <label className="form-label">{t('device.services')}</label>
            <div className="service-chips">
              {device.services.map((s) => (
                <span key={s.id} className="chip chip-accent">
                  {t(`service.${s.id}`)}
                </span>
              ))}
            </div>
          </>
        )}

        <label className="form-label">{t('device.rename')}</label>
        <div className="dev-toolbar" style={{ marginBottom: 18 }}>
          <input
            className="field"
            placeholder={t('device.namePlaceholder')}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && saveName()}
            onBlur={saveName}
          />
        </div>

        <div className="detail-rows" style={{ marginBottom: 18 }}>
          {rows.map(([k, v]) => (
            <div className="detail-row" key={k}>
              <span className="k">{k}</span>
              <span className="v mono">{v}</span>
            </div>
          ))}
        </div>

        {!device.isSelf && (
          <>
            <label className="form-label">{t('device.activity')}</label>
            <ActivityBars id={device.id} />
          </>
        )}

        <div className="detail-actions">
          <div className="row">
            {device.trust === 'trusted' ? (
              <button className="btn" onClick={() => setTrust('unknown')}>
                {t('device.markUnknown')}
              </button>
            ) : (
              <button className="btn" onClick={() => setTrust('trusted')}>
                <IconCheck /> {t('device.markTrusted')}
              </button>
            )}
            {!device.isSelf && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  if (confirm(t('device.forgetConfirm'))) {
                    forgetDevice(device.id).finally(() => onRemove(device.id))
                  }
                }}
              >
                <IconTrash /> {t('device.forget')}
              </button>
            )}
          </div>

          {aiEnabled && (
            <button className="btn btn-primary" onClick={runAi} disabled={aiLoading}>
              {aiLoading ? (
                <>
                  <span className="spinner" /> {t('device.identifying')}
                </>
              ) : (
                <>
                  <IconSpark /> {t('device.identify')}
                </>
              )}
            </button>
          )}

          {ai && (
            <div className="ai-card">
              <div className="guess">
                {t('device.aiGuess')}: {ai.guess}
              </div>
              <div className="why">{ai.reasoning}</div>
              {ai.securityNote && (
                <div className="sec">
                  <IconAlert width={16} height={16} />
                  {ai.securityNote}
                </div>
              )}
            </div>
          )}
          {aiError && <div className="test-result fail">{aiError}</div>}
        </div>
      </div>
    </div>
  )
}
