import Icon from './Icon.jsx'
import { SHIFT_STYLE } from './ui.js'
import { SHORT, MONTHS, GYM_KEY, addDays, iso, shiftOf, shiftLabel, planFor, checkables } from '../lib/schedule.js'

export default function WeekStrip({ weekStart, sel, today, days, onPick, onWeek, onToday }) {
  const week = [...Array(7)].map((_, i) => addDays(weekStart, i))
  const first = week[0], last = week[6]
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => onWeek(-1)} aria-label="الأسبوع اللي فات" className="w-[38px] h-[38px] rounded-[10px] border border-line grid place-items-center"><Icon name="prev" className="w-[18px] h-[18px]" /></button>
        <span className="flex items-center gap-2 font-display font-semibold text-sm">
          {first.getDate()} {MONTHS[first.getMonth()]} – {last.getDate()} {MONTHS[last.getMonth()]}
          <button onClick={onToday} className="border border-line bg-sunk rounded-full px-2.5 text-xs font-semibold">اليوم</button>
        </span>
        <button onClick={() => onWeek(1)} aria-label="الأسبوع الجاي" className="w-[38px] h-[38px] rounded-[10px] border border-line grid place-items-center"><Icon name="next" className="w-[18px] h-[18px]" /></button>
      </div>
      <div className="grid grid-cols-7 gap-[5px] sticky top-0 z-30 bg-surface py-1.5 shadow-[0_6px_6px_-6px_rgb(var(--ink)/0.12)]">
        {week.map((d, i) => {
          const c = shiftOf(d), on = iso(d) === iso(sel), isToday = iso(d) === iso(today)
          const P = planFor(d, days), ids = checkables(P), ch = days[iso(d)]?.checks || {}
          const done = ids.filter(x => ch[x]).length
          return (
            <button key={i} onClick={() => onPick(d)} aria-pressed={on}
              className={`min-w-0 rounded-xl border py-1.5 px-0.5 flex flex-col items-center gap-[3px] ${on ? 'bg-ink border-ink text-surface' : isToday ? 'bg-surface border-ink' : 'bg-surface border-line'}`}>
              <span className={`text-[11px] whitespace-nowrap ${on ? 'text-surface' : 'text-muted'}`}>{SHORT[i]}</span>
              <span className="num font-semibold text-[17px] leading-tight">{d.getDate()}</span>
              <span className={`text-[10.5px] font-bold font-display px-1.5 rounded ${SHIFT_STYLE[c || '/'] || SHIFT_STYLE['/']}`}>{c ? shiftLabel(c).short : '–'}</span>
              <span className={`w-[70%] h-1 rounded overflow-hidden ltr ${on ? 'bg-surface/25' : 'bg-sunk'}`}><i className="block h-full bg-accent" style={{ width: `${ids.length ? (done / ids.length) * 100 : 0}%` }} /></span>
              <span className="h-[13px] flex gap-0.5">
                {GYM_KEY[i] && <Icon name="dumbbell" className={`w-[13px] h-[13px] ${on ? '' : 'text-gym'}`} />}
                {P.cook && <Icon name="fire" className={`w-[13px] h-[13px] ${on ? '' : 'text-cook'}`} />}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
