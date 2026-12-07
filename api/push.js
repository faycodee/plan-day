// Vercel function: /api/push — notifications
//   GET                         → { key, devices, cron }  key to subscribe; cron = when the schedule last called /api/remind
//   POST { sub, origin }        → remember this device
//   POST { test: endpoint }     → send a test notification to that device now
//   DELETE { endpoint }         → forget a device
//   PUT { plan }                → the reminders for the next days (the app builds them from the schedule)
import { backend, redis, KEY } from './_store.js'
import { send, readBody, obj, origin } from './_http.js'
import { vapidKeys, sendAll } from './_push.js'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TYPES = new Set(['wake', 'meal', 'gym', 'study', 'cook', 'bus', 'sleep', 'task', 'tidy'])
const str = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '')
const num = x => (Number.isFinite(+x) && +x > 0 ? Math.round(+x) : 0)

function cleanPlan(p) {
  const blocks = (Array.isArray(p?.blocks) ? p.blocks : []).slice(0, 1500).flatMap(b => {
    if (!b || !DATE.test(b.d) || !TYPES.has(b.type) || !num(b.at)) return []
    return [{ d: b.d, id: str(b.id, 30), type: b.type, t: str(b.t, 80), s: str(b.s, 5), at: num(b.at), pre: num(b.pre) || null,
      every: Math.max(num(b.every), b.every ? 60e3 : 0), until: num(b.until), check: !!b.check }]
  })
  return { blocks, made: Date.now() }
}

export default async function handler(req, res) {
  if (!backend()) return send(res, 503, { error: 'no-database' })
  try {
    if (req.method === 'GET') {
      const [{ publicKey }, devices, cron] = await Promise.all([vapidKeys(), redis(['HLEN', KEY.subs]), redis(['GET', KEY.cron])])
      return send(res, 200, { key: publicKey, devices, cron: cron ? Date.now() - Number(cron) : null })
    }
    let body
    try { body = obj(await readBody(req, 1e6)) } catch { return send(res, 400, { error: 'bad-json' }) }

    if (req.method === 'POST' && body.sub) {
      const s = obj(body.sub), keys = obj(s.keys)
      if (!/^https:\/\//.test(s.endpoint || '') || !keys.p256dh || !keys.auth) return send(res, 400, { error: 'bad-subscription' })
      const saved = { endpoint: s.endpoint, keys: { p256dh: str(keys.p256dh, 200), auth: str(keys.auth, 100) }, origin: str(body.origin, 200), added: Date.now() }
      await redis(['HSET', KEY.subs, s.endpoint, JSON.stringify(saved)])
      return send(res, 200, { ok: true })
    }
    if (req.method === 'POST' && 'test' in body) {
      const sent = await sendAll([{ title: '🔔 التنبيهات خدامين', body: 'هكا غادي يوصلوك التنبيهات ديال النهار.', tag: 'test' }],
        { only: typeof body.test === 'string' ? body.test : undefined, site: origin(req) })
      return send(res, 200, { sent })
    }
    if (req.method === 'DELETE') {
      if (body.endpoint) await redis(['HDEL', KEY.subs, String(body.endpoint)])
      return send(res, 200, { ok: true })
    }
    if (req.method === 'PUT' && body.plan) {
      const plan = cleanPlan(body.plan)
      await redis(['SET', KEY.plan, JSON.stringify(plan)])
      return send(res, 200, { ok: true, reminders: plan.blocks.length })
    }
    return send(res, 400, { error: 'what' })
  } catch (e) {
    console.error(e)
    return send(res, 502, { error: 'database' })
  }
}
