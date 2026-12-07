import { Fragment, useEffect, useRef } from 'react'
import Icon from './Icon.jsx'
import { TYPE_STYLE, TYPE_ICON, MACRO_STYLE } from './ui.js'
import gym from '../data/gym.json'
import { MEALS, SHORT, wIdx, iso, fmt, sum, mealItems, shiftLabel } from '../lib/schedule.js'

const Note = ({ children, tone = 'warn' }) => (
  <div className={`text-[13.5px] rounded-[10px] px-3 py-2 flex gap-2 items-start ${tone === 'warn' ? 'bg-warn-soft' : 'bg-accent-soft'}`}>
    <Icon name="info" className="w-[18px] h-[18px] mt-0.5 text-warn" /><span>{children}</span>
  </div>
)

function MealDetail({ d, x, P }) {
  const items = mealItems(d, x), [k, p] = sum(items)
  const notes = []
  if (x.split) notes.push('نهار F1: البنانة واللوز خليهم للبوز ف الخدمة (09:30).')
  if (x.kind === 'pause') notes.push('خود البنانة واللوز معاك للخدمة.')
  if (x.atWork) notes.push('خود البواطة معاك للخدمة وحطها ف التلاجة حتى للبوز.')
  if (x.atSchool) notes.push('خود البواطة معاك للمدرسة.')
  if (x.kind === 'box1' && wIdx(d) === 3) notes.push('اليوم الرابع ديال الروز: شمو قبل ما تسخنو. إلا تبدل، طيب روز جديد.')
  if (x.kind === 'snack' && items.some(i => i.icon === 'shaker')) notes.push('Clear Whey: 30 g (3 معالق كبار) ف 500 ml ديال الما البارد، بلا حليب.')
  return (
    <>
      <div className="flex gap-2">
        <span className="num bg-sunk rounded-full px-3 py-0.5 text-[13px] font-semibold">{fmt(k)} kcal</span>
        <span className="bg-sunk rounded-full px-3 py-0.5 text-[13px] font-semibold"><span className="num">{fmt(p)} g</span> بروتين</span>
      </div>
      <ul className="flex flex-col">
        {items.map((it, i) => (
          <li key={i} className="grid grid-cols-[38px_minmax(0,1fr)_auto] gap-2.5 items-center py-2 border-t first:border-t-0 border-line">
            <span className={`w-[38px] h-[38px] rounded-[10px] grid place-items-center ${MACRO_STYLE[it.macro]}`}><Icon name={it.icon} /></span>
            <div className="min-w-0">
              <b className="font-semibold">{it.name}</b> <span className="ltr text-[12.5px] text-muted">{it.de}</span>
              <div className="flex gap-1.5 flex-wrap mt-0.5 text-[12.5px]">
                <span className="bg-sunk rounded-md px-1.5">{it.measure}</span><span className="num font-semibold">{it.amount}</span>
              </div>
              {it.alt && <div className="text-[12.5px] text-muted">{it.alt}</div>}
            </div>
            <span className="text-[13px] text-left leading-snug"><span className="num">{fmt(it.kcal)}</span><small className="text-muted"> kcal</small><br />{it.protein ? <><span className="num">{fmt(it.protein)}</span><small className="text-muted"> g P</small></> : null}</span>
          </li>
        ))}
      </ul>
      {notes.map((n, i) => <Note key={i}>{n}</Note>)}
    </>
  )
}

function CookDetail({ cook }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {cook.items.map((i, k) => (
          <div key={k} className="flex flex-col items-start gap-0.5 bg-sunk rounded-xl p-2.5">
            <span className={`w-[38px] h-[38px] rounded-[10px] grid place-items-center ${MACRO_STYLE[i.macro]}`}><Icon name={i.icon} /></span>
            <b className="num text-[15px]">{i.amount}</b><span className="text-[12.5px]">{i.name}</span>
          </div>
        ))}
      </div>
      <ol className="list-decimal ps-5 flex flex-col gap-1 text-sm">{cook.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
    </>
  )
}

