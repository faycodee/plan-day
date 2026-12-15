// Numbers for the progress page, made from what you saved (✓, gym sets) and the plan of each day.
import gym from '../data/gym.json'
import meals from '../data/meals.json'
import { planFor, iso, addDays, mealItems, sum, DAYS, MONTHS, wIdx, WORDS_GOAL, START_DAY, SHOWN } from './schedule.js'

export const TARGET = meals.targets // { kcal, protein } a day
export const GOOD = 0.8             // a "good day": 80% of the day done
export const WORDS = WORDS_GOAL      // new words a day
export { START_DAY }
export const HABITS = [['wake', 'الفيق'], ['meal', 'الماكلة'], ['gym', 'الجيم'], ['study', 'الحفظ'], ['cook', 'الطياب'], ['tidy', 'الترتيب'], ['sleep', 'النعاس'], ['task', 'حوايجي']]
  .filter(([t]) => SHOWN.has(t))
export const MEALS_SHOWN = SHOWN.has('meal') // protein / kcal only mean something when meals are in the day

const DATE = /^\d{4}-\d{2}-\d{2}$/
const noon = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x }
export const dayName = d => `${DAYS[wIdx(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`

// the first day you used the app (a ✓, a gym set or words), from START_DAY on; days before it are not counted
export function firstDay(days) {
  let first = null
  for (const [k, d] of Object.entries(days)) {
    if (!DATE.test(k)) continue
    if ((Object.keys(d?.checks || {}).length || Object.keys(d?.gym || {}).length || d?.words > 0) && k >= START_DAY && (!first || k < first)) first = k
  }
  return first
}

// one day: how much of the plan is ✓, per kind of thing, what you ate (the meals you ✓) and the words you learned
export function dayStat(d, days) {
  const P = planFor(d, days), ch = days[iso(d)]?.checks || {}
  const types = {}
  let done = 0, total = 0, kcal = 0, protein = 0
  for (const b of P.blocks) {
    if (!b.check) continue
    const t = (types[b.type] = types[b.type] || [0, 0])
    t[1]++; total++
    if (!ch[b.id]) continue
    t[0]++; done++
    if (b.type === 'meal') { const [k, p] = sum(mealItems(d, b, P)); kcal += k; protein += p }
  }
  const words = iso(d) >= START_DAY ? days[iso(d)]?.words || 0 : 0
  return { date: iso(d), d, done, total, pct: total ? done / total : 0, types, kcal: Math.round(kcal), protein: Math.round(protein), words }
}

// every day from the first one (at most `max` days back) to today
export function history(days, today = new Date(), max = 400) {
  const first = firstDay(days), end = noon(today)
  if (!first) return []
  let d = noon(new Date(`${first}T12:00:00`))
  const limit = addDays(end, -(max - 1)); if (d < limit) d = limit
  const out = []
  for (; iso(d) <= iso(end); d = addDays(d, 1)) out.push(dayStat(d, days))
  return out
}

const avg = xs => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : null)

// the numbers at the top: for the last `n` days, and the n days before them
export function summary(all, n) {
  const cur = all.slice(-n), prev = all.slice(-2 * n, -n)
  const sumType = (list, type) => list.reduce((a, s) => [a[0] + (s.types[type]?.[0] || 0), a[1] + (s.types[type]?.[1] || 0)], [0, 0])
  // streak of good days up to today (today does not break it while it is not over)
  let streak = 0
  for (let i = all.length - 1; i >= 0; i--) {
    if (all[i].pct >= GOOD) streak++
    else if (i !== all.length - 1) break
  }
  let best = 0, run = 0
  for (const s of all) { run = s.pct >= GOOD ? run + 1 : 0; best = Math.max(best, run) }
  return {
    days: cur,
    avg: avg(cur.map(s => s.pct)), prevAvg: prev.length ? avg(prev.map(s => s.pct)) : null,
    good: cur.filter(s => s.pct >= GOOD).length,
    streak, best,
    gym: sumType(cur, 'gym'),
    habits: HABITS.map(([t, name]) => { const [done, total] = sumType(cur, t); return { t, name, done, total } }).filter(h => h.total)
      .sort((a, b) => b.done / b.total - a.done / a.total),
    protein: avg(cur.map(s => s.protein)), kcal: avg(cur.map(s => s.kcal)),
    words: wordStats(cur, all),
  }
}

// words (all days here are from START_DAY on)
function wordStats(cur, all) {
  const days = cur.filter(s => s.date >= START_DAY), total = list => list.reduce((a, s) => a + s.words, 0)
  return { days, sum: total(days), all: total(all.filter(s => s.date >= START_DAY)), avg: avg(days.map(s => s.words)), goal: days.filter(s => s.words >= WORDS).length }
}

// gym: for each exercise, the heaviest set of each session (and its reps), oldest first (from the date `from` on)
export function gymProgress(days, from = START_DAY) {
  if (from < START_DAY) from = START_DAY
  const out = []
  for (const [gk, day] of Object.entries(gym.days)) {
    const sessions = Object.entries(days).filter(([k, d]) => DATE.test(k) && k >= from && d?.gk === gk && d.gym && Object.keys(d.gym).length).sort(([a], [b]) => (a < b ? -1 : 1))
    const exercises = day.exercises.map((e, i) => {
      const points = []
      for (const [date, d] of sessions) {
        const sets = (d.gym[i] || []).filter(s => s && s.w > 0 && s.r > 0)
        if (!sets.length) continue
        const top = sets.reduce((a, s) => (s.w > a.w || (s.w === a.w && s.r > a.r) ? s : a))
        points.push({ date, w: top.w, r: top.r })
      }
      return { name: e.name.en, de: e.name.de, points }
    }).filter(e => e.points.length)
    if (exercises.length) out.push({ gk, name: day.name, sessions: sessions.length, exercises })
  }
  return out
}
