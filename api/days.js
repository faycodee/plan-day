// Vercel function: /api/days
//   GET → { days: { "2026-12-10": {...}, ... } }
//   PUT { days: { "2026-12-10": {...}, ... } } → { days: { the copies now in the database } }
// For every day the copy with the newest "updated" wins.
import { backend, redis, parse, KEY } from './_store.js'
import { send, readBody, obj } from './_http.js'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const MAX_DAYS = 1000          // per request (a JSON backup can bring many days at once)
const MAX_DAY_BYTES = 32 * 1024

function clean(date, d) {
  if (!DATE.test(date) || !d || typeof d !== 'object') return null
  const doc = { date, checks: obj(d.checks), gym: obj(d.gym), updated: Number(d.updated) || Date.now() }
  if (typeof d.gk === 'string' && d.gk.length < 40) doc.gk = d.gk
  // times you moved yourself: { blockId: start minute }
  const moves = {}
  for (const [k, v] of Object.entries(obj(d.moves)).slice(0, 40))
    if (/^[\w-]{1,30}$/.test(k) && Number.isFinite(+v) && +v >= 0 && +v <= 2880) moves[k] = Math.round(+v)
  if (Object.keys(moves).length) doc.moves = moves
  return JSON.stringify(doc).length <= MAX_DAY_BYTES ? doc : null
}

export async function loadAll() {
  const flat = (await redis(['HGETALL', KEY.days])) || [] // [field, value, field, value, ...]
  const out = {}
  for (let i = 0; i < flat.length; i += 2) { const d = parse(flat[i + 1]); if (d) out[flat[i]] = d }
  return out
}

export async function loadSome(dates) {
  if (!dates.length) return {}
  const vals = (await redis(['HMGET', KEY.days, ...dates])) || []
  return Object.fromEntries(dates.map((k, i) => [k, parse(vals[i])]))
}

// saves each day unless the stored copy is newer (changed later on another device)
async function saveNewer(docs) {
  const stored = await loadSome(Object.keys(docs)), out = {}, write = []
  for (const [k, doc] of Object.entries(docs)) {
    const old = stored[k]
    out[k] = old && (old.updated || 0) > doc.updated ? old : doc
    if (out[k] === doc) write.push(k, JSON.stringify(doc))
  }
  if (write.length) await redis(['HSET', KEY.days, ...write])
  return out
}

export default async function handler(req, res) {
  if (!backend()) return send(res, 503, { error: 'no-database', fix: 'Vercel → Storage → Upstash for Redis → Connect, then Redeploy' })
  try {
    if (req.method === 'GET') return send(res, 200, { days: await loadAll() })
    if (req.method === 'PUT' || req.method === 'POST') {
      let body
      try { body = await readBody(req) } catch { return send(res, 400, { error: 'bad-json' }) }
      const entries = Object.entries(obj(body?.days))
      if (entries.length > MAX_DAYS) return send(res, 413, { error: 'too-many-days' })
      const docs = {}
      for (const [k, d] of entries) { const c = clean(k, d); if (c) docs[k] = c }
      return send(res, 200, { days: Object.keys(docs).length ? await saveNewer(docs) : {} })
    }
    res.setHeader('Allow', 'GET, PUT')
    return send(res, 405, { error: 'method' })
  } catch (e) {
    console.error(e)
    return send(res, 502, { error: 'database' })
  }
}
