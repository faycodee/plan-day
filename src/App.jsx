import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from './components/Icon.jsx'
import WeekStrip from './components/WeekStrip.jsx'
import DayGrid from './components/DayGrid.jsx'
import Sheet from './components/Sheet.jsx'
import Settings from './components/Settings.jsx'
import TaskForm from './components/TaskForm.jsx'
import { useDays, emptyDay } from './lib/store.js'
import { useSettings } from './lib/settings.js'
import { usePush } from './lib/notify.js'
import { TASKS, addDays, iso, wIdx, blocksFor, withTasks, withMoves, placeBlock, hm, checkables } from './lib/schedule.js'

const noon = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x }
const mondayOf = d => addDays(noon(d), -wIdx(d))
const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const sameMoves = (a = {}, b = {}) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => a[k] === b[k])
const SAVE_TEXT = {
  local: ['متسجل ف هاد التليفون (ما كايناش داتابيز)', 'bg-bus'],
  pending: ['غادي يتسجل ف الداتابيز…', 'bg-warn'],
  saving: ['كيتسجل ف الداتابيز…', 'bg-warn'],
  saved: ['متسجل ف الداتابيز', 'bg-accent'],
  offline: ['الداتابيز ما جاوبتش، متسجل ف التليفون وغادي نعاود', 'bg-bad'],
}

