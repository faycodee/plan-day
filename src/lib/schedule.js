// All the "when do I do what" logic. Plan data lives in src/data/*.json.
import meals from '../data/meals.json'
import shifts from '../data/shifts.json'
import cal from '../data/calendar.json'

export const { days: DAYS, short: SHORT, months: MONTHS, gymDays: GYMS } = cal
export const MEALS = meals
export const SHIFT_LABELS = shifts.labels
export const SHIFT_EXTRA = shifts.extras
export const GYM_KEY = { 1: 'UA', 3: 'LA', 5: 'UB', 6: 'LB' } // Monday = 0

export const pad = n => String(n).padStart(2, '0')
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const wIdx = d => (d.getDay() + 6) % 7
export const dayNum = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const hm = min => { min = ((min % 1440) + 1440) % 1440; return `${pad(Math.floor(min / 60))}:${pad(min % 60)}` }
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const fmt = n => Math.round(n).toLocaleString('en-US')
// 6.25 → "6 سوايع و ربع"
export const hoursText = h => {
  const m = Math.round(h * 60), H = Math.floor(m / 60), r = m % 60
  return `${H} سوايع${r === 0 ? '' : r === 15 ? ' و ربع' : r === 30 ? ' ونص' : ` و ${r} دقيقة`}`
}
export const sum = items => items.reduce((a, x) => [a[0] + x.kcal, a[1] + x.protein], [0, 0])

const [sy, sm, sd] = meals.startDate.split('-').map(Number)
const START = dayNum(new Date(sy, sm - 1, sd))
const before = d => dayNum(d) < START
export const bfLetter = d => before(d) ? 'X' : ((dayNum(d) - START) % 2 === 0 ? 'X' : 'Y')
export const prepLetter = d => wIdx(d) <= 3 ? 'X' : 'Y'
export const boxNo = d => { const w = wIdx(d); return w <= 3 ? [w * 2 + 1, w * 2 + 2, 8] : [(w - 4) * 2 + 1, (w - 4) * 2 + 2, 6] }
export const cookOf = d => meals.cook[wIdx(d)] || null

export function shiftOf(d) {
  const k = iso(d)
  for (const r of shifts.ranges) {
    if (k >= r.from && k <= r.to) return (r.code === 'SCH' && wIdx(d) >= 5) ? '/' : r.code
  }
  return null
}
export const shiftLabel = c => SHIFT_LABELS[c] || SHIFT_LABELS['/']

export function wakeOf(d) {
  const c = shiftOf(d) || '/'
  if (c === 'F1') return '04:15'
  if (c === 'S') return GYMS[wIdx(d)] ? '06:15' : '07:00'
  if (c === 'SCH' || c === 'VTF') return '06:15'
  return '07:30'
}
// bedtime = 7 h before tomorrow's wake-up, never before you are home from a late shift
export function sleepOf(d) {
  const c = shiftOf(d) || '/', nw = wakeOf(addDays(d, 1))
  let s = nw === '04:15' ? '21:15' : nw === '06:15' ? '23:15' : nw === '06:30' ? '23:30' : nw === '07:00' ? '00:00' : '23:30'
  if (c === 'S' && toMin(s) < toMin('23:00') && toMin(s) > 300) s = '23:00'
  return s
}

