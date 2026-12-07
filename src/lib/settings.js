// Things you can change from the ⚙ panel: theme, text size, reminders. Kept in this phone (localStorage).
import { useCallback, useEffect, useState } from 'react'

const KEY = 'planner-settings-v1'

// colours are in src/themes.css; these are only for the buttons in the panel [page, accent]
export const THEMES = [
  { id: 'auto', name: 'تلقائي', swatch: ['#FFFFFF', '#0F1714'] },
  { id: 'light', name: 'أبيض', swatch: ['#FFFFFF', '#0D7564'] },
  { id: 'sand', name: 'رملي', swatch: ['#FBF7F0', '#B4532A'] },
  { id: 'ocean', name: 'بحر', swatch: ['#F7FAFD', '#1F5FAF'] },
  { id: 'rose', name: 'وردي', swatch: ['#FFF9FA', '#B0275B'] },
  { id: 'violet', name: 'موڤ', swatch: ['#FBFAFF', '#6B43A8'] },
  { id: 'dark', name: 'كحل', swatch: ['#0F1714', '#3CC4A6'] },
  { id: 'night', name: 'ليل', swatch: ['#000000', '#3CC4A6'] },
  { id: 'dusk', name: 'مغرب', swatch: ['#15131F', '#B89CEB'] },
]
const DARK = new Set(['dark', 'night', 'dusk'])
export const SIZES = [[0.9, 'صغير'], [1, 'عادي'], [1.1, 'كبير'], [1.2, 'كبير بزاف']]

export const DEFAULTS = {
  theme: 'light',
  zoom: 1,
  notify: {
    before: 60,      // minutes before each thing
    every: 15,       // if it is not ✓ yet, remind again every … minutes (0 = no)
    nagFor: 120,     // … for this long after it starts
    types: { wake: true, meal: true, gym: true, study: true, cook: true, bus: true, sleep: true, tidy: true, task: true },
  },
}

const read = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}
    return { ...DEFAULTS, ...s, notify: { ...DEFAULTS.notify, ...s.notify, types: { ...DEFAULTS.notify.types, ...s.notify?.types } } }
  } catch { return DEFAULTS }
}

const prefersDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches
export const resolveTheme = t => (t === 'auto' ? (prefersDark() ? 'dark' : 'light') : t)

function apply(s) {
  const t = resolveTheme(s.theme), root = document.documentElement
  root.dataset.theme = t
  const bg = getComputedStyle(root).getPropertyValue('--surface').trim().split(/\s+/).join(',')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${bg})`)
  document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content', DARK.has(t) ? 'black' : 'default')
  const app = document.getElementById('root'); if (app) app.style.zoom = s.zoom === 1 ? '' : String(s.zoom)
}

export function useSettings() {
  const [settings, setSettings] = useState(read)
  useEffect(() => {
    apply(settings)
    if (settings.theme !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)'), on = () => apply(settings)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [settings])
  // change({ theme: 'dark' }) or change({ notify: { before: 30 } })
  const change = useCallback(part => setSettings(prev => {
    const next = { ...prev, ...part, notify: { ...prev.notify, ...part.notify, types: { ...prev.notify.types, ...part.notify?.types } } }
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch {}
    return next
  }), [])
  return [settings, change]
}
