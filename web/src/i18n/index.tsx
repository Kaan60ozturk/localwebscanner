import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { tr } from './tr'
import { en } from './en'

export type Lang = 'tr' | 'en'
export type Dict = Record<string, string>

const dicts: Record<Lang, Dict> = { tr, en }

interface I18nValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: string, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({
  lang,
  setLang,
  children,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  children: ReactNode
}) {
  const value = useMemo<I18nValue>(() => {
    const dict = dicts[lang]
    return {
      lang,
      setLang,
      t: (key, vars) => {
        let s = dict[key] ?? en[key] ?? key
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
        return s
      },
    }
  }, [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used within I18nProvider')
  return ctx
}

/** Locale-aware helpers used outside components. */
export function formatRelative(ts: number, lang: Lang): string {
  const diff = Date.now() - ts
  const sec = Math.round(diff / 1000)
  const min = Math.round(sec / 60)
  const hr = Math.round(min / 60)
  const day = Math.round(hr / 24)
  const L = {
    tr: { now: 'az önce', min: 'dk önce', hr: 'sa önce', day: 'gün önce' },
    en: { now: 'just now', min: 'min ago', hr: 'h ago', day: 'd ago' },
  }[lang]
  if (sec < 45) return L.now
  if (min < 60) return `${min} ${L.min}`
  if (hr < 24) return `${hr} ${L.hr}`
  return `${day} ${L.day}`
}