export function blocksFor(d) {
  const c = shiftOf(d) || '/', cn = shiftOf(addDays(d, 1)) || '/'
  const w = wIdx(d), gk = GYM_KEY[w], cook = cookOf(d)
  const wake = wakeOf(d), sleep = sleepOf(d), nextWake = wakeOf(addDays(d, 1))
  const sleepM = toMin(sleep) < 300 ? toMin(sleep) + 1440 : toMin(sleep)
  const hrs = ((toMin(nextWake) + 1440 - toMin(sleep)) % 1440) / 60
  const slept = ((toMin(wake) + 1440 - toMin(sleepOf(addDays(d, -1)))) % 1440) / 60
  const L = []
  const add = o => L.push({ check: true, lane: 'act', ...o })
  const meal = (id, s, e, title, kind, extra = {}) => add({ id, type: 'meal', s, e, title, kind, ...extra })
  const ctx = (id, s, e, title, type = 'work') => add({ id, type, lane: 'ctx', s, e, title, check: false })
  const gym = (s, e) => gk && add({ id: 'gym', type: 'gym', s, e, title: `الجيم · ${GYMS[w]}`, sub: `حتى ${e}`, gk })
  const cookB = (s, e) => cook && add({ id: 'cook', type: 'cook', s, e, title: `الطياب ${cook.letter}`, sub: cook.for })
  const study = (s, e) => add({ id: 'study', type: 'study', s, e, title: 'الحفظ' })

  add({ id: 'wake', type: 'wake', s: wake, e: hm(toMin(wake) + 10), title: 'فيق', sub: `نعستي ${hoursText(slept)}` })
  if (c === 'F1') {
    meal('ftour', '04:30', '04:50', 'الفطور', 'ftour', { split: true })
    ctx('bus1', '05:00', '06:00', 'الطوبيس', 'bus'); ctx('work', '06:00', '13:30', 'Frühschicht')
    meal('pause', '09:30', '09:45', 'البوز', 'pause')
    ctx('bus2', '13:30', '14:30', 'الطوبيس', 'bus')
    meal('ghda', '14:30', '14:50', 'الغدا', 'box1')
    if (cook) { cookB('14:50', '16:00'); study('16:00', '17:30') } else study('15:30', '17:30')
    meal('snack', '17:30', '17:45', 'السناك', 'snack'); gym('18:00', '19:15')
    meal('dinner', '19:30', '19:50', 'العشا', 'box2')
  } else if (c === 'S') {
    if (gk) { meal('snack', '06:30', '06:45', 'السناك', 'snack'); gym('07:00', '08:15'); meal('ftour', '08:15', '08:30', 'الفطور', 'ftour') }
    else meal('ftour', '07:15', '07:35', 'الفطور', 'ftour')
    study('08:30', '10:30')
    if (cook) { cookB('10:30', '11:45'); meal('ghda', '11:45', '12:00', 'الغدا', 'box1') } else meal('ghda', '11:15', '11:35', 'الغدا', 'box1')
    ctx('bus1', '12:00', '13:00', 'الطوبيس', 'bus'); ctx('work', '13:00', '20:30', 'Spätschicht')
    meal('dinner', '17:00', '17:20', 'العشا', 'box2', { atWork: true })
    ctx('bus2', '20:30', '21:30', 'الطوبيس', 'bus')
    if (!gk) meal('snack', '21:45', '22:00', 'السناك', 'snack')
  } else if (c === 'SCH') {
    meal('ftour', '06:30', '06:50', 'الفطور', 'ftour')
    ctx('bus1', '07:00', '08:00', 'الطوبيس', 'bus'); ctx('work', '08:00', '16:18', 'المدرسة')
    meal('ghda', '12:00', '12:20', 'الغدا', 'box1', { atSchool: true })
    ctx('bus2', '16:18', '17:18', 'الطوبيس', 'bus')
    meal('snack', '17:30', '17:45', 'السناك', 'snack'); gym('18:00', '19:15'); meal('dinner', '19:30', '19:50', 'العشا', 'box2')
    cookB('19:55', '21:10')
  } else if (c === 'VTF') {
    meal('ftour', '06:30', '06:50', 'الفطور', 'ftour')
    ctx('bus1', '07:00', '08:00', 'الطوبيس', 'bus'); ctx('work', '08:00', '12:00', 'VTF'); ctx('bus2', '12:00', '13:00', 'الطوبيس', 'bus')
    meal('ghda', '13:15', '13:35', 'الغدا', 'box1'); cookB('15:00', '16:30')
    meal('snack', '17:30', '17:45', 'السناك', 'snack'); gym('18:00', '19:15'); meal('dinner', '19:30', '19:50', 'العشا', 'box2')
  } else {
    meal('ftour', '08:00', '08:20', 'الفطور', 'ftour'); meal('ghda', '13:00', '13:20', 'الغدا', 'box1'); cookB('15:00', '16:30')
    meal('snack', '17:30', '17:45', 'السناك', 'snack'); gym('18:00', '19:15'); meal('dinner', '19:30', '19:50', 'العشا', 'box2')
  }
  add({ id: 'sleep', type: 'sleep', s: sleep, e: hm(sleepM + 20), title: 'نعاس', sub: `${hoursText(hrs)} · فيق ${nextWake}`, wakeNext: nextWake })
  L.forEach(x => {
    x.sM = toMin(x.s); x.eM = toMin(x.e)
    if (x.id === 'sleep') { x.sM = sleepM; x.eM = sleepM + 20 }
    if (x.eM < x.sM) x.eM += 1440
  })
  // every day: tidy up your mind and your room, the last 20 minutes before sleep
  // (after whatever ends late that evening, but at least 10 minutes)
  const busy = Math.max(0, ...L.filter(x => x.lane === 'act' && x.sM < sleepM).map(x => x.eM))
  const tidyM = Math.min(Math.max(sleepM - 20, busy), sleepM - 10)
  add({ id: 'tidy', type: 'tidy', title: 'ترتيب الراس والبيت', sub: 'قبل النعاس', sM: tidyM, eM: sleepM, s: hm(tidyM), e: hm(sleepM) })
  L.sort((a, b) => a.sM - b.sM)
  return {
    c, cn, blocks: L, b: bfLetter(d), m: prepLetter(d), bx: boxNo(d), gk, cook, sleep, wake, hrs,
    warn: (c === 'S' && cn === 'F1') ? 'غدا F1 واليوم S: ما غاديش تكمل 7 سوايع ديال النعاس.' : '',
  }
}

