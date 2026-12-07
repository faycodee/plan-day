import Icon from './Icon.jsx'
import { THEMES, SIZES } from '../lib/settings.js'
import { NOTIFY_TYPES } from '../lib/notify.js'
import { iso, DAYS, MONTHS, COOK_EVERY, wIdx } from '../lib/schedule.js'

const BEFORE = [[0, 'لا'], [15, '15 د'], [30, '30 د'], [60, 'ساعة'], [90, 'ساعة ونص'], [120, 'جوج سوايع']]
const EVERY = [[0, 'لا'], [5, '5 د'], [10, '10 د'], [15, '15 د'], [30, '30 د']]
const NAG_FOR = [[30, 'نص ساعة'], [60, 'ساعة'], [120, 'جوج سوايع'], [180, '3 سوايع']]

const STATE_TEXT = {
  checking: 'كنشوف…',
  unsupported: 'هاد المتصفح ما كيدعمش التنبيهات.',
  'ios-install': 'ف الآيفون: برك Share ← "Add to Home Screen"، ومن بعد حل الصفحة من الأيقونة ديالها وشعل التنبيهات من تما.',
  'no-db': 'خاص الداتابيز ف Vercel باش يخدمو التنبيهات (شوف README).',
  denied: 'التنبيهات مسدودين لهاد الصفحة. حلهم من Settings ديال التليفون.',
  off: 'التنبيهات طافيين ف هاد التليفون.',
  on: 'التنبيهات خدامين ف هاد التليفون.',
}

export function Choice({ label, options, value, onPick, disabled }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <span className="text-[13px] text-muted">{label}</span>}
      <div className="flex gap-1.5 flex-wrap">
        {options.map(([v, l]) => (
          <button type="button" key={v} disabled={disabled} onClick={() => onPick(v)} aria-pressed={value === v}
            className={`rounded-full border px-3 min-h-[34px] text-[13px] font-semibold disabled:opacity-40 ${value === v ? 'bg-accent border-accent text-surface' : 'border-line'}`}>{l}</button>
        ))}
      </div>
    </div>
  )
}

const Section = ({ icon, title, children }) => (
  <section className="flex flex-col gap-3 border border-line rounded-2xl p-3.5">
    <h4 className="flex items-center gap-2 font-display font-semibold"><span className="w-8 h-8 rounded-[9px] bg-accent-soft text-accent grid place-items-center"><Icon name={icon} className="w-[18px] h-[18px]" /></span>{title}</h4>
    {children}
  </section>
)

// the settings page (/settings): cooking day, theme, text size, reminders; children = how saving is going
// cook = { next: the next cooking day, today, set(YYYY-MM-DD) }
export default function Settings({ settings, change, push, cook, children }) {
  const n = settings.notify, setN = part => change({ notify: part })
  const ready = push.state === 'on' || push.state === 'off'

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        <h1 className="font-display font-bold text-[clamp(21px,5vw,27px)]">الإعدادات</h1>

        {cook && (
          <Section icon="fire" title="الطياب">
            <p className="text-[13.5px]">كل {COOK_EVERY} أيام: 8 بواطات ديال الروز. 4 بالدجاج (لليومين اللولين) و4 بالطون.</p>
            <label className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[13.5px] font-semibold">الطياب الجاي</span>
              <input type="date" value={iso(cook.next)} min={iso(cook.today)} onChange={e => e.target.value && e.target.value >= iso(cook.today) && cook.set(e.target.value)}
                className="h-10 border border-line rounded-[9px] bg-surface px-2.5 font-semibold ltr" />
            </label>
            <p className="text-[12.5px] text-muted">{DAYS[wIdx(cook.next)]} {cook.next.getDate()} {MONTHS[cook.next.getMonth()]}، ومن بعد كل {COOK_EVERY} أيام. تقدر تبدلو حتى من الطياب نيت ف الرئيسية.</p>
          </Section>
        )}

        <Section icon="palette" title="الثيم">
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map(t => (
              <button key={t.id} onClick={() => change({ theme: t.id })} aria-pressed={settings.theme === t.id}
                className={`flex items-center gap-2 rounded-xl border p-2 text-[13px] font-semibold text-right ${settings.theme === t.id ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`}>
                <span className="w-7 h-7 rounded-full border border-line flex-none overflow-hidden flex" aria-hidden="true">
                  <i className="w-1/2 h-full" style={{ background: t.swatch[0] }} /><i className="w-1/2 h-full" style={{ background: t.swatch[1] }} />
                </span>
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section icon="text" title="حجم الكتابة">
          <Choice label="" options={SIZES} value={settings.zoom} onPick={v => change({ zoom: v })} />
        </Section>

        <Section icon="bell" title="التنبيهات">
          <p className="text-[13.5px]">{STATE_TEXT[push.state]}</p>
          {push.state === 'on' && push.info?.cron == null && (
            <div className="text-[13px] bg-warn-soft rounded-[10px] px-3 py-2">دابا التنبيهات كيوصلو غير ملي تكون الصفحة محلولة. باش يوصلو ديما، دير Schedule ف Upstash QStash (شوف README).</div>
          )}
          {ready && (
            <div className="flex gap-2 flex-wrap">
              {push.state === 'off'
                ? <button disabled={push.busy} onClick={push.enable} className="flex-1 flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-accent text-surface font-semibold disabled:opacity-60"><Icon name="bell" />شعل التنبيهات</button>
                : <>
                    <button onClick={push.test} className="flex-1 flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-accent text-surface font-semibold"><Icon name="bell" />جرب تنبيه</button>
                    <button disabled={push.busy} onClick={push.disable} className="flex-1 min-h-[44px] rounded-xl bg-sunk border border-line font-semibold disabled:opacity-60">طفيهم</button>
                  </>}
            </div>
          )}
          {push.msg && <p className="text-muted text-[13px]">{push.msg}</p>}

          <Choice label="فكرني قبل ما نبدا" options={BEFORE} value={n.before} onPick={v => setN({ before: v })} />
          <Choice label="إلا ما علمتيهاش ✓، عاود فكرني كل" options={EVERY} value={n.every} onPick={v => setN({ every: v })} />
          <Choice label="ونبقى نفكرك حتى ل" options={NAG_FOR} value={n.nagFor} onPick={v => setN({ nagFor: v })} disabled={!n.every} />
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-muted">فكرني ب</span>
            <div className="flex gap-1.5 flex-wrap">
              {NOTIFY_TYPES.map(([id, l]) => (
                <button key={id} onClick={() => setN({ types: { [id]: !n.types[id] } })} aria-pressed={!!n.types[id]}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 min-h-[34px] text-[13px] font-semibold ${n.types[id] ? 'bg-accent-soft border-accent text-accent' : 'border-line text-muted'}`}>
                  {n.types[id] && <Icon name="check" className="w-3.5 h-3.5" />}{l}
                </button>
              ))}
            </div>
          </div>
          <p className="text-muted text-[12.5px]">ما كيوصلك والو بين النعاس والفيق. النعاس كيتفكر غير مرة، بلا تعاود.</p>
        </Section>

        {children}
      </div>
    </div>
  )
}
