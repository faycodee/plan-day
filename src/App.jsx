import Icon from './components/Icon.jsx'
import Settings from './components/Settings.jsx'
import Home from './pages/Home.jsx'
import Dashboard from './pages/Dashboard.jsx'
import { useDays } from './lib/store.js'
import { useSettings } from './lib/settings.js'
import { usePush } from './lib/notify.js'
import { useRoute, PAGES } from './lib/route.js'
import { useClock, dayNow } from './lib/clock.js'
import { COOK, SHOWN, iso, nextCookDay, moveCook } from './lib/schedule.js'

const SAVE_TEXT = {
  local: ['متسجل ف هاد التليفون (ما كايناش داتابيز)', 'bg-bus'],
  pending: ['غادي يتسجل ف الداتابيز…', 'bg-warn'],
  saving: ['كيتسجل ف الداتابيز…', 'bg-warn'],
  saved: ['متسجل ف الداتابيز', 'bg-accent'],
  offline: ['الداتابيز ما جاوبتش، متسجل ف التليفون وغادي نعاود', 'bg-bad'],
}

// The app: three pages and the bar at the bottom to go between them.
// Saving, settings and reminders live here, so they keep working on every page.
export default function App() {
  const [path, go] = useRoute()
  const { days, status, updateDay } = useDays()
  const [settings, change] = useSettings()
  const push = usePush(settings.notify, days)
  const [saveText, saveDot] = SAVE_TEXT[status]
  // the next cooking day, and changing it from the settings page (only while cooking is in the day)
  const today = new Date(`${useClock(dayNow)}T12:00:00`)
  const next = SHOWN.has('cook') && nextCookDay(today, days[COOK])
  const cook = next && { next, today, set: to => updateDay(COOK, () => moveCook(days[COOK], iso(next), to)) }

  return (
    <>
      {/* the day stays mounted (hidden) so it keeps the day you picked */}
      <Home days={days} updateDay={updateDay} go={go} hidden={path !== '/'} />
      {path !== '/' && (
        <main className="max-w-[720px] mx-auto gutter pt-4 pb-28">
          {path === '/dashboard' && <Dashboard days={days} go={go} />}
          {path === '/settings' && (
            <Settings settings={settings} change={change} push={push} cook={cook}>
              <p className="flex items-center gap-2 text-[13px] text-muted px-1"><i className={`w-2 h-2 rounded-full flex-none ${saveDot}`} />{saveText}</p>
            </Settings>
          )}
        </main>
      )}

      <nav aria-label="الصفحات" className="fixed inset-x-0 bottom-0 z-40 bg-surface/95 backdrop-blur border-t border-line pb-[env(safe-area-inset-bottom,0px)]">
        <div className="max-w-[720px] mx-auto grid grid-cols-3">
          {PAGES.map(([p, label, icon]) => {
            const on = path === p
            return (
              <a key={p} href={p} onClick={e => { e.preventDefault(); go(p) }} aria-current={on ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 h-[60px] text-[12px] font-semibold ${on ? 'text-accent' : 'text-muted'}`}>
                <span className={`relative grid place-items-center w-14 h-7 rounded-full ${on ? 'bg-accent-soft' : ''}`}>
                  <Icon name={icon} className="w-[21px] h-[21px]" />
                  {p === '/settings' && push.state === 'on' && <i className="absolute top-0.5 left-3 w-1.5 h-1.5 rounded-full bg-accent" />}
                </span>
                {label}
              </a>
            )
          })}
        </div>
      </nav>
    </>
  )
}
