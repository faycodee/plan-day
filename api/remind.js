// Vercel function: /api/remind — sends the reminders that are due now.
// Something must call it every few minutes:
//   - a schedule in Upstash QStash (free), cron-job.org, or Vercel Cron on the Pro plan → works with the app closed
//   - the open app also calls it every minute
// Safe to call any time, as often as you like: each reminder is sent once.
import { backend, redis, parse, KEY } from './_store.js'
import { send, origin } from './_http.js'
import { sendAll } from './_push.js'
import { loadSome } from './days.js'

const MIN = 60e3
const LOOK_BACK = 15 * MIN // after a pause, reminders older than this are dropped instead of all arriving at once
const EMOJI = { wake: '☀️', meal: '🍽️', gym: '🏋️', study: '📖', cook: '🍳', bus: '🚌', sleep: '🌙', task: '📌', tidy: '🧹' }

function inWords(ms) {
  const m = Math.round(ms / MIN)
  const named = { 15: 'ربع ساعة', 30: 'نص ساعة', 45: 'ساعة إلا ربع', 60: 'ساعة', 90: 'ساعة ونص', 120: 'جوج سوايع' }
  if (named[m]) return named[m]
  return m < 60 ? `${m} دقيقة` : `${Math.floor(m / 60)} سوايع و ${m % 60} دقيقة`
}

function message(b, kind, t) {
  const title = `${kind === 'nag' ? '⏰' : EMOJI[b.type] || '🔔'} ${b.t}`
  let body
  if (kind === 'pre') {
    const left = inWords(b.at - t)
    body = b.type === 'sleep' ? `النعاس مورا ${left} (${b.s}). سد الشاشة وحضر الحوايج ديال غدا.`
      : b.type === 'bus' ? `الطوبيس مورا ${left} (${b.s}). وجد راسك.`
      : `مورا ${left} · ${b.s}`
  } else if (kind === 'now') {
    body = b.type === 'wake' ? `وقت الفيق (${b.s}). علم ✓ ملي تنوض.`
      : b.type === 'sleep' ? `وقت النعاس (${b.s}). تصبح على خير.`
      : b.type === 'bus' ? `الطوبيس دابا (${b.s}).`
      : `دابا (${b.s}). علم ✓ ملي تساليها.`
  } else body = `باقي ما علمتيهاش ✓ · كانت ف ${b.s}`
  return { title, body, tag: `${b.d}:${b.id}`, d: b.d, b: b.id }
}

// for each thing, the latest reminder that fell in (from, to]
export function due(plan, from, to) {
  const out = []
  for (const b of plan?.blocks || []) {
    let hit = null
    const at = (t, kind) => { if (t > from && t <= to && (!hit || t >= hit.t)) hit = { t, kind } }
    if (b.pre) at(b.pre, 'pre')
    at(b.at, 'now')
    if (b.every > 0) for (let t = b.at + b.every, n = 0; t <= b.until && n < 200; t += b.every, n++) at(t, 'nag')
    if (hit) out.push({ b, ...hit })
  }
  return out
}

export default async function handler(req, res) {
  if (!backend()) return send(res, 503, { error: 'no-database' })
  try {
    const now = Date.now()
    const fromApp = !!req.headers?.['x-from-app']
    // GETSET: two runs at the same moment get different time windows, so nothing is sent twice
    const [last] = await Promise.all([redis(['GETSET', KEY.last, now]), fromApp ? null : redis(['SET', KEY.cron, now])])
    const from = Math.max(Number(last) || 0, now - LOOK_BACK)
    let list = due(parse(await redis(['GET', KEY.plan])), from, now)
    if (!list.length) return send(res, 200, { sent: 0 })

    // skip what is already ✓ in the database
    const days = await loadSome([...new Set(list.map(x => x.b.d))])
    list = list.filter(x => !(x.b.check && days[x.b.d]?.checks?.[x.b.id]))
    const sent = await sendAll(list.sort((a, b) => a.t - b.t).map(x => message(x.b, x.kind, x.t)), { site: origin(req) })
    return send(res, 200, { sent, due: list.length })
  } catch (e) {
    console.error(e)
    return send(res, 502, { error: 'database' })
  }
}
