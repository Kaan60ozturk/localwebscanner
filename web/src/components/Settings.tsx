import { useEffect, useState } from 'react'
import type { Settings } from '../../../shared/types'

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`switch ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="knob" />
    </button>
  )
}
import { useI18n, type Lang } from '../i18n'
import { saveSettings, testAi, fetchAbout, type PublicSettings } from '../api'
import { IconClose, IconCheck, IconSpark } from './icons'

type Provider = Settings['aiProvider']

export function SettingsDrawer({
  settings,
  theme,
  setTheme,
  lang,
  setLang,
  onSettingsChange,
  onClose,
}: {
  settings: PublicSettings | null
  theme: 'dark' | 'light'
  setTheme: (t: 'dark' | 'light') => void
  lang: Lang
  setLang: (l: Lang) => void
  onSettingsChange: (s: PublicSettings) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [provider, setProvider] = useState<Provider>(settings?.aiProvider ?? 'none')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState(settings?.aiModel ?? '')
  const [saved, setSaved] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [about, setAbout] = useState<{ version: string; ouiEntries: number } | null>(null)
  const keySet = settings?.aiKeySet ?? false

  const [monitoring, setMonitoring] = useState(settings?.presenceMonitoring ?? false)
  const [intervalMin, setIntervalMin] = useState(settings?.presenceIntervalMinutes ?? 5)
  const [notify, setNotify] = useState(settings?.notifyNewDevices ?? false)

  useEffect(() => {
    fetchAbout().then(setAbout).catch(() => {})
  }, [])

  const applyMonitoring = (patch: Partial<Settings>) => {
    void saveSettings(patch).then(onSettingsChange).catch(() => {})
  }
  const toggleMonitoring = (v: boolean) => {
    setMonitoring(v)
    applyMonitoring({ presenceMonitoring: v })
  }
  const changeInterval = (v: number) => {
    setIntervalMin(v)
    applyMonitoring({ presenceIntervalMinutes: v })
  }
  const toggleNotify = (v: boolean) => {
    setNotify(v)
    if (v && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission()
    }
    applyMonitoring({ notifyNewDevices: v })
  }

  const persist = async (): Promise<PublicSettings> => {
    const patch: Partial<Settings> = { aiProvider: provider, aiModel: model }
    if (apiKey.length > 0) patch.aiApiKey = apiKey
    const next = await saveSettings(patch)
    onSettingsChange(next)
    return next
  }

  const onSave = async () => {
    await persist()
    setApiKey('')
    setSaved(true)
    setTestResult(null)
    setTimeout(() => setSaved(false), 2000)
  }

  const onTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      await persist() // ensure the latest key/provider is stored before testing
      setApiKey('')
      setTestResult(await testAi())
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : String(err) })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>{t('settings.title')}</h2>
          <button className="btn icon-btn btn-ghost" onClick={onClose} aria-label={t('device.close')}>
            <IconClose />
          </button>
        </div>

        {/* Appearance */}
        <div className="settings-section">
          <h3>{t('settings.appearance')}</h3>
          <div className="setting-row">
            <span className="lbl">{t('settings.language')}</span>
            <div className="seg">
              <button className={lang === 'tr' ? 'active' : ''} onClick={() => setLang('tr')}>
                Türkçe
              </button>
              <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>
                English
              </button>
            </div>
          </div>
          <div className="setting-row">
            <span className="lbl">{t('settings.theme')}</span>
            <div className="seg">
              <button className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')}>
                {t('settings.themeDark')}
              </button>
              <button className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}>
                {t('settings.themeLight')}
              </button>
            </div>
          </div>
        </div>

        {/* Continuous monitoring */}
        <div className="settings-section">
          <h3>{t('settings.monitor.title')}</h3>
          <p className="secondary" style={{ fontSize: 13, lineHeight: 1.55, marginTop: 0 }}>
            {t('settings.monitor.intro')}
          </p>
          <div className="setting-row">
            <span className="lbl">{t('settings.monitor.enable')}</span>
            <Toggle checked={monitoring} onChange={toggleMonitoring} />
          </div>
          {monitoring && (
            <div className="setting-row">
              <span className="lbl">{t('settings.monitor.interval')}</span>
              <select
                className="field"
                style={{ width: 'auto' }}
                value={intervalMin}
                onChange={(e) => changeInterval(Number(e.target.value))}
              >
                {[2, 5, 10, 15, 30, 60].map((m) => (
                  <option key={m} value={m}>
                    {t('settings.monitor.everyMin', { m })}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="setting-row">
            <span className="lbl">{t('settings.monitor.notify')}</span>
            <Toggle checked={notify} onChange={toggleNotify} />
          </div>
          <div className="note" style={{ marginTop: 6 }}>
            {t('settings.monitor.note')}
          </div>
        </div>

        {/* AI (BYOK) */}
        <div className="settings-section">
          <h3>{t('settings.ai.title')}</h3>
          <p className="secondary" style={{ fontSize: 13, lineHeight: 1.55, marginTop: 0 }}>
            {t('settings.ai.intro')}
          </p>

          <label className="form-label">{t('settings.ai.provider')}</label>
          <select
            className="field"
            value={provider}
            onChange={(e) => setProvider(e.target.value as Provider)}
            style={{ marginBottom: 14 }}
          >
            <option value="none">{t('settings.ai.none')}</option>
            <option value="anthropic">Anthropic (Claude)</option>
            <option value="openai">OpenAI (GPT)</option>
          </select>

          {provider !== 'none' && (
            <>
              <label className="form-label">{t('settings.ai.key')}</label>
              <input
                className="field"
                type="password"
                autoComplete="off"
                placeholder={keySet ? `✓ ${t('settings.ai.keySet')}` : t('settings.ai.keyPlaceholder')}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{ marginBottom: 14 }}
              />

              <label className="form-label">{t('settings.ai.model')}</label>
              <input
                className="field"
                placeholder={provider === 'anthropic' ? 'claude-opus-4-8' : 'gpt-4o-mini'}
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
              <div className="secondary" style={{ fontSize: 12, margin: '6px 0 14px' }}>
                {t('settings.ai.modelHint')}
              </div>

              <div className="save-row">
                <button className="btn btn-primary" onClick={onSave}>
                  <IconCheck /> {t('settings.ai.save')}
                </button>
                <button className="btn" onClick={onTest} disabled={testing}>
                  {testing ? (
                    <>
                      <span className="spinner" /> {t('settings.ai.testing')}
                    </>
                  ) : (
                    t('settings.ai.test')
                  )}
                </button>
                {saved && <span className="saved">✓ {t('settings.ai.saved')}</span>}
              </div>
              {testResult && (
                <div className={`test-result ${testResult.ok ? 'ok' : 'fail'}`}>
                  {testResult.ok
                    ? `✓ ${t('settings.ai.testOk')}`
                    : t('settings.ai.testFail', { msg: testResult.message })}
                </div>
              )}
            </>
          )}

          <div style={{ marginTop: 18 }}>
            <div className="panel-title" style={{ marginBottom: 8 }}>
              <IconSpark width={14} height={14} /> {t('settings.ai.capTitle')}
            </div>
            <ul className="cap-list">
              <li>
                <IconCheck width={16} height={16} />
                {t('settings.ai.cap1')}
              </li>
              <li>
                <IconCheck width={16} height={16} />
                {t('settings.ai.cap2')}
              </li>
              <li>
                <IconCheck width={16} height={16} />
                {t('settings.ai.cap3')}
              </li>
            </ul>
          </div>
          <div className="note" style={{ marginTop: 12 }}>
            {t('settings.ai.dataNote')}
          </div>
        </div>

        {/* Privacy */}
        <div className="settings-section">
          <h3>{t('settings.privacy.title')}</h3>
          <div className="note">{t('settings.privacy.body')}</div>
        </div>

        {/* About */}
        <div className="settings-section">
          <h3>{t('about.title')}</h3>
          <div className="detail-rows">
            <div className="detail-row">
              <span className="k">{t('about.version')}</span>
              <span className="v mono">{about?.version ?? '—'}</span>
            </div>
            <div className="detail-row">
              <span className="k">{t('about.ouiEntries')}</span>
              <span className="v mono">
                {about ? `${about.ouiEntries.toLocaleString()} ${t('about.ouiUnit')}` : '—'}
              </span>
            </div>
          </div>
          <div className="secondary" style={{ fontSize: 12, marginTop: 10, textAlign: 'center' }}>
            {t('about.madeWith')}
          </div>
        </div>
      </div>
    </div>
  )
}
