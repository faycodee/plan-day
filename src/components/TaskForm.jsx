import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { Choice } from './Settings.jsx'
import { DAYS, SHORT, MONTHS, iso, wIdx, hm, toMin } from '../lib/schedule.js'

const LENGTHS = [[15, '15 د'], [30, '30 د'], [45, '45 د'], [60, 'ساعة'], [90, 'ساعة ونص'], [120, 'جوج سوايع']]
const ALL = [0, 1, 2, 3, 4, 5, 6]
const newId = () => 't-' + Math.random().toString(36).slice(2, 10).padEnd(8, '0')

// first free quarter hour from now (today), else 10:00
function startFor(d) {
  const now = new Date()
  if (iso(d) !== iso(now)) return '10:00'
  return hm(Math.min(Math.ceil((now.getHours() * 60 + now.getMinutes() + 5) / 15) * 15, 1425))
}

// Add a task of your own, or change one (task = the one to change).
// "غير هاد النهار": only the day you are looking at · "ديما": every week on the days you pick, from that day on.
export default function TaskForm({ d, task, onSave, onClose }) {
  const [title, setTitle] = useState(task?.title || '')
  const [time, setTime] = useState(task ? hm(task.s) : startFor(d))
  const [len, setLen] = useState(task?.len || 30)
  const [always, setAlways] = useState(!!task && !task.date)
  const [days, setDays] = useState(task?.days || ALL)
  const input = useRef(null)

  useEffect(() => { input.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])

  const ok = title.trim() && /^\d{2}:\d{2}$/.test(time) && (!always || days.length)
  const toggleDay = w => setDays(ds => (ds.includes(w) ? ds.filter(x => x !== w) : [...ds, w].sort()))
  const save = e => {
    e.preventDefault()
    if (!ok) return
    const t = { id: task?.id || newId(), title: title.trim().slice(0, 80), s: toMin(time), len }
    if (always) Object.assign(t, { days, from: task && !task.date ? task.from : iso(d) }, task?.skip ? { skip: task.skip } : {})
    else t.date = task?.date || iso(d)
    onSave(t)
  }
  const dayName = `${DAYS[wIdx(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`

  return (
    <div className="fixed inset-0 z-50 bg-[rgba(10,20,16,.45)] flex items-end justify-center" onClick={e => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={task ? 'بدل الحاجة' : 'زيد حاجة'}>
      <form onSubmit={save} className="sheet-in bg-surface border-t border-line w-full max-w-[720px] max-h-[88vh] overflow-auto rounded-t-[18px] gutter pt-3.5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <h3 className="font-display font-semibold text-[19px]">{task ? 'بدل الحاجة' : 'زيد حاجة'}</h3>
          <button type="button" onClick={onClose} aria-label="سد" className="w-10 h-10 rounded-[10px] border border-line grid place-items-center"><Icon name="close" /></button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">شنو غادي دير؟</span>
          <input ref={input} value={title} onChange={e => setTitle(e.target.value)} maxLength={80} placeholder="مثلا: كرياتين، نصيفط الإيميل، نتصل بماما…"
            className="h-12 border border-line rounded-xl px-3 bg-surface text-base" />
        </label>

        <div className="flex flex-wrap gap-4 items-end">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] text-muted">الوقت</span>
            <input type="time" step="300" value={time} onChange={e => setTime(e.target.value)} required
              className="num h-12 border border-line rounded-xl px-3 bg-surface text-base font-semibold ltr" />
          </label>
          <Choice label="شحال غادي تاخد" options={LENGTHS} value={len} onPick={setLen} />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">إمتى؟</span>
          <div className="grid grid-cols-2 gap-2">
            {[[false, 'غير هاد النهار', dayName], [true, 'ديما', 'كل أسبوع ف الأيام اللي تختار']].map(([v, l, sub]) => (
              <button type="button" key={l} onClick={() => setAlways(v)} aria-pressed={always === v}
                className={`text-right rounded-xl border-[1.5px] px-3 py-2 ${always === v ? 'border-accent bg-accent-soft' : 'border-line'}`}>
                <b className={`flex items-center gap-1.5 font-semibold ${always === v ? 'text-accent' : ''}`}>{v && <Icon name="repeat" className="w-4 h-4" />}{l}</b>
                <span className="block text-[12.5px] text-muted">{sub}</span>
              </button>
            ))}
          </div>
          {always && (
            <div className="grid grid-cols-7 gap-1.5 mt-1">
              {SHORT.map((n, w) => (
                <button type="button" key={w} onClick={() => toggleDay(w)} aria-pressed={days.includes(w)}
                  className={`rounded-lg border min-h-[38px] text-[12.5px] font-semibold ${days.includes(w) ? 'bg-accent border-accent text-surface' : 'border-line text-muted'}`}>{n}</button>
              ))}
            </div>
          )}
        </div>

        <button type="submit" disabled={!ok} className="min-h-[48px] rounded-xl bg-accent text-surface font-semibold disabled:opacity-40">{task ? 'سجل' : 'زيد'}</button>
      </form>
    </div>
  )
}
