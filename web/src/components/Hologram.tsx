import type { ReactNode } from 'react'
import type { DeviceCategory } from '../util'

/** Cyan wireframe glyphs, one per device category, drawn in a 100×100 box. */
const GLYPHS: Record<DeviceCategory, ReactNode> = {
  phone: (
    <>
      <rect x="36" y="15" width="28" height="70" rx="6" />
      <line x1="45" y1="21" x2="55" y2="21" />
      <rect x="40" y="26" width="20" height="45" rx="2" opacity="0.45" />
      <circle cx="50" cy="78" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  laptop: (
    <>
      <path d="M30 28 h40 v28 h-40 z" />
      <rect x="35" y="33" width="30" height="18" rx="1" opacity="0.4" />
      <path d="M22 56 h56 l5 10 h-66 z" />
      <line x1="43" y1="61" x2="57" y2="61" />
    </>
  ),
  desktop: (
    <>
      <rect x="24" y="24" width="52" height="36" rx="3" />
      <rect x="30" y="30" width="40" height="24" rx="1" opacity="0.4" />
      <path d="M50 60 v8 M38 74 h24 M44 68 h12" />
    </>
  ),
  self: (
    <>
      <rect x="22" y="22" width="56" height="38" rx="3" />
      <circle cx="50" cy="41" r="11" opacity="0.4" />
      <circle cx="50" cy="41" r="5" opacity="0.7" />
      <circle cx="50" cy="41" r="1.6" fill="currentColor" stroke="none" />
      <path d="M50 60 v9 M37 74 h26 M44 68 h12" />
    </>
  ),
  tv: (
    <>
      <rect x="16" y="22" width="68" height="42" rx="3" />
      <rect x="22" y="28" width="56" height="30" rx="1" opacity="0.35" />
      <path d="M42 64 v9 M32 77 h36" />
    </>
  ),
  speaker: (
    <>
      <rect x="37" y="15" width="26" height="70" rx="12" />
      <circle cx="50" cy="35" r="7" />
      <circle cx="50" cy="62" r="11" />
      <circle cx="50" cy="62" r="4" opacity="0.5" />
    </>
  ),
  printer: (
    <>
      <path d="M35 40 l4 -14 h22 l4 14" />
      <rect x="24" y="40" width="52" height="28" rx="3" />
      <rect x="34" y="58" width="32" height="18" rx="1" />
      <circle cx="66" cy="48" r="1.6" fill="currentColor" stroke="none" />
      <line x1="34" y1="48" x2="46" y2="48" />
    </>
  ),
  console: (
    <>
      <rect x="20" y="40" width="60" height="24" rx="9" />
      <circle cx="36" cy="52" r="6" />
      <path d="M60 48 v8 M56 52 h8" />
      <line x1="46" y1="46" x2="46" y2="58" opacity="0.4" />
    </>
  ),
  camera: (
    <>
      <path d="M28 58 a22 22 0 0 1 44 0 z" />
      <line x1="28" y1="58" x2="72" y2="58" />
      <circle cx="50" cy="50" r="8" />
      <circle cx="50" cy="50" r="3" opacity="0.6" />
      <path d="M50 58 v10" opacity="0.5" />
    </>
  ),
  nas: (
    <>
      <rect x="34" y="18" width="32" height="64" rx="3" />
      <line x1="34" y1="34" x2="66" y2="34" />
      <line x1="34" y1="50" x2="66" y2="50" />
      <line x1="34" y1="66" x2="66" y2="66" />
      <circle cx="60" cy="26" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  router: (
    <>
      <rect x="26" y="52" width="48" height="22" rx="4" />
      <path d="M38 52 v-15 M62 52 v-15" />
      <path d="M30 40 a14 14 0 0 1 12 -6" opacity="0.5" />
      <path d="M70 40 a14 14 0 0 0 -12 -6" opacity="0.5" />
      <circle cx="37" cy="63" r="1.6" fill="currentColor" stroke="none" />
      <line x1="55" y1="63" x2="66" y2="63" />
    </>
  ),
  iot: (
    <>
      <rect x="34" y="34" width="32" height="32" rx="3" />
      <rect x="43" y="43" width="14" height="14" rx="1" opacity="0.5" />
      <path d="M42 34 v-6 M50 34 v-6 M58 34 v-6 M42 66 v6 M50 66 v6 M58 66 v6 M34 42 h-6 M34 50 h-6 M34 58 h-6 M66 42 h6 M66 50 h6 M66 58 h6" />
    </>
  ),
  unknown: (
    <>
      <rect x="30" y="24" width="40" height="52" rx="6" />
      <path d="M43 43 a7 7 0 1 1 9 6 c-2 1.5 -2 3 -2 5" />
      <circle cx="50" cy="64" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
}

export function Hologram({ category }: { category: DeviceCategory }) {
  return (
    <div className="holo" aria-hidden>
      <div className="holo-beam" />
      <svg
        className="holo-glyph"
        viewBox="0 0 100 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {GLYPHS[category] ?? GLYPHS.unknown}
      </svg>
      <div className="holo-base" />
      <div className="holo-scan" />
    </div>
  )
}
