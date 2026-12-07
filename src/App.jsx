import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from './components/Icon.jsx'
import WeekStrip from './components/WeekStrip.jsx'
import DayGrid from './components/DayGrid.jsx'
import Sheet from './components/Sheet.jsx'
import Settings from './components/Settings.jsx'
import { SHIFT_STYLE } from './components/ui.js'
import { useDays, emptyDay } from './lib/store.js'
import { useSettings } from './lib/settings.js'
import { usePush } from './lib/notify.js'
import { DAYS, MONTHS, GYMS, SHIFT_EXTRA, addDays, iso, wIdx, shiftOf, shiftLabel, blocksFor, withMoves, placeBlock, hm, dayTotals, checkables, fmt } from './lib/schedule.js'

const noon = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x }
const mondayOf = d => addDays(noon(d), -wIdx(d))
const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const sameMoves = (a = {}, b = {}) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => a[k] === b[k])

export default function App() {
  const today = useMemo(() => noon(new Date()), [])
  const [sel, setSel] = useState(today)
  const [weekStart, setWeekStart] = useState(mondayOf(today))
  const [openId, setOpenId] = useState(null)
  const { days, status, updateDay } = useDays()
  const [settings, change] = useSettings()
  const push = usePush(settings.notify, days)
  const [showSettings, setShowSettings] = useState(false)

  // a tapped reminder opens its day and block: /?d=2026-12-10&b=gym, or a message from the service worker
  const openAt = useCallback((d, b) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return
    const day = fromIso(d); setSel(day); setWeekStart(mondayOf(day)); setShowSettings(false); setOpenId(b || null)
  }, [])
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    if (q.get('d')) { openAt(q.get('d'), q.get('b')); history.replaceState(null, '', location.pathname) }
    const onMsg = e => e.data?.open && openAt(e.data.open.d, e.data.open.b)
    navigator.serviceWorker?.addEventListener('message', onMsg)
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg)
  }, [openAt])

  const key = iso(sel), base = useMemo(() => blocksFor(sel), [key])
  const doc = days[key] || emptyDay(key), ch = doc.checks || {}
  const P = useMemo(() => withMoves(base, doc.moves), [base, doc.moves]) // with the times you moved
  const movedCount = Object.keys(doc.moves || {}).length
  const [K, PR] = dayTotals(sel, P)
  const ids = checkables(P), done = ids.filter(i => ch[i]).length
  const c = P.c, extra = SHIFT_EXTRA[key], known = !!shiftOf(sel)

  const toggle = useCallback(id => updateDay(key, d => {
    d.checks = d.checks || {}; if (d.checks[id]) delete d.checks[id]; else d.checks[id] = true
    if (P.gk) d.gk = P.gk; return d
  }), [key, P.gk, updateDay])
  const setSet = useCallback((ex, s, f, v) => updateDay(key, d => {
    d.gym = d.gym || {}; const arr = d.gym[ex] = d.gym[ex] || []
    while (arr.length <= s) arr.push({ w: null, r: null })
    arr[s] = { ...arr[s], [f]: v === '' ? null : +v }; d.gk = P.gk; return d
  }), [key, P.gk, updateDay])
  // moving blocks: map = { blockId: new start minute }; kept per day in day.moves, with a short "undo"
  const [undo, setUndo] = useState(null)
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 6000); return () => clearTimeout(t) }, [undo])
  const setMoves = useCallback((next, text) => {
    const before = doc.moves || {}
    if (sameMoves(next, before)) return
    updateDay(key, d => { if (Object.keys(next).length) d.moves = next; else delete d.moves; return d })
    setUndo({ key, moves: before, text })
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
  const undoIt = () => { updateDay(undo.key, d => { if (Object.keys(undo.moves).length) d.moves = undo.moves; else delete d.moves; return d }); setUndo(null) }

  const goWeek = n => { const ws = addDays(weekStart, 7 * n); setWeekStart(ws); setSel(iso(today) >= iso(ws) && iso(today) <= iso(addDays(ws, 6)) ? today : ws) }
  const open = P.blocks.find(b => b.id === openId)

  const [statusText, statusDot] = {
    local: ['متسجل ف هاد التليفون (ما كايناش داتابيز)', 'bg-bus'],
    pending: ['غادي يتسجل ف الداتابيز…', 'bg-warn'],
    saving: ['كيتسجل ف الداتابيز…', 'bg-warn'],
    saved: ['متسجل ف الداتابيز', 'bg-accent'],
    offline: ['الداتابيز ما جاوبتش، متسجل ف التليفون وغادي نعاود', 'bg-bad'],
  }[status]

  return (
    <div className="max-w-[720px] mx-auto gutter pt-4 pb-12 flex flex-col gap-3.5">
      <header className="flex justify-between items-center gap-2.5 flex-wrap">
        <div><span className="text-[12.5px] text-accent font-semibold">الماكلة · الجيم · الخدمة · النعاس</span>
          <h1 className="font-display font-bold text-[clamp(21px,5vw,27px)]">النهار ديال فيصل</h1></div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted"><i className={`w-2 h-2 rounded-full ${statusDot}`} />{statusText}</span>
          <button onClick={() => setShowSettings(true)} aria-label="الإعدادات: الثيم والتنبيهات" className="relative w-10 h-10 rounded-[10px] border border-line grid place-items-center">
            <Icon name="gear" />{push.state === 'on' && <i className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-accent" />}
          </button>
        </div>
      </header>

      <WeekStrip weekStart={weekStart} sel={sel} today={today} days={days}
        onPick={d => setSel(noon(d))} onWeek={goWeek} onToday={() => { setWeekStart(mondayOf(today)); setSel(today) }} />

      <div className="flex gap-2.5 flex-wrap text-xs text-muted">
        {[['bg-meal', 'ماكلة'], ['bg-gym', 'الجيم'], ['bg-study', 'الحفظ'], ['bg-cook', 'الطياب'], ['bg-work', 'الخدمة'], ['bg-sleep', 'النعاس']].map(([cls, l]) =>
          <span key={l} className="inline-flex gap-1.5 items-center"><i className={`w-2.5 h-2.5 rounded-sm ${cls}`} />{l}</span>)}
      </div>

      <section className="flex flex-col gap-3" aria-live="polite">
        <div className="flex justify-between items-center gap-3">
          <div>
            <h2 className="font-display font-semibold text-[21px]">{DAYS[wIdx(sel)]} <span className="num">{sel.getDate()}</span> {MONTHS[sel.getMonth()]}</h2>
            <p className="text-muted text-[13.5px] flex gap-1.5 items-center flex-wrap mt-0.5">
              <span className={`text-[10.5px] font-bold font-display px-1.5 rounded ${SHIFT_STYLE[c] || SHIFT_STYLE['/']}`}>{shiftLabel(c).short}{extra ? ' + ' + extra : ''}</span>
              {known ? shiftLabel(c).long : 'ما عنديش البلانينغ ديال هاد النهار'}
            </p>
          </div>
          <div className="w-[58px] h-[58px] rounded-full grid place-items-center flex-none"
            style={{ background: `conic-gradient(rgb(var(--accent)) ${(done / ids.length) * 100}%, rgb(var(--sunk)) 0)` }}>
            <span className="num w-[46px] h-[46px] rounded-full bg-surface grid place-items-center text-[13px] font-semibold">{done}/{ids.length}</span>
          </div>
        </div>
        {P.warn && <div className="text-[13.5px] bg-warn-soft rounded-[10px] px-3 py-2">{P.warn}</div>}
        {movedCount > 0 && (
          <div className="flex items-center justify-between gap-2 text-[13.5px] bg-accent-soft rounded-[10px] ps-3 pe-1.5 py-1.5">
            <span>بدلتي الوقت ديال <span className="num">{movedCount}</span> {movedCount === 1 ? 'حاجة' : 'حوايج'} ف هاد النهار.</span>
            <button onClick={resetDay} className="rounded-lg px-2.5 min-h-[34px] font-semibold text-accent">رجع الأصل</button>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-sunk rounded-xl px-2.5 py-2 min-w-0"><b className="num block font-display text-base">{fmt(K)}</b><span className="text-xs text-muted">kcal</span></div>
          <div className="bg-sunk rounded-xl px-2.5 py-2 min-w-0"><b className="block font-display text-base"><span className="num">{fmt(PR)} g</span></b><span className="text-xs text-muted">بروتين</span></div>
          <div className="bg-sunk rounded-xl px-2.5 py-2 min-w-0"><b className="block font-display text-base truncate">{P.gk ? GYMS[wIdx(sel)] : 'راحة'}</b><span className="text-xs text-muted">الجيم</span></div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {[['creatine', 'كرياتين 3.5 g'], ['water', 'الما 2.5–3 L']].map(([id, label]) => (
            <button key={id} onClick={() => toggle(id)} aria-pressed={!!ch[id]}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 min-h-[38px] text-[13.5px] font-semibold ${ch[id] ? 'bg-accent-soft border-accent text-accent' : 'border-line'}`}>
              <Icon name="check" className={`w-4 h-4 ${ch[id] ? 'text-accent' : 'text-line'}`} />{label}
            </button>
          ))}
        </div>
        <DayGrid P={P} checks={ch} isToday={key === iso(new Date())} onOpen={setOpenId} onToggle={toggle} onPlace={place} />
      </section>

      <p className="text-muted text-[13.5px]">كليكي على أي حاجة ف الجدول باش تشوف التفاصيل. الدائرة ✓ كتعلم بلي درتيها.
        باش تبدل الوقت: جرها بالسوري، ولا ف التليفون شد عليها شوية ومن بعد جرها. إلا حطيتيها فوق شي حاجة، كتولي قبلها ولا من بعدها.</p>

      {showSettings && <Settings settings={settings} change={change} push={push} onClose={() => setShowSettings(false)} />}
      {open && <Sheet d={sel} P={P} x={open} dayDoc={doc} allDays={days} onClose={() => setOpenId(null)} onToggle={toggle} onSet={setSet} onShift={shift} onReset={resetBlock} />}
      {undo && (
        <div className="fixed inset-x-0 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-[60] flex justify-center px-4 pointer-events-none">
          <div role="status" className="pointer-events-auto flex items-center gap-3 bg-ink text-surface rounded-xl ps-4 pe-1.5 py-1.5 shadow-lg text-[13.5px]">
            <span className="truncate">{undo.text}</span>
            <button onClick={undoIt} className="rounded-lg bg-surface/15 px-3 min-h-[34px] font-semibold">رجع</button>
          </div>
        </div>
      )}
    </div>
  )
}
