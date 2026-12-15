// Reminders on the phone (Web Push).
// The app turns the schedule into a list of reminders for the next 14 days and sends it to /api/push.
// /api/remind sends the ones that are due (it is called by a schedule every few minutes, and by the open app),
// and skips a reminder when that thing is already ✓ in the database.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { planFor, addDays, iso, toMin, TASKS, COOK, SHOWN } from './schedule.js'

const DAYS_AHEAD = 14
// only what the day shows (see SHOWN in schedule.js), and the bus
export const NOTIFY_TYPES = [['wake', 'الفيق'], ['meal', 'الماكلة'], ['gym', 'الجيم'], ['study', 'الحفظ'], ['cook', 'الطياب'], ['bus', 'الطوبيس'], ['tidy', 'الترتيب'], ['sleep', 'النعاس'], ['task', 'حوايجي']]
  .filter(([t]) => SHOWN.has(t) || t === 'bus')

// one entry per thing: when it starts, when to warn before, and how long to keep reminding if it is not ✓
// (with your own tasks and the times you moved: see planFor)
export function buildPlan(n, days = {}, now = new Date()) {
  const blocks = [], min = 60e3, t0 = Date.now()
  for (let i = -1; i < DAYS_AHEAD; i++) {
    const d = addDays(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), i), P = planFor(d, days)
    const at = m => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m).getTime()
    // wake-up and bedtime (from the blocks when they show, else from the plan)
    const wakeM = P.blocks.find(b => b.id === 'wake')?.sM ?? toMin(P.wake)
    const sleepM = P.blocks.find(b => b.id === 'sleep')?.sM ?? (toMin(P.sleep) < 300 ? toMin(P.sleep) + 1440 : toMin(P.sleep))
    const wakeAt = at(wakeM), sleepAt = at(sleepM)
    for (const b of P.blocks) {
      if (!n.types[b.type] || b.type === 'work' || b.id === 'bus2') continue
      const start = at(b.sM)
      // warn before — but never while you sleep: at the earliest 10 min after you wake up
      let pre = n.before && b.type !== 'wake' ? start - n.before * min : null
      if (pre && b.type !== 'sleep' && pre < wakeAt + 10 * min) pre = start - (wakeAt + 10 * min) >= 20 * min ? wakeAt + 10 * min : null
      const nag = b.check && b.type !== 'sleep' && n.every > 0
      const until = nag ? Math.min(start + n.nagFor * min, sleepAt - min) : 0
      if (Math.max(start, until) < t0) continue
      blocks.push({ d: iso(d), id: b.id, type: b.type, t: b.title, s: b.s, at: start, pre, every: nag ? n.every * min : 0, until, check: !!b.check })
    }
  }
  return { blocks, made: t0 }
}

const isIos = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = () => navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches
const b64 = s => { const p = '='.repeat((4 - (s.length % 4)) % 4), raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)) }
const api = (method, body) => fetch('/api/push', { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })

// state: checking | unsupported | ios-install | no-db | denied | off | on
export function usePush(notify, days = {}) {
  const [state, setState] = useState('checking')
  const [info, setInfo] = useState({ cron: null })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const sub = useRef(null)
  const daysRef = useRef(days); daysRef.current = days
  // send the list again when a time is moved, a task changes or the cooking day moves (not on every ✓)
  const movesKey = useMemo(() => JSON.stringify([days[TASKS]?.list, days[COOK]?.dates, Object.entries(days).filter(([, d]) => d?.moves).map(([k, d]) => [k, d.moves])]), [days])

  const sendPlan = useCallback(async () => {
    try { await api('PUT', { plan: buildPlan(notify, daysRef.current) }) } catch { /* next time */ }
  }, [notify, movesKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let stop = false
    ;(async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
        return setState(isIos() && !installed() ? 'ios-install' : 'unsupported')
      try {
        const r = await fetch('/api/push', { cache: 'no-store' })
        if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return setState('no-db')
        const j = await r.json(); if (stop) return
        setInfo(j)
        const reg = await navigator.serviceWorker.ready
        sub.current = await reg.pushManager.getSubscription()
        if (stop) return
        setState(Notification.permission === 'denied' ? 'denied' : sub.current ? 'on' : 'off')
      } catch { setState('no-db') }
    })()
    return () => { stop = true }
  }, [])

  // keep the server's reminder list up to date, and send due reminders while the app is open
  useEffect(() => {
    if (state !== 'on') return
    const t = setTimeout(sendPlan, 800)
    const tick = () => document.visibilityState === 'visible' && fetch('/api/remind', { method: 'POST', headers: { 'x-from-app': '1' } }).catch(() => {})
    const timer = setInterval(tick, 60e3)
    return () => { clearTimeout(t); clearInterval(timer) }
  }, [state, sendPlan])

  const enable = useCallback(async () => {
    setBusy(true); setMsg('')
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') { setState(perm === 'denied' ? 'denied' : 'off'); return }
      const reg = await navigator.serviceWorker.ready
      const { key } = await (await fetch('/api/push', { cache: 'no-store' })).json()
      sub.current = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) })
      const r = await api('POST', { sub: sub.current.toJSON(), origin: location.origin })
      if (!r.ok) throw new Error(r.status)
      await sendPlan()
      setState('on'); setMsg('التنبيهات خدامين. جرب واحد باش تشوف.')
    } catch (e) { setMsg('ما قدرتش نشعل التنبيهات. عاود من بعد.'); console.error(e) } finally { setBusy(false) }
  }, [sendPlan])

  const disable = useCallback(async () => {
    setBusy(true); setMsg('')
    try {
      const s = sub.current
      if (s) { await api('DELETE', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe() }
      sub.current = null; setState('off')
    } finally { setBusy(false) }
  }, [])

  const test = useCallback(async () => {
    setMsg('')
    try {
      const r = await api('POST', { test: sub.current?.endpoint })
      const j = await r.json()
      setMsg(j.sent ? 'تصيفط. خاصو يبان دابا.' : 'ما تصيفط والو. طفي التنبيهات وشعلهم من جديد.')
    } catch { setMsg('ما قدرتش نصيفط.') }
  }, [])

  return { state, info, busy, msg, enable, disable, test }
}