function GymDetail({ d, gk, dayDoc, allDays, onToggle, onSet }) {
  const day = gym.days[gk], g = dayDoc.gym || {}, ch = dayDoc.checks || {}
  const prev = Object.values(allDays).filter(x => x.date < iso(d) && x.gk === gk && x.gym && Object.keys(x.gym).length)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  const names = a => (a || []).map(k => gym.regions[k] || k).join('، ')
  return (
    <>
      <p className="text-muted text-[13.5px]">{day.muscles} · {day.exercises.reduce((s, e) => s + e.sets, 0)} مجموعة</p>
      <Note tone="ok">التسخين 10 دقايق: 5 دقايق بيسكليت، ومن بعد مجموعة بـ 50% × 10 ومجموعة بـ 75% × 5 ف التمرين اللول.</Note>
      {day.exercises.map((e, i) => {
        const saved = g[i] || [], last = prev?.gym?.[i]?.filter(s => s && s.r) || []
        const topRep = +e.reps.split('–')[1], allTop = last.length >= e.sets && last.every(s => s.r >= topRep)
        const maxW = Math.max(0, ...last.map(s => s.w || 0)), cid = 'ex' + i, done = !!ch[cid]
        return (
          <details key={i} open={i === 0} className="border border-line rounded-xl overflow-hidden">
            <summary className="list-none flex items-center gap-1.5 p-2 ps-3 cursor-pointer text-gym">
              <button onClick={ev => { ev.preventDefault(); onToggle(cid) }} aria-pressed={done} aria-label={e.name.en} className="w-[34px] h-[34px] grid place-items-center flex-none">
                <span className={`w-[22px] h-[22px] rounded-full border-[1.8px] border-current grid place-items-center ${done ? 'bg-current' : 'opacity-60'}`}>{done && <Icon name="check" className="w-4 h-4 text-surface" />}</span>
              </button>
              <span className="flex flex-col min-w-0 text-ink">
                <b className={`font-display font-semibold text-[15px] ltr text-right ${done ? 'line-through opacity-60' : ''}`}>{i + 1}. {e.name.en}</b>
                <span className="text-[12.5px] text-muted">{e.name.darija} · <span className="num" dir="ltr">{e.sets}×{e.reps}</span>{e.superset ? ` · Superset ${e.superset}` : ''}</span>
              </span>
            </summary>
            <div className="px-3 pb-3 pt-1 flex flex-col gap-2 border-t border-line">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 items-baseline text-sm">
                {[['EN', e.name.en, true], ['DE', e.name.de, true], ['دارجة', e.name.darija]].map(([l, v, ltr]) => (
                  <Fragment key={l}><span className="text-[11px] font-bold text-muted bg-sunk rounded-md px-1.5 text-center">{l}</span><span className={ltr ? 'ltr' : ''}>{v}</span></Fragment>
                ))}
              </div>
              <div className="flex gap-1.5 flex-wrap text-[12.5px] text-muted">
                <span className="bg-sunk rounded-lg px-2 py-0.5">المجموعات <b className="num text-ink">{e.sets}</b></span>
                <span className="bg-sunk rounded-lg px-2 py-0.5">التكرارات <b className="num text-ink">{e.reps}</b></span>
                <span className="bg-sunk rounded-lg px-2 py-0.5">الراحة <b className="num text-ink">{e.rest === '—' ? '0' : e.rest}</b></span>
              </div>
              <div className="flex flex-col gap-0.5 text-[13px]">
                <span className="flex gap-1.5"><i className="w-[11px] h-[11px] rounded-sm mt-1.5 flex-none bg-[#17944F]" />حس ف: <b>{names(e.feel)}</b></span>
                {e.helpers?.length > 0 && <span className="flex gap-1.5"><i className="w-[11px] h-[11px] rounded-sm mt-1.5 flex-none bg-[#9FD9B6]" />كيعاون: {names(e.helpers)}</span>}
                <span className="flex gap-1.5"><i className="w-[11px] h-[11px] rounded-sm mt-1.5 flex-none bg-bad" />ماشي ف: <b>{names(e.notHere)}</b></span>
              </div>
              <h4 className="font-display font-semibold text-sm mt-1">الخطوات</h4>
              <ol className="list-decimal ps-5 flex flex-col gap-1 text-sm">{e.steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
              <h4 className="font-display font-semibold text-sm">أخطاء ما تديرهاش</h4>
              <ul className="flex flex-col gap-0.5 text-[13px]">{e.mistakes.map((s, k) => <li key={k} className="flex gap-1.5"><Icon name="close" className="w-3.5 h-3.5 text-bad mt-1" />{s}</li>)}</ul>
              <a className="flex items-center justify-center gap-2 rounded-xl min-h-[48px] bg-[#C4302B] text-white font-semibold" target="_blank" rel="noopener"
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(e.name.en + ' proper form')}`}><Icon name="play" />شوف الفيديو ف YouTube</a>
              <a className="flex items-center justify-center gap-2 rounded-xl min-h-[42px] bg-accent-soft text-accent font-semibold text-sm" target="_blank" rel="noopener"
                href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(e.name.en + ' exercise')}`}><Icon name="image" />شوف التصاور ف Google</a>
              {e.alt && <p className="text-[12.5px] text-muted">{e.alt}</p>}
              <p className="text-[12.5px] text-muted">
                {last.length ? <>المرة اللي فاتت: <span className="num">{last.map(s => `${s.w ?? 0}×${s.r}`).join(' · ')}</span>
                  {allTop && <span className="ms-1 text-xs font-bold px-2 rounded-full bg-meal-soft text-meal">زيد الوزن: {maxW + (day.upper ? 2.5 : 5)} kg</span>}</>
                  : 'أول مرة: بدا بوزن خفيف وتعلم الحركة.'}
              </p>
              <div className="flex flex-col gap-1.5 bg-sunk rounded-xl p-2">
                <div className="grid grid-cols-[26px_1fr_1fr] gap-2 text-[11.5px] text-muted font-semibold text-center"><span>#</span><span>kg</span><span>التكرارات</span></div>
                {[...Array(e.sets)].map((_, k) => (
                  <div key={k} className="grid grid-cols-[26px_1fr_1fr] gap-2 items-center">
                    <span className="num text-center text-muted text-[13px]">{k + 1}</span>
                    {['w', 'r'].map(f => (
                      <input key={f} type="number" inputMode={f === 'w' ? 'decimal' : 'numeric'} step={f === 'w' ? '0.5' : '1'} min="0"
                        placeholder={f === 'w' ? 'kg' : e.reps} defaultValue={saved[k]?.[f] ?? ''}
                        aria-label={`${e.name.en} مجموعة ${k + 1} ${f === 'w' ? 'kg' : 'تكرارات'}`}
                        onChange={ev => onSet(i, k, f, ev.target.value)}
                        className="w-full min-w-0 h-10 border border-line rounded-[9px] bg-surface text-center font-display font-semibold text-base ltr" />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </details>
        )
      })}
    </>
  )
}

// your own task: when it comes back, change it, take it off
function TaskDetail({ t, onEdit, onDelete }) {
  const btn = 'min-h-[42px] rounded-xl border border-line font-semibold text-[13.5px] inline-flex items-center justify-center gap-1.5 px-3'
  const when = t.date ? 'غير هاد النهار' : t.days.length === 7 ? 'ديما · كل نهار' : `ديما · ${t.days.map(w => SHORT[w]).join('، ')}`
  return (
    <>
      <p className="text-[13.5px] text-muted flex items-center gap-1.5">{!t.date && <Icon name="repeat" className="w-4 h-4" />}{when}</p>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={onEdit} className={btn}><Icon name="pen" className="w-4 h-4" />بدل</button>
        {t.date
          ? <button onClick={() => onDelete('all')} className={`${btn} text-bad`}><Icon name="trash" className="w-4 h-4" />حيدها</button>
          : <button onClick={() => onDelete('day')} className={btn}><Icon name="trash" className="w-4 h-4" />حيدها غير اليوم</button>}
      </div>
      {!t.date && <button onClick={() => onDelete('all')} className={`${btn} text-bad border-bad/40`}><Icon name="trash" className="w-4 h-4" />حيدها ديما (من كل نهار)</button>}
    </>
  )
}

export default function Sheet({ d, P, x, dayDoc, allDays, onClose, onToggle, onSet, onShift, onReset, onEditTask, onDeleteTask }) {
  const closeRef = useRef(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true, focusVisible: false })
    const k = e => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  const done = !!dayDoc.checks?.[x.id]
  let sub = '', body
  if (x.type === 'meal') {
    const lt = (x.kind === 'box1' || x.kind === 'box2') ? P.m : P.b
    const title = x.kind === 'ftour' ? MEALS.breakfast[P.b].title : x.kind === 'snack' ? MEALS.snack[P.b].title : x.kind === 'pause' ? 'من الفطور ديالك' : MEALS.prep[P.m].title
    sub += ` · ${lt} · ${title}`
    if (x.kind === 'box1') sub += ` · البواطة ${P.bx[0]} من ${P.bx[2]}`
    if (x.kind === 'box2') sub += ` · البواطة ${P.bx[1]} من ${P.bx[2]}`
    body = <MealDetail d={d} x={x} P={P} />
  } else if (x.type === 'cook') { sub += ` · ${P.cook.for}`; body = <CookDetail cook={P.cook} /> }
  else if (x.type === 'gym') body = <GymDetail d={d} gk={x.gk} dayDoc={dayDoc} allDays={allDays} onToggle={onToggle} onSet={onSet} />
  else if (x.type === 'study') body = <p>وقت الحفظ ديالك. خلي التليفون بعيد، وبدا بالحاجة الصعيبة.</p>
  else if (x.type === 'sleep') body = <><p>{x.sub}. ساعة قبل: بلا شاشة، وحضر الحوايج ديال غدا.</p>{P.cn === 'F1' && <p>غدا F1: الفيق 04:15 والطوبيس 05:00.</p>}</>
  else if (x.type === 'wake') body = <><p>{x.sub}.</p><p>شرب كاس ديال الما وخود الكرياتين مع الفطور.</p></>
  else if (x.type === 'work') body = <p>{shiftLabel(P.c).long}</p>
  else if (x.type === 'tidy') body = (
    <ul className="flex flex-col gap-2 text-[14.5px]">
      <li><b>البيت:</b> رجع كل حاجة لبلاصتها، نقي الطابلة، ووجد الحوايج ديال غدا (الحوايج، البواطات، الصاك).</li>
      <li><b>الراس:</b> كتب 3 حوايج مهمين ديال غدا، وكتب أي حاجة شاغلة بالك باش تخرج من راسك.</li>
      <li className="text-muted">ومن بعد: بلا شاشة، نعس مرتاح.</li>
    </ul>
  )
  else if (x.type === 'task') body = <TaskDetail t={x.task} onEdit={() => onEditTask(x.task)} onDelete={how => onDeleteTask(x.task, how)} />
  else body = <p>ساعة ديال الطريق. مزيان للمراجعة بـ Anki ولا الاستماع بالألماني.</p>

  return (
    <div className="fixed inset-0 z-50 bg-[rgba(10,20,16,.45)] flex items-end justify-center" onClick={e => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={x.title}>
      <div className="sheet-in bg-surface border-t border-line w-full max-w-[720px] max-h-[88vh] overflow-auto rounded-t-[18px] gutter pt-3.5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] flex flex-col gap-3">
        <div className="grid grid-cols-[40px_minmax(0,1fr)_40px] gap-2.5 items-center">
          <span className={`w-10 h-10 rounded-xl grid place-items-center ${TYPE_STYLE[x.type]}`}><Icon name={TYPE_ICON[x.type]} /></span>
          <div className="min-w-0"><h3 className="font-display font-semibold text-[17px]">{x.title}</h3><p className="text-muted text-[13px]"><span className="num" dir="ltr">{x.s} – {x.e}</span>{sub}</p></div>
          <button ref={closeRef} onClick={onClose} aria-label="سد" className="w-10 h-10 rounded-[10px] border border-line grid place-items-center"><Icon name="close" /></button>
        </div>
        {x.check && (
          <button onClick={() => onToggle(x.id)} aria-pressed={done}
            className={`flex items-center justify-center gap-2 min-h-[46px] rounded-xl border-[1.5px] border-accent font-semibold ${done ? 'bg-accent text-surface' : 'text-accent'}`}>
            <Icon name="check" />{done ? 'مدار' : 'علّم بلي درتها'}
          </button>
        )}
        {x.lane === 'act' && onShift && (
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
              <button onClick={() => onShift(x.id, -15)} className="min-h-[42px] rounded-xl border border-line font-semibold text-[13.5px]">15 د قبل</button>
              <span className="num text-[13px] text-muted px-1" dir="ltr">{x.s}</span>
              <button onClick={() => onShift(x.id, 15)} className="min-h-[42px] rounded-xl border border-line font-semibold text-[13.5px]">15 د من بعد</button>
            </div>
            {x.from && x.from !== x.s && (
              <button onClick={() => onReset(x.id)} className="self-center text-[13px] font-semibold text-accent px-2 min-h-[34px]">رجعها ل <span className="num">{x.from}</span> (الوقت الأصلي)</button>
            )}
          </div>
        )}
        <div className="flex flex-col gap-2.5">{body}</div>
      </div>
    </div>
  )
}
