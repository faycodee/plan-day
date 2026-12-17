import { useMemo, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { Choice } from '../components/Settings.jsx'
import { Columns, Meters, Spark } from '../components/charts.jsx'
import { history, summary, gymProgress, dayName, TARGET, GOOD, WORDS, START_DAY, MEALS_SHOWN } from '../lib/stats.js'
import { MONTHS } from '../lib/schedule.js'
import { useClock, dayNow } from '../lib/clock.js'

const RANGES = [[7, '7 أيام'], [30, '30 يوم'], [90, '90 يوم']]
const pct = x => `${Math.round(x * 100)}%`
const short = d => `${d.getDate()}/${d.getMonth() + 1}`
const r0 = x => Math.round(x || 0)
// Darija counting: 1 نهار · 2–10 أيام · 11+ يوم (and the same for مرة)
const daysW = k => (k === 1 ? 'نهار' : k <= 10 ? 'أيام' : 'يوم'), timesW = k => (k === 1 ? 'مرة' : k <= 10 ? 'مرات' : 'مرة')
const N = ({ children }) => <span dir="ltr" className="whitespace-nowrap">{children}</span> // a number with its unit, kept in one piece

const Card = ({ title, sub, children }) => (
  <section className="border border-line rounded-2xl p-3.5 flex flex-col gap-3">
    <div>
      <h2 className="font-display font-semibold text-[16px]">{title}</h2>
      {sub && <p className="text-[12.5px] text-muted mt-0.5">{sub}</p>}
    </div>
    {children}
  </section>
)

// label · value · a line under it (a change, or what the value means)
const Tile = ({ label, value, children }) => (
  <div className="bg-sunk rounded-xl px-3 py-2.5 min-w-0 flex flex-col">
    <span className="text-[12.5px] text-muted">{label}</span>
    <b className="font-display font-semibold text-[24px] leading-tight" dir="ltr" style={{ textAlign: 'right' }}>{value}</b>
    <span className="text-[12px] text-muted mt-0.5">{children}</span>
  </div>
)

// The progress page (/dashboard): how your days went, built from your ✓ and your gym sets.
export default function Dashboard({ days, go }) {
  const [n, setN] = useState(30)
  const todayKey = useClock(dayNow) // a new day shows up even if the app stayed open
  const all = useMemo(() => history(days, new Date(`${todayKey}T12:00:00`)), [days, todayKey])
  const S = useMemo(() => summary(all, n), [all, n])
  const from = S.days[0]?.date || ''
  const lifts = useMemo(() => gymProgress(days, from), [days, from])

  const head = (
    <div className="flex flex-col gap-3">
      <div>
        <h1 className="font-display font-bold text-[clamp(21px,5vw,27px)]">التطور ديالك</h1>
        <p className="text-muted text-[13.5px]">من الحوايج اللي علمتي ✓، الكلمات اللي ضبطتي، والكيلو ديال الجيم.</p>
      </div>
      {all.length > 0 && <Choice options={RANGES} value={n} onPick={setN} />}
    </div>
  )
  if (!all.length) return (
    <div className="flex flex-col gap-4">
      {head}
      <Card title="مازال ما كاين والو هنا">
        <p className="text-[14px]">علم ✓ على الحوايج اللي درتي ف الرئيسية، وسجل الكيلو ف الجيم. من النهار اللول غادي يبان التطور ديالك هنا.</p>
        <p className="text-[13px] text-muted">كلشي كيتحسب من {dayName(new Date(`${START_DAY}T12:00:00`))} (من 0).</p>
        <button onClick={() => go('/')} className="self-start rounded-xl bg-accent text-surface font-semibold px-4 min-h-[42px]">سير للرئيسية</button>
      </Card>
    </div>
  )

  const today = all[all.length - 1], delta = S.prevAvg == null ? null : S.avg - S.prevAvg
  const counted = S.days.length < n ? `من ${dayName(S.days[0].d)} (${S.days.length} ${daysW(S.days.length)})` : `آخر ${n} ${daysW(n)}`
  const proteinMax = Math.max(TARGET.protein * 1.25, ...S.days.map(s => s.protein))
  // words are counted from START_DAY (everything started at 0 that day)
  const W = S.words, wordsMax = Math.max(WORDS * 1.5, ...W.days.map(s => s.words))
  const [, fm, fd] = START_DAY.split('-').map(Number), wordsSince = `${fd} ${MONTHS[fm - 1]}`
  const wordsCounted = W.days.length < S.days.length ? `من ${dayName(W.days[0].d)} (${W.days.length} ${daysW(W.days.length)})` : counted
  const wordTicks = [0, 5, 10, 15, 20, 30, 40, 60, 80, 100, 150, 200].filter(v => v <= wordsMax && (wordsMax <= 20 || v % (wordsMax <= 40 ? 10 : 20) === 0))

  return (
    <div className="flex flex-col gap-4">
      {head}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Tile label="اليوم" value={pct(today.pct)}>درتي {today.done} من {today.total}</Tile>
        <Tile label="المعدل" value={pct(S.avg)}>
          {delta === null ? counted : (
            <span className="inline-flex items-center gap-1">
              <Icon name={delta >= 0 ? 'up' : 'down'} className={`w-3.5 h-3.5 ${delta >= 0 ? 'text-accent' : 'text-bad'}`} />
              <span dir="ltr">{Math.abs(Math.round(delta * 100))}%</span> على {n === 7 ? 'السيمانة' : 'المدة'} اللي قبل
            </span>
          )}
        </Tile>
        <Tile label="السلسلة" value={S.streak}>{daysW(S.streak)} مزيانين متابعين · أحسن: {S.best}</Tile>
        <Tile label="الجيم" value={S.gym[1] ? `${S.gym[0]}/${S.gym[1]}` : '–'}>حصص ف هاد المدة</Tile>
      </div>

      <Card title="شحال درتي كل نهار" sub={`${counted} · الخط الغامق: نهار مزيان (${pct(GOOD)} ولا كثر) · وصلتيه ${S.good} ${timesW(S.good)}`}>
        <Columns label={`شحال درتي كل نهار، ${counted}. المعدل ${pct(S.avg)}.`} max={1}
          ticks={[{ v: 0, label: '0%' }, { v: 0.5, label: '50%' }, { v: 1, label: '100%' }]} target={{ v: GOOD, label: pct(GOOD) }}
          items={S.days.map((s, i) => ({ key: s.date, v: s.pct, x: i === S.days.length - 1 && s === today ? 'اليوم' : short(s.d), tip: [`${s.done}/${s.total} · ${pct(s.pct)}`, dayName(s.d)] }))} />
      </Card>

      <Card title="الكلمات اللي ضبطتي 100%" sub={<>{wordsCounted} · المعدل <N>{(W.avg || 0).toFixed(1)}</N> ف النهار · الخط الغامق: الهدف <N>{WORDS}</N> · وصلتيه {W.goal} {timesW(W.goal)}</>}>
        <div className="grid grid-cols-2 gap-2">
          <Tile label="ف هاد المدة" value={W.sum.toLocaleString('en-US')}>كلمة</Tile>
          <Tile label={`المجموع من ${wordsSince}`} value={W.all.toLocaleString('en-US')}>كلمة</Tile>
        </div>
        <Columns label={`الكلمات كل نهار، ${wordsCounted}. المجموع ${W.sum}.`} max={wordsMax}
          ticks={wordTicks.map(v => ({ v, label: `${v}` }))} target={{ v: WORDS, label: `${WORDS}` }}
          items={W.days.map((s, i) => ({ key: s.date, v: s.words, x: i === W.days.length - 1 && s === today ? 'اليوم' : short(s.d), tip: [`${s.words} كلمة`, dayName(s.d)] }))} />
      </Card>

      <Card title="كل حاجة بوحدها" sub="شحال من مرة درتيها ف هاد المدة، من الأحسن للأضعف">
        <Meters rows={S.habits.map(h => ({ key: h.t, name: h.name, done: h.done, total: h.total }))} />
      </Card>

      {MEALS_SHOWN && <Card title="البروتين اللي كليتي" sub={<>المعدل <N>{r0(S.protein)} g</N> ف النهار · الخط الغامق: الهدف <N>{TARGET.protein} g</N> · <N>{r0(S.kcal).toLocaleString('en-US')} kcal</N> (غير الماكلة اللي علمتي ✓)</>}>
        <Columns label={`البروتين كل نهار، ${counted}. المعدل ${r0(S.protein)} غرام.`} max={proteinMax}
          ticks={[0, 50, 100, 150, 200, 250].filter(v => v <= proteinMax).map(v => ({ v, label: `${v}` }))} target={{ v: TARGET.protein, label: `${TARGET.protein}` }}
          items={S.days.map((s, i) => ({ key: s.date, v: s.protein, x: i === S.days.length - 1 && s === today ? 'اليوم' : short(s.d), tip: [`${s.protein} g · ${s.kcal.toLocaleString('en-US')} kcal`, dayName(s.d)] }))} />
      </Card>}

      <Card title="الجيم: الكيلو" sub="أثقل مجموعة ف كل حصة. الخط من اليمين (اللولة) لليسر (الأخيرة).">
        {lifts.length === 0 ? (
          <p className="text-[13.5px] text-muted">ملي تسجل الكيلو والتكرارات ف الجيم (ف الرئيسية، كليكي على الجيم)، غادي يبان هنا واش كتزيد.</p>
        ) : lifts.map(w => (
          <div key={w.gk} className="flex flex-col">
            <h3 className="text-[13px] font-semibold text-muted pb-1">{w.name} · {w.sessions} {w.sessions === 1 ? 'حصة' : 'حصص'}</h3>
            <ul>
              {w.exercises.map(e => {
                const first = e.points[0], last = e.points[e.points.length - 1], up = last.w - first.w
                return (
                  <li key={e.name} className="flex items-center gap-3 py-2 border-t border-line">
                    <span className="flex-1 min-w-0">
                      <b className="block text-[13.5px] font-semibold ltr text-right truncate">{e.name}</b>
                      <span className="block text-[12px] text-muted truncate ltr text-right">{e.de}</span>
                    </span>
                    <Spark values={e.points.map(p => p.w)} />
                    <span className="w-[84px] text-left flex-none">
                      <b className="block text-[14px] whitespace-nowrap" dir="ltr">{last.w} kg</b>
                      <span className="block text-[12px] text-muted whitespace-nowrap">
                        <N>×{last.r}</N>{e.points.length > 1 && <> · <N>{up > 0 ? '+' : ''}{up} kg</N></>}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </Card>

      <details className="border border-line rounded-2xl">
        <summary className="cursor-pointer px-3.5 py-3 font-display font-semibold text-[15px] flex items-center justify-between">كل الأرقام ديال هاد المدة <Icon name="next" className="w-4 h-4 text-muted" /></summary>
        <div className="overflow-x-auto px-2 pb-2">
          <table className="w-full text-[13px]">
            <thead className="text-muted text-right"><tr><th className="font-semibold p-1.5">النهار</th><th className="font-semibold p-1.5">درتي</th><th className="font-semibold p-1.5">%</th><th className="font-semibold p-1.5">كلمات</th>{MEALS_SHOWN && <><th className="font-semibold p-1.5">بروتين</th><th className="font-semibold p-1.5">kcal</th></>}</tr></thead>
            <tbody>
              {[...S.days].reverse().map(s => (
                <tr key={s.date} className="border-t border-line">
                  <td className="p-1.5 whitespace-nowrap">{dayName(s.d)}</td>
                  <td className="p-1.5 num text-right">{s.done}/{s.total}</td>
                  <td className="p-1.5 num text-right">{pct(s.pct)}</td>
                  <td className="p-1.5 num text-right">{s.words}</td>
                  {MEALS_SHOWN && <>
                    <td className="p-1.5 num text-right">{s.protein} g</td>
                    <td className="p-1.5 num text-right">{s.kcal.toLocaleString('en-US')}</td>
                  </>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
