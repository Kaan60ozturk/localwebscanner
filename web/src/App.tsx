import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './styles/app.css'
import { I18nProvider, useI18n, type Lang } from './i18n'
import { useScan } from './hooks/useScan'
import { deviceName } from './util'
import { getSettings, saveSettings, type PublicSettings } from './api'
import { TopBar } from './components/TopBar'
import { Radar } from './components/Radar'
import { StatTiles } from './components/StatTiles'
import { DeviceList } from './components/DeviceList'
import { VendorDonut } from './components/VendorDonut'
import { PresenceTimeline } from './components/PresenceTimeline'
import { ScanLog } from './components/ScanLog'
import { SettingsDrawer } from './components/Settings'
import { AlarmBanner } from './components/Alarm'

type Theme = 'dark' | 'light'

function readLocal<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return (v as T) ?? fallback
  } catch {
    return fallback
  }
}

export function Root() {
  const [lang, setLangState] = useState<Lang>(() => readLocal<Lang>('evradar.lang', 'tr'))
  const [theme, setThemeState] = useState<Theme>(() => readLocal<Theme>('evradar.theme', 'dark'))
  const [settings, setSettings] = useState<PublicSettings | null>(null)

  // Apply theme + document language to the root element.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.lang = lang
  }, [theme, lang])

  // Reconcile with server-persisted settings on load.
  useEffect(() => {
    getSettings()
      .then((s) => {
        setSettings(s)
        setLangState(s.language)
        setThemeState(s.theme)
      })
      .catch(() => {
        /* offline / first run — keep local defaults */
      })
  }, [])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem('evradar.lang', l)
    } catch {
      /* ignore */
    }
    void saveSettings({ language: l }).then(setSettings).catch(() => {})
  }, [])

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t)
    try {
      localStorage.setItem('evradar.theme', t)
    } catch {
      /* ignore */
    }
    void saveSettings({ theme: t }).then(setSettings).catch(() => {})
  }, [])

  return (
    <I18nProvider lang={lang} setLang={setLang}>
      <App
        theme={theme}
        setTheme={setTheme}
        lang={lang}
        setLang={setLang}
        settings={settings}
        onSettingsChange={setSettings}
      />
    </I18nProvider>
  )
}

function App({
  theme,
  setTheme,
  lang,
  setLang,
  settings,
  onSettingsChange,
}: {
  theme: Theme
  setTheme: (t: Theme) => void
  lang: Lang
  setLang: (l: Lang) => void
  settings: PublicSettings | null
  onSettingsChange: (s: PublicSettings) => void
}) {
  const { t } = useI18n()
  const { state, startScan, patchLocal, removeLocal, dismissAlarm } = useScan()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const notifiedRef = useRef<Set<string>>(new Set())

  const devices = useMemo(() => Object.values(state.devices), [state.devices])
  const aiEnabled = (settings?.aiProvider ?? 'none') !== 'none' && (settings?.aiKeySet ?? false)

  // Browser notification when a never-before-seen device joins (opt-in), fired
  // only while the tab is in the background so it doesn't double up with the
  // on-screen alarm banner.
  useEffect(() => {
    if (!settings?.notifyNewDevices) return
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    if (!document.hidden) return
    for (const id of state.newIds) {
      if (notifiedRef.current.has(id)) continue
      notifiedRef.current.add(id)
      const dev = state.devices[id]
      if (!dev) continue
      try {
        // eslint-disable-next-line no-new
        new Notification(`EvRadar — ${t('alarm.title')}`, {
          body: `${deviceName(dev, t('devices.unknownVendor'))} · ${dev.ip}`,
        })
      } catch {
        /* notifications unavailable */
      }
    }
  }, [state.newIds, state.devices, settings, t])

  return (
    <div className="app-shell">
      <TopBar
        subnet={state.subnet}
        theme={theme}
        setTheme={setTheme}
        lang={lang}
        setLang={setLang}
        onOpenSettings={() => setSettingsOpen(true)}
        scanning={state.scanning}
      />

      {state.newIds.size > 0 && (
        <AlarmBanner
          count={state.newIds.size}
          onReview={() => {
            const first = [...state.newIds][0]
            if (first) setSelectedId(first)
          }}
          onDismiss={dismissAlarm}
        />
      )}

      <main className="app-main">
        <section className="col-left">
          <Radar
            devices={devices}
            scanning={state.scanning}
            progress={state.progress}
            newIds={state.newIds}
            durationMs={state.durationMs}
            subnet={state.subnet}
            error={state.error}
            onStart={startScan}
            onSelect={setSelectedId}
            selectedId={selectedId}
          />
          <StatTiles devices={devices} newIds={state.newIds} />
        </section>

        <section className="col-right">
          <DeviceList
            devices={devices}
            newIds={state.newIds}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onPatch={patchLocal}
            onRemove={removeLocal}
            aiEnabled={aiEnabled}
          />
          <div className="grid-2">
            <VendorDonut devices={devices} />
            <PresenceTimeline devices={devices} />
          </div>
          <ScanLog log={state.log} />
        </section>
      </main>

      {settingsOpen && (
        <SettingsDrawer
          settings={settings}
          theme={theme}
          setTheme={setTheme}
          lang={lang}
          setLang={setLang}
          onSettingsChange={onSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