export default function App() {
  const today = useMemo(() => noon(new Date()), [])
  const [sel, setSel] = useState(today)
  const [weekStart, setWeekStart] = useState(mondayOf(today))
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState(null) // { task: null } = new task · { task } = change that task
  const { days, status, updateDay } = useDays()
  const [settings, change] = useSettings()
  const push = usePush(settings.notify, days)
  const [showSettings, setShowSettings] = useState(false)
  const closeSettings = useCallback(() => setShowSettings(false), [])
  const closeForm = useCallback(() => setForm(null), [])
  const closeSheet = useCallback(() => setOpenId(null), [])

  // a tapped reminder opens its day and block: /?d=2026-12-10&b=gym, or a message from the service worker
  const openAt = useCallback((d, b) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return
    const day = fromIso(d); setSel(day); setWeekStart(mondayOf(day)); setShowSettings(false); setForm(null); setOpenId(b || null)
  }, [])
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    if (q.get('d')) { openAt(q.get('d'), q.get('b')); history.replaceState(null, '', location.pathname) }
    const onMsg = e => e.data?.open && openAt(e.data.open.d, e.data.open.b)
    navigator.serviceWorker?.addEventListener('message', onMsg)
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg)
  }, [openAt])

  const key = iso(sel), tasksDoc = days[TASKS]
  const base = useMemo(() => withTasks(blocksFor(sel), tasksDoc?.list, sel), [key, tasksDoc]) // the plan + your tasks
  const doc = days[key] || emptyDay(key), ch = doc.checks || {}
  const P = useMemo(() => withMoves(base, doc.moves), [base, doc.moves]) // with the times you moved
  const movedCount = P.blocks.filter(b => b.from).length
  const ids = checkables(P), done = ids.filter(i => ch[i]).length

  const toggle = useCallback(id => updateDay(key, d => {
    d.checks = d.checks || {}; if (d.checks[id]) delete d.checks[id]; else d.checks[id] = true
    if (P.gk) d.gk = P.gk; return d
  }), [key, P.gk, updateDay])
  const setSet = useCallback((ex, s, f, v) => updateDay(key, d => {
    d.gym = d.gym || {}; const arr = d.gym[ex] = d.gym[ex] || []
    while (arr.length <= s) arr.push({ w: null, r: null })
    arr[s] = { ...arr[s], [f]: v === '' ? null : +v }; d.gk = P.gk; return d
  }), [key, P.gk, updateDay])

  // after each change, a short "رجع" (undo): { text, run }
  const [undo, setUndo] = useState(null)
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 6000); return () => clearTimeout(t) }, [undo])
  const undoIt = () => { undo.run(); setUndo(null) }

  // moving blocks: map = { blockId: new start minute }; kept per day in day.moves
  const setMoves = useCallback((next, text) => {
    const before = doc.moves || {}, k = key
    if (sameMoves(next, before)) return
    const put = m => updateDay(k, d => { if (Object.keys(m).length) d.moves = m; else delete d.moves; return d })
    put(next)
    setUndo({ text, run: () => put(before) })
  }, [key, doc.moves, updateDay])
  const place = useCallback((map, id) => {
    const next = { ...doc.moves }
    for (const [b, s] of Object.entries(map)) { if (s === base.blocks.find(x => x.id === b)?.sM) delete next[b]; else next[b] = s }
    const x = P.blocks.find(b => b.id === id)
    setMoves(next, `${x?.title || ''} ← ${hm(map[id])}`)
  }, [doc.moves, base, P, setMoves])
  const shift = useCallback((id, by) => { const x = P.blocks.find(b => b.id === id); x && place(placeBlock(P.blocks, id, x.sM + by), id) }, [P, place])
  const resetBlock = useCallback(id => { const next = { ...doc.moves }; delete next[id]; setMoves(next, 'رجع للوقت الأصلي') }, [doc.moves, setMoves])
  const resetDay = () => setMoves({}, 'رجع البلانينغ الأصلي ديال النهار')

  // your own tasks: one list for every day (days.tasks); what is a month old is forgotten
  const setTasks = useCallback(edit => updateDay(TASKS, d => {
    const old = iso(addDays(today, -30))
    const list = edit(d.list || []).filter(t => !t.date || t.date >= old).map(t => (t.skip ? { ...t, skip: t.skip.filter(s => s >= old) } : t))
    return { list }
  }), [today, updateDay])
  const saveTask = useCallback(t => {
    const before = tasksDoc?.list || [], had = before.some(x => x.id === t.id)
    setTasks(list => (had ? list.map(x => (x.id === t.id ? t : x)) : [...list, t]))
    setForm(null)
    setUndo({ text: `${had ? 'تبدلات' : 'تزادت'}: ${t.title} · ${hm(t.s)}`, run: () => setTasks(() => before) })
  }, [tasksDoc, setTasks])
  const deleteTask = useCallback((t, how) => { // how: 'day' = only this day · 'all' = the task itself
    const before = tasksDoc?.list || []
    setTasks(list => (how === 'day' ? list.map(x => (x.id === t.id ? { ...x, skip: [...(x.skip || []), key] } : x)) : list.filter(x => x.id !== t.id)))
    setOpenId(null)
    setUndo({ text: `تحيدات: ${t.title}${how === 'day' ? ' (غير اليوم)' : ''}`, run: () => setTasks(() => before) })
  }, [tasksDoc, key, setTasks])
  const editTask = useCallback(t => { setOpenId(null); setForm({ task: t }) }, [])

  const goWeek = n => { const ws = addDays(weekStart, 7 * n); setWeekStart(ws); setSel(iso(today) >= iso(ws) && iso(today) <= iso(addDays(ws, 6)) ? today : ws) }
  const open = P.blocks.find(b => b.id === openId)
  const [saveText, saveDot] = SAVE_TEXT[status]

  return (
    <div className="max-w-[720px] mx-auto gutter pt-4 pb-28 flex flex-col gap-3.5">
      <header className="flex justify-between items-center gap-2.5">
        <div><span className="text-[12.5px] text-accent font-semibold">الماكلة · الجيم · الخدمة · النعاس</span>
          <h1 className="font-display font-bold text-[clamp(21px,5vw,27px)]">النهار ديال فيصل</h1></div>
        <button onClick={() => setShowSettings(true)} aria-label="الإعدادات: الثيم والتنبيهات" className="relative w-10 h-10 rounded-[10px] border border-line grid place-items-center">
          <Icon name="gear" />{push.state === 'on' && <i className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-accent" />}
        </button>
      </header>

      <WeekStrip weekStart={weekStart} sel={sel} today={today} days={days}
        onPick={d => setSel(noon(d))} onWeek={goWeek} onToday={() => { setWeekStart(mondayOf(today)); setSel(today) }} />

      <section className="flex flex-col gap-3" aria-live="polite">
        {P.warn && <div className="text-[13.5px] bg-warn-soft rounded-[10px] px-3 py-2">{P.warn}</div>}
        {movedCount > 0 && (
          <div className="flex items-center justify-between gap-2 text-[13.5px] bg-accent-soft rounded-[10px] ps-3 pe-1.5 py-1.5">
            <span>بدلتي الوقت ديال <span className="num">{movedCount}</span> {movedCount === 1 ? 'حاجة' : 'حوايج'} ف هاد النهار.</span>
            <button onClick={resetDay} className="rounded-lg px-2.5 min-h-[34px] font-semibold text-accent">رجع الأصل</button>
          </div>
        )}
        <DayGrid P={P} checks={ch} isToday={key === iso(new Date())} onOpen={setOpenId} onToggle={toggle} onPlace={place} />
      </section>

      {/* bottom: how much of the day is done, and + to add a task of your own */}
      <div className="fixed inset-x-0 bottom-[calc(18px+env(safe-area-inset-bottom,0px))] z-40 pointer-events-none">
        <div className="max-w-[720px] mx-auto gutter flex justify-end items-center gap-2.5">
          <div role="img" aria-label={`درتي ${done} من ${ids.length}`} className="pointer-events-auto w-14 h-14 rounded-full grid place-items-center shadow-lg"
            style={{ background: `conic-gradient(rgb(var(--accent)) ${ids.length ? (done / ids.length) * 100 : 0}%, rgb(var(--sunk)) 0)` }}>
            <span className="num w-[46px] h-[46px] rounded-full bg-surface grid place-items-center text-[13px] font-semibold">{done}/{ids.length}</span>
          </div>
          <button onClick={() => { setOpenId(null); setForm({ task: null }) }} aria-label="زيد حاجة"
            className="pointer-events-auto w-14 h-14 rounded-full bg-accent text-surface shadow-lg grid place-items-center">
            <Icon name="plus" className="w-7 h-7" />
          </button>
        </div>
      </div>

      {showSettings && (
        <Settings settings={settings} change={change} push={push} onClose={closeSettings}>
          <p className="flex items-center gap-2 text-[13px] text-muted px-1"><i className={`w-2 h-2 rounded-full flex-none ${saveDot}`} />{saveText}</p>
        </Settings>
      )}
      {open && <Sheet d={sel} P={P} x={open} dayDoc={doc} allDays={days} onClose={closeSheet} onToggle={toggle} onSet={setSet}
        onShift={shift} onReset={resetBlock} onEditTask={editTask} onDeleteTask={deleteTask} />}
      {form && <TaskForm d={sel} task={form.task} onSave={saveTask} onClose={closeForm} />}
      {undo && (
        <div className="fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] z-[60] flex justify-center px-4 pointer-events-none">
          <div role="status" className="pointer-events-auto max-w-full flex items-center gap-3 bg-ink text-surface rounded-xl ps-4 pe-1.5 py-1.5 shadow-lg text-[13.5px]">
            <span className="truncate">{undo.text}</span>
            <button onClick={undoIt} className="rounded-lg bg-surface/15 px-3 min-h-[34px] font-semibold flex-none">رجع</button>
          </div>
        </div>
      )}
    </div>
  )
}
