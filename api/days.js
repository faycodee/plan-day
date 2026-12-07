// Vercel function: /api/days
//   GET → { days: { "2026-12-10": {...}, ... } }
//   PUT { days: { "2026-12-10": {...}, ... } } → { days: { the copies now in the database } }
//   three more entries: "tasks" { list: [your own tasks] } · "cook" { dates: [cooking days] }
//   · "gymnotes" { notes: { exerciseId: "your notes" } }
// For every day the copy with the newest "updated" wins.
import { backend, redis, parse, KEY } from './_store.js'
import { send, readBody, obj } from './_http.js'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const MAX_DAYS = 1000          // per request (a JSON backup can bring many days at once)
const MAX_DAY_BYTES = 32 * 1024

// days.tasks: your own tasks (see src/lib/schedule.js)
const TASK_ID = /^t-[a-z0-9]{3,16}$/
function cleanTasks(d) {
  const list = []
  for (const t of (Array.isArray(d.list) ? d.list : []).slice(0, 300)) {
    const title = typeof t?.title === 'string' ? t.title.trim().slice(0, 80) : ''
    const s = Math.round(+t?.s), len = Math.round(+t?.len)
    if (!title || !TASK_ID.test(t.id) || !(s >= 0 && s < 1440 && len >= 5 && len <= 720)) continue
    const x = { id: t.id, title, s, len }
    if (DATE.test(t.date || '')) x.date = t.date
    else {
      x.days = [...new Set((Array.isArray(t.days) ? t.days : []).map(Number))].filter(n => Number.isInteger(n) && n >= 0 && n <= 6).sort()
      if (!x.days.length) continue
      if (DATE.test(t.from || '')) x.from = t.from
      const skip = (Array.isArray(t.skip) ? t.skip : []).filter(v => DATE.test(v)).slice(-200)
      if (skip.length) x.skip = skip
    }
    list.push(x)
  }
  return { date: 'tasks', list, updated: Number(d.updated) || Date.now() }
}

// days.cook: the cooking days you set (it goes on every 4 days after the last one)
function cleanCook(d) {
  const dates = [...new Set((Array.isArray(d.dates) ? d.dates : []).filter(v => typeof v === 'string' && DATE.test(v)))].sort().slice(-400)
  return dates.length ? { date: 'cook', dates, updated: Number(d.updated) || Date.now() } : null
}

// days.gymnotes: your own notes for each exercise (src/data/gym.json ids)
function cleanNotes(d) {
  const notes = {}
  for (const [k, v] of Object.entries(obj(d.notes)).slice(0, 120))
    if (/^[a-z0-9-]{1,60}$/.test(k) && typeof v === 'string' && v.trim()) notes[k] = v.slice(0, 1500)
  return { date: 'gymnotes', notes, updated: Number(d.updated) || Date.now() }
}

function clean(date, d) {
  if (!d || typeof d !== 'object') return null
  if (date === 'tasks') { const doc = cleanTasks(d); return JSON.stringify(doc).length <= MAX_DAY_BYTES * 2 ? doc : null }
  if (date === 'cook') return cleanCook(d)
  if (date === 'gymnotes') { const doc = cleanNotes(d); return JSON.stringify(doc).length <= MAX_DAY_BYTES * 4 ? doc : null }
  if (!DATE.test(date)) return null
  const doc = { date, checks: obj(d.checks), gym: obj(d.gym), updated: Number(d.updated) || Date.now() }
  if (typeof d.gk === 'string' && d.gk.length < 40) doc.gk = d.gk
  // words you learned 100% that day (the study block)
  const words = Math.round(+d.words)
  if (d.words != null && words >= 0 && words <= 500) doc.words = words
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
