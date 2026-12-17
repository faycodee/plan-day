import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { TYPE_STYLE, TYPE_ICON, MACRO_STYLE } from './ui.js'
import gym from '../data/gym.json'
import { MEALS, SHORT, DAYS, MONTHS, WORDS_GOAL, START_DAY, COOK_EVERY, wIdx, iso, fmt, sum, mealItems, shiftLabel, addDays } from '../lib/schedule.js'

const Note = ({ children, tone = 'warn' }) => (
  <div className={`text-[13.5px] rounded-[10px] px-3 py-2 flex gap-2 items-start ${tone === 'warn' ? 'bg-warn-soft' : 'bg-accent-soft'}`}>
    <Icon name="info" className="w-[18px] h-[18px] mt-0.5 text-warn" /><span>{children}</span>
  </div>
)
const dateText = s => { const [y, m, d] = s.split('-').map(Number), x = new Date(y, m - 1, d); return `${DAYS[wIdx(x)]} ${d} ${MONTHS[m - 1]}` }

function MealDetail({ d, x, P }) {
  const items = mealItems(d, x, P), [k, p] = sum(items), box = x.kind === 'box1' || x.kind === 'box2'
  const notes = []
  if (x.split) notes.push('نهار F1: البنانة واللوز خليهم للبوز ف الخدمة (09:30).')
  if (x.kind === 'pause') notes.push('خود البنانة واللوز معاك للخدمة.')
  if (x.atWork) notes.push('خود البواطة معاك للخدمة وحطها ف التلاجة حتى للبوز.')
  if (x.atSchool) notes.push('خود البواطة معاك للمدرسة.')
  if (box && !P.bx) notes.push('سالاو البواطات ديال الطياب اللي فات: كول روز + طون، ولا طيب اليوم.')
  else if (box && P.m === 'Y') notes.push('حل بواطة الطون، صفي الما ديالها، وزيدها للروز.')
  if (x.kind === 'box1' && P.k === COOK_EVERY) notes.push('اليوم الرابع ديال الروز: شمو قبل ما تسخنو. إلا تبدل، طيب روز جديد.')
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

// cooking: what to buy and do, and moving it to another day (from there it goes on every 4 days)
function CookDetail({ d, P, onMove }) {
  const btn = 'min-h-[42px] rounded-xl border border-line font-semibold text-[13.5px] disabled:opacity-40'
  return (
    <>
      <div className="flex flex-col gap-1.5 bg-cook-soft rounded-xl p-2.5">
        <span className="text-[13px]">بدل النهار ديال هاد الطياب. من بعد كيبقى كل {COOK_EVERY} أيام من النهار الجديد.</span>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => onMove(-1)} disabled={P.k <= 1} className={btn}>نهار قبل ({SHORT[wIdx(addDays(d, -1))]})</button>
          <button onClick={() => onMove(1)} className={btn}>نهار من بعد ({SHORT[wIdx(addDays(d, 1))]})</button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {P.cook.items.map((i, k) => (
          <div key={k} className="flex flex-col items-start gap-0.5 bg-sunk rounded-xl p-2.5">
            <span className={`w-[38px] h-[38px] rounded-[10px] grid place-items-center ${MACRO_STYLE[i.macro]}`}><Icon name={i.icon} /></span>
            <b className="num text-[15px]">{i.amount}</b><span className="text-[12.5px]">{i.name}</span>
          </div>
        ))}
      </div>
      <ol className="list-decimal ps-5 flex flex-col gap-1 text-sm">{P.cook.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
    </>
  )
}

// the study block: WORDS_GOAL (10) new words a day; you write how many you know 100% now
function StudyDetail({ d, words, total, onWords }) {
  const [v, setV] = useState(words ?? '')
  const put = n => { n = Math.max(0, Math.min(500, Math.round(n))); setV(n); onWords(n) }
  const n = +v || 0
  const btn = 'w-12 h-12 rounded-xl bg-surface border border-line grid place-items-center text-[22px] font-semibold text-study'
  return (
    <>
      <p className="text-[14px]">{WORDS_GOAL} كلمة جديدة، بكلشي ديالها. ومن بعد جرب راسك مع AI: وصف ليه الكلمة، وهو خاصو يخمنها.</p>
      {iso(d) < START_DAY ? <p className="text-[13px] text-muted">الحساب ديال الكلمات كيبدا من {dateText(START_DAY)}.</p> : (
      <div className="bg-study-soft rounded-xl p-3 flex flex-col gap-2.5">
        <label htmlFor="words" className="font-semibold text-[14px]">شحال من كلمة ضبطتي 100% اليوم؟</label>
        <div className="grid grid-cols-[48px_minmax(0,1fr)_48px] gap-2 items-center">
          <button type="button" onClick={() => put(n + 1)} aria-label="زيد كلمة" className={btn}>+</button>
          <input id="words" type="number" inputMode="numeric" min="0" max="500" step="1" placeholder="0" value={v}
            onChange={e => { const t = e.target.value; setV(t); onWords(t === '' ? null : Math.max(0, Math.min(500, Math.round(+t)))) }}
            className="w-full min-w-0 h-12 border border-line rounded-xl bg-surface text-center font-display font-bold text-[24px] ltr placeholder:text-muted/50" />
          <button type="button" onClick={() => put(n - 1)} disabled={n <= 0} aria-label="نقص كلمة" className={`${btn} disabled:opacity-40`}>−</button>
        </div>
        <span className="h-1.5 rounded-full bg-surface overflow-hidden ltr" role="img" aria-label={`${n} من ${WORDS_GOAL}`}>
          <i className="block h-full bg-study rounded-full" style={{ width: `${Math.min(n / WORDS_GOAL, 1) * 100}%` }} />
        </span>
        <div className="flex justify-between gap-2 text-[12.5px] text-muted">
          <span>الهدف: <span className="num">{WORDS_GOAL}</span> كلمة</span>
          <span>المجموع ديالك: <b className="num text-ink">{total.toLocaleString('en-US')}</b> كلمة</span>
        </div>
      </div>
      )}
      <p className="text-[12.5px] text-muted">خلي التليفون بعيد، وبدا بالكلمات الصعيبة. الرقم كيبان ف صفحة التطور.</p>
    </>
  )
}

// muscles in Arabic, English and German
function Muscles({ label, dot, keys, strong }) {
  if (!keys?.length) return null
  return (
    <div className="grid grid-cols-[66px_minmax(0,1fr)] gap-x-2 items-start">
      <span className="flex items-center gap-1.5 text-[13px] min-h-[34px]"><i className={`w-[11px] h-[11px] rounded-sm flex-none ${dot}`} />{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {keys.map(k => {
          const r = gym.regions[k] || { ar: k }
          return (
            <span key={k} className="bg-sunk rounded-lg px-2 py-1 leading-tight">
              <span className={`block text-[13px] ${strong ? 'font-bold' : 'font-medium'}`}>{r.ar}</span>
              {r.en && <span className="block text-[12px] text-muted"><bdi>{r.en} · {r.de}</bdi></span>}
            </span>
          )
        })}
      </div>
    </div>
  )
}

// your own notes for one exercise (one point per line); always on top when you open it
function ExerciseNotes({ id, text, onSave }) {
  const [edit, setEdit] = useState(false), [v, setV] = useState(text || '')
  const lines = (text || '').split('\n').map(s => s.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean)
  if (edit) return (
    <div className="flex flex-col gap-2 bg-wake-soft rounded-xl p-2.5">
      <label htmlFor={`note-${id}`} className="text-[13px] font-semibold">الملاحظات ديالك (Stichpunkte): كل سطر نقطة</label>
      <textarea id={`note-${id}`} rows={4} value={v} onChange={e => setV(e.target.value)} autoFocus dir="auto" maxLength={1500}
        placeholder={'مثلا: الكتاف لور ولتحت\nSitz auf Stufe 4'} className="w-full rounded-[9px] border border-line bg-surface p-2 text-[14px] leading-relaxed" />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => { onSave(v.trim()); setEdit(false) }} className="min-h-[40px] rounded-xl bg-accent text-surface font-semibold">سجل</button>
        <button type="button" onClick={() => { setV(text || ''); setEdit(false) }} className="min-h-[40px] rounded-xl border border-line bg-surface font-semibold">لغي</button>
      </div>
    </div>
  )
  if (!lines.length) return (
    <button type="button" onClick={() => setEdit(true)} className="flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-dashed border-line text-[13.5px] font-semibold text-muted">
      <Icon name="pen" className="w-4 h-4" />زيد ملاحظات (Stichpunkte)
    </button>
  )
  return (
    <div className="bg-wake-soft rounded-xl ps-3 pe-1 py-1.5 flex gap-1 items-start">
      <ul className="flex-1 min-w-0 flex flex-col gap-0.5 text-[14px] list-disc ps-4 py-1">{lines.map((l, i) => <li key={i}><bdi>{l}</bdi></li>)}</ul>
      <button type="button" onClick={() => { setV(text); setEdit(true) }} aria-label="بدل الملاحظات" className="w-9 h-9 grid place-items-center rounded-lg text-muted flex-none"><Icon name="pen" className="w-4 h-4" /></button>
    </div>
  )
}

function GymDetail({ d, gk, dayDoc, allDays, notes, onToggle, onSet, onNote }) {
  const day = gym.days[gk], g = dayDoc.gym || {}, ch = dayDoc.checks || {}
  // the same workout on earlier days, newest first
  // (only from START_DAY on: before it you had not started)
  const before = Object.values(allDays).filter(x => x?.gk === gk && x.gym && x.date < iso(d) && x.date >= START_DAY).sort((a, b) => (a.date < b.date ? 1 : -1))
  return (
    <>
      <p className="text-muted text-[13.5px]">{day.muscles} · {day.exercises.reduce((s, e) => s + e.sets, 0)} مجموعة</p>
      <Note tone="ok">التسخين 10 دقايق: 5 دقايق بيسكليت، ومن بعد مجموعة بـ 50% × 10 ومجموعة بـ 75% × 5 ف التمرين اللول.</Note>
      {day.exercises.map((e, i) => {
        // the last time you did this exercise: set by set
        const lastDoc = before.find(x => (x.gym[i] || []).some(s => s && (s.r != null || s.w != null)))
        const last = lastDoc?.gym[i] || [], reps = last.filter(s => s && s.r)
        const topRep = +e.reps.split('–')[1], allTop = reps.length >= e.sets && reps.every(s => s.r >= topRep)
        const maxW = Math.max(0, ...last.map(s => s?.w || 0)), saved = g[i] || [], cid = 'ex' + i, done = !!ch[cid]
        const note = notes[e.id]
        return (
          <details key={i} open={i === 0} className="border border-line rounded-xl overflow-hidden">
            <summary className="list-none flex items-center gap-1.5 p-2 ps-3 cursor-pointer text-gym">
              <button onClick={ev => { ev.preventDefault(); onToggle(cid) }} aria-pressed={done} aria-label={e.name.en} className="w-[34px] h-[34px] grid place-items-center flex-none">
                <span className={`w-[22px] h-[22px] rounded-full border-[1.8px] border-current grid place-items-center ${done ? 'bg-current' : 'opacity-60'}`}>{done && <Icon name="check" className="w-4 h-4 text-surface" />}</span>
              </button>
              <span className="flex flex-col min-w-0 flex-1 text-ink">
                <b className={`font-display font-semibold text-[15px] ltr text-right ${done ? 'line-through opacity-60' : ''}`}>{i + 1}. {e.name.en}</b>
                <span className="text-[12.5px] text-muted"><bdi>{e.name.de}</bdi> · <span className="num" dir="ltr">{e.sets}×{e.reps}</span>{e.superset ? ` · Superset ${e.superset}` : ''}</span>
              </span>
              {note && <Icon name="pen" className="w-4 h-4 text-muted flex-none me-1" />}
            </summary>
            <div className="px-3 pb-3 pt-2 flex flex-col gap-2 border-t border-line">
              <ExerciseNotes key={note || ''} id={e.id} text={note} onSave={t => onNote(e.id, t)} />
              <div className="flex gap-1.5 flex-wrap text-[12.5px] text-muted">
                <span className="bg-sunk rounded-lg px-2 py-0.5">المجموعات <b className="num text-ink">{e.sets}</b></span>
                <span className="bg-sunk rounded-lg px-2 py-0.5">التكرارات <b className="num text-ink">{e.reps}</b></span>
                <span className="bg-sunk rounded-lg px-2 py-0.5">الراحة <b className="num text-ink">{e.rest === '—' ? '0' : e.rest}</b></span>
              </div>
              <div className="flex flex-col gap-1.5">
                <Muscles label="حس ف" dot="bg-[#17944F]" keys={e.feel} strong />
                <Muscles label="كيعاون" dot="bg-[#9FD9B6]" keys={e.helpers} />
                <Muscles label="ماشي ف" dot="bg-bad" keys={e.notHere} />
              </div>
              <h4 className="font-display font-semibold text-sm">أخطاء ما تديرهاش</h4>
              <ul className="flex flex-col gap-0.5 text-[13px]">{e.mistakes.map((s, k) => <li key={k} className="flex gap-1.5"><Icon name="close" className="w-3.5 h-3.5 text-bad mt-1" />{s}</li>)}</ul>
              <a className="flex items-center justify-center gap-2 rounded-xl min-h-[48px] bg-[#C4302B] text-white font-semibold" target="_blank" rel="noopener"
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(e.name.en + ' proper form')}`}><Icon name="play" />شوف الفيديو ف YouTube</a>
              <a className="flex items-center justify-center gap-2 rounded-xl min-h-[42px] bg-accent-soft text-accent font-semibold text-sm" target="_blank" rel="noopener"
                href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(e.name.en + ' exercise')}`}><Icon name="image" />شوف التصاور ف Google</a>
              {e.alt && <p className="text-[12.5px] text-muted">{e.alt}</p>}
              <p className="text-[12.5px] text-muted">
                {lastDoc ? <>بالزرق: شحال درتي آخر مرة ({dateText(lastDoc.date)}).
                  {allTop && <span className="ms-1 text-xs font-bold px-2 rounded-full bg-meal-soft text-meal">زيد الوزن: {maxW + (day.upper ? 2.5 : 5)} kg</span>}</>
                  : 'أول مرة: بدا بوزن خفيف وتعلم الحركة.'}
              </p>
              <div className="flex flex-col gap-1.5 bg-sunk rounded-xl p-2">
                <div className="grid grid-cols-[26px_1fr_1fr] gap-2 text-[11.5px] text-muted font-semibold text-center"><span>#</span><span>kg</span><span>التكرارات</span></div>
                {[...Array(e.sets)].map((_, k) => {
                  const was = last[k] || {}
                  return (
                    <div key={k} className="grid grid-cols-[26px_1fr_1fr] gap-2 items-center">
                      <span className="num text-center text-muted text-[13px]">{k + 1}</span>
                      {['w', 'r'].map(f => {
                        const old = was[f] != null && was[f] !== ''
                        return (
                          <input key={f} type="number" inputMode={f === 'w' ? 'decimal' : 'numeric'} step={f === 'w' ? '0.5' : '1'} min="0"
                            placeholder={old ? (f === 'w' ? `${was.w} kg` : `${was.r}`) : (f === 'w' ? 'kg' : e.reps)} defaultValue={saved[k]?.[f] ?? ''}
                            aria-label={`${e.name.en} مجموعة ${k + 1} ${f === 'w' ? 'kg' : 'تكرارات'}${old ? ` (آخر مرة ${was[f]})` : ''}`}
                            onChange={ev => onSet(i, k, f, ev.target.value)}
                            className={`w-full min-w-0 h-10 border border-line rounded-[9px] bg-surface text-center font-display font-semibold text-base ltr ${old ? 'placeholder:text-work/60' : 'placeholder:text-muted/60'}`} />
                        )
                      })}
                    </div>
                  )
                })}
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

export default function Sheet({ d, P, x, dayDoc, allDays, notes, wordsTotal, onClose, onToggle, onSet, onShift, onReset, onEditTask, onDeleteTask, onWords, onNote, onMoveCook }) {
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
    if (P.bx && x.kind === 'box1') sub += ` · البواطة ${P.bx[0]} من ${P.bx[2]}`
    if (P.bx && x.kind === 'box2') sub += ` · البواطة ${P.bx[1]} من ${P.bx[2]}`
    body = <MealDetail d={d} x={x} P={P} />
  } else if (x.type === 'cook') { sub += ` · ${P.cook.for}`; body = <CookDetail d={d} P={P} onMove={onMoveCook} /> }
  else if (x.type === 'gym') body = <GymDetail d={d} gk={x.gk} dayDoc={dayDoc} allDays={allDays} notes={notes} onToggle={onToggle} onSet={onSet} onNote={onNote} />
  else if (x.type === 'study') body = <StudyDetail d={d} words={dayDoc.words} total={wordsTotal} onWords={onWords} />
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
