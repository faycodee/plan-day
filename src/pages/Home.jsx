import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import WeekStrip from '../components/WeekStrip.jsx'
import DayGrid from '../components/DayGrid.jsx'
import Sheet from '../components/Sheet.jsx'
import TaskForm from '../components/TaskForm.jsx'
import { emptyDay } from '../lib/store.js'
import { useClock, minuteNow } from '../lib/clock.js'
import { TASKS, COOK, NOTES, WORDS_GOAL, START_DAY, DAYS, addDays, iso, wIdx, blocksFor, withTasks, withMoves, placeBlock, hm, checkables, moveCook, cookDates } from '../lib/schedule.js'

const noon = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x }
const mondayOf = d => addDays(noon(d), -wIdx(d))
const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const sameMoves = (a = {}, b = {}) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => a[k] === b[k])
const DATE = /^\d{4}-\d{2}-\d{2}$/
// The home page: the week, the day's plan, + to add a task, and how much of the day is done.
export default function Home({ days, updateDay, go, hidden }) {
  // the time now, fresh every minute and as soon as you come back to the app
  const now = new Date(useClock(minuteNow) * 60e3), todayKey = iso(now)
  const today = useMemo(() => fromIso(todayKey), [todayKey])
  const [sel, setSel] = useState(today)
  const [weekStart, setWeekStart] = useState(mondayOf(today))
  // a new day began while the app was open (or in the background): if you were on the old today, go to the new one
  const lastToday = useRef(todayKey)
  useEffect(() => {
    const old = lastToday.current; lastToday.current = todayKey
    if (old !== todayKey && iso(sel) === old) { setSel(today); setWeekStart(mondayOf(today)) }
  }, [todayKey]) // only when the day changes
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState(null) // { task: null } = new task · { task } = change that task
  useEffect(() => { if (hidden) { setOpenId(null); setForm(null) } }, [hidden]) // left the page (e.g. back button)
  const closeForm = useCallback(() => setForm(null), [])
  const closeSheet = useCallback(() => setOpenId(null), [])

  // a tapped reminder opens its day and block: /?d=2026-12-10&b=gym, or a message from the service worker
  const openAt = useCallback((d, b) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return
    const day = fromIso(d); go('/'); setSel(day); setWeekStart(mondayOf(day)); setForm(null); setOpenId(b || null)
  }, [go])
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    if (q.get('d')) { openAt(q.get('d'), q.get('b')); history.replaceState(null, '', location.pathname) }
    const onMsg = e => e.data?.open && openAt(e.data.open.d, e.data.open.b)
    navigator.serviceWorker?.addEventListener('message', onMsg)
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg)
  }, [openAt])

  const key = iso(sel), tasksDoc = days[TASKS], cookDoc = days[COOK]
  const base = useMemo(() => withTasks(blocksFor(sel, cookDoc), tasksDoc?.list, sel), [key, tasksDoc, cookDoc]) // the plan + your tasks
  const doc = days[key] || emptyDay(key), ch = doc.checks || {}
  // with the times you moved, and the words you learned on the study block
  const P = useMemo(() => {
    const p = withMoves(base, doc.moves)
    return doc.words == null ? p : { ...p, blocks: p.blocks.map(b => (b.id === 'study' ? { ...b, sub: `${doc.words}/${WORDS_GOAL} كلمة` } : b)) }
  }, [base, doc.moves, doc.words])
  // all the words since START_DAY (the day everything started at 0)
  const wordsTotal = useMemo(() => Object.entries(days).reduce((a, [k, d]) => a + (DATE.test(k) && k >= START_DAY && d?.words > 0 ? d.words : 0), 0), [days])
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

  // words you learned 100% today (the study block); null = not written
  const setWords = useCallback(n => updateDay(key, d => { if (n == null || !Number.isFinite(n)) delete d.words; else d.words = n; return d }), [key, updateDay])
  // your notes per exercise, the same on every day: days.gymnotes = { notes: { exerciseId: text } }
  const setNote = useCallback((id, text) => updateDay(NOTES, d => {
    const notes = { ...d.notes }; if (text) notes[id] = text; else delete notes[id]; return { notes }
  }), [updateDay])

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

  // cooking a day earlier or later; from there it goes on every 4 days
  const moveCookBy = useCallback(n => {
    const before = cookDates(cookDoc), to = addDays(sel, n)
    updateDay(COOK, () => moveCook(cookDoc, key, iso(to)))
    setOpenId(null)
    setUndo({ text: `الطياب ولا نهار ${DAYS[wIdx(to)]} ${to.getDate()}`, run: () => updateDay(COOK, () => ({ dates: before })) })
  }, [cookDoc, sel, key, updateDay])

  const goWeek = n => { const ws = addDays(weekStart, 7 * n); setWeekStart(ws); setSel(iso(today) >= iso(ws) && iso(today) <= iso(addDays(ws, 6)) ? today : ws) }
  const open = P.blocks.find(b => b.id === openId)

  return (
    <div hidden={hidden}>
    <div className="max-w-[720px] mx-auto gutter pt-4 pb-40 flex flex-col gap-3.5">
      <header>
        <span className="text-[12.5px] text-accent font-semibold">الحفظ · الجيم · الترتيب</span>
        <h1 className="font-display font-bold text-[clamp(21px,5vw,27px)]">النهار ديال فيصل</h1>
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
        <DayGrid P={P} checks={ch} now={now} isToday={key === todayKey} onOpen={setOpenId} onToggle={toggle} onPlace={place} />
      </section>

      {/* bottom: how much of the day is done, and + to add a task of your own */}
      <div className="fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] z-40 pointer-events-none">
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

      {open && <Sheet d={sel} P={P} x={open} dayDoc={doc} allDays={days} notes={days[NOTES]?.notes || {}} wordsTotal={wordsTotal}
        onClose={closeSheet} onToggle={toggle} onSet={setSet} onShift={shift} onReset={resetBlock} onEditTask={editTask} onDeleteTask={deleteTask}
        onWords={setWords} onNote={setNote} onMoveCook={moveCookBy} />}
      {form && <TaskForm d={sel} task={form.task} onSave={saveTask} onClose={closeForm} />}
      {undo && (
        <div className="fixed inset-x-0 bottom-[calc(144px+env(safe-area-inset-bottom,0px))] z-[60] flex justify-center px-4 pointer-events-none">
          <div role="status" className="pointer-events-auto max-w-full flex items-center gap-3 bg-ink text-surface rounded-xl ps-4 pe-1.5 py-1.5 shadow-lg text-[13.5px]">
            <span className="truncate">{undo.text}</span>
            <button onClick={undoIt} className="rounded-lg bg-surface/15 px-3 min-h-[34px] font-semibold flex-none">رجع</button>
          </div>
        </div>
      )}
    </div>
    </div>
  )
}