// ---- your own changes for one day: day.moves = { blockId: start minute } ----
// Only the "act" lane moves (meals, gym, study, cook, wake, sleep); work and bus follow the shift.
export function withMoves(P, moves) {
  if (!moves || !Object.keys(moves).length) return P
  const blocks = P.blocks.map(b => {
    const s = moves[b.id]
    if (b.lane !== 'act' || !Number.isFinite(s) || s === b.sM) return b
    const len = b.eM - b.sM, x = { ...b, sM: s, eM: s + len, s: hm(s), e: hm(s + len), from: b.from || b.s }
    if (b.type === 'gym') x.sub = `حتى ${x.e}`
    if (b.id === 'sleep' && b.wakeNext) x.sub = `${hoursText(((toMin(b.wakeNext) + 1440 - (s % 1440)) % 1440) / 60)} · فيق ${b.wakeNext}`
    return x
  }).sort((a, b) => a.sM - b.sM)
  return { ...P, blocks }
}

// Put block `id` at minute T (5-minute steps). Dropped inside another block, it goes just before or after
// that block (whichever half it fell in); the blocks it then covers move down after it, in order.
// Returns { blockId: new start } for every block that moves.
export function placeBlock(blocks, id, T) {
  const act = blocks.filter(b => b.lane === 'act'), me = act.find(b => b.id === id)
  if (!me) return {}
  const others = act.filter(b => b !== me).sort((a, b) => a.sM - b.sM), len = me.eM - me.sM
  let s = Math.min(Math.max(0, Math.round(T / 5) * 5), 2880 - len)
  const hit = others.find(b => s > b.sM && s < b.eM)
  if (hit) s = s - hit.sM < (hit.eM - hit.sM) / 2 ? hit.sM : hit.eM
  const out = { [id]: s }
  let end = s + len
  for (const b of others) {
    if (b.sM < s) continue
    if (b.sM >= end) break
    out[b.id] = end; end += b.eM - b.sM
  }
  return out
}

const isPause = it => it.icon === 'banana' || it.icon === 'nut'
export function mealItems(d, blk) {
  const b = bfLetter(d), m = prepLetter(d), F1 = shiftOf(d) === 'F1'
  if (blk.kind === 'ftour') return F1 ? MEALS.breakfast[b].items.filter(i => !isPause(i)) : MEALS.breakfast[b].items
  if (blk.kind === 'pause') return MEALS.breakfast[b].items.filter(isPause)
  if (blk.kind === 'snack') return MEALS.snack[b].items
  return MEALS.prep[m].items
}
export function dayTotals(d, P) {
  let K = 0, PR = 0
  P.blocks.filter(x => x.type === 'meal').forEach(x => { const [k, p] = sum(mealItems(d, x)); K += k; PR += p })
  return [K, PR]
}
export const checkables = P => P.blocks.filter(x => x.check).map(x => x.id)

// ---- your own tasks (the + button) ----
// days.tasks = { list: [task] }, one list for all days. A task:
//   { id: 't-x1y2z3', title, s: start minute, len: minutes, date: 'YYYY-MM-DD' }          only that day
//   { id, title, s, len, days: [0..6] (Monday = 0), from: 'YYYY-MM-DD', skip: [dates] }   every week on those days
export const TASKS = 'tasks'
export const tasksOn = (list, d) => {
  const date = iso(d), w = wIdx(d)
  return (list || []).filter(t => (t.date ? t.date === date : t.days?.includes(w) && !(t.from > date) && !t.skip?.includes(date)))
}
export function withTasks(P, list, d) {
  const mine = tasksOn(list, d)
  if (!mine.length) return P
  const add = mine.map(t => ({ id: t.id, type: 'task', lane: 'act', check: true, title: t.title, sM: t.s, eM: t.s + t.len, s: hm(t.s), e: hm(t.s + t.len), task: t }))
  return { ...P, blocks: [...P.blocks, ...add].sort((a, b) => a.sM - b.sM) }
}
// the day as you see it: the plan, your tasks, and the times you moved
export const planFor = (d, days) => withMoves(withTasks(blocksFor(d), days[TASKS]?.list, d), days[iso(d)]?.moves)
