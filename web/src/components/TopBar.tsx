import { useI18n, type Lang } from '../i18n'
import { IconMoon, IconSun, IconSettings } from './icons'

export function TopBar({
  subnet,
  theme,
  setTheme,
  lang,
  setLang,
  onOpenSettings,
  scanning,
}: {
  subnet: string | null
  theme: 'dark' | 'light'
  setTheme: (t: 'dark' | 'light') => void
  lang: Lang
  setLang: (l: Lang) => void
  onOpenSettings: () => void
  scanning: boolean
}) {
  const { t } = useI18n()

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">
          <svg viewBox="0 0 44 44" fill="none" aria-hidden>
            <circle cx="22" cy="22" r="20" stroke="var(--accent)" strokeWidth="1.5" opacity="0.35" />
            <circle cx="22" cy="22" r="13" stroke="var(--accent)" strokeWidth="1.5" opacity="0.5" />
            <circle cx="22" cy="22" r="6" stroke="var(--accent)" strokeWidth="1.5" opacity="0.7" />
            <path d="M22 22 L38 14" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
            <circle cx="22" cy="22" r="2.4" fill="var(--accent)" />
            <circle cx="33" cy="15" r="2" fill="var(--accent)" />
          </svg>
        </div>
        <div>
          <div className="brand-name">
            Ev<b>Radar</b>
          </div>
          <div className="brand-tag">{t('app.tagline')}</div>
        </div>
      </div>

      <div className="topbar-spacer" />

      {subnet && (
        <div className="topbar-net" title={t('radar.subnet')}>
          <span className="dot" style={scanning ? { animation: 'alarm-pulse 1s infinite' } : undefined} />
          <span className="mono">{subnet}</span>
        </div>
      )}

      <div className="seg" role="group" aria-label="language">
        <button className={lang === 'tr' ? 'active' : ''} onClick={() => setLang('tr')}>
          TR
        </button>
        <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>
          EN
        </button>
      </div>

      <button
        className="btn icon-btn btn-ghost"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        aria-label={t('settings.theme')}
        title={t('settings.theme')}
      >
        {theme === 'dark' ? <IconSun /> : <IconMoon />}
      </button>

      <button
        className="btn icon-btn btn-ghost"
        onClick={onOpenSettings}
        aria-label={t('settings.title')}
        title={t('settings.title')}
      >
        <IconSettings />
      </button>
    </header>
  )
}
