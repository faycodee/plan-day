// The database. Every route talks to it with redis(['COMMAND', ...args]).
// (Files starting with "_" in api/ are not routes on Vercel.)
// - On Vercel: Upstash Redis (Vercel → Storage → "Upstash for Redis" → Connect), through its REST API.
//   Vercel adds KV_REST_API_URL / KV_REST_API_TOKEN to the project by itself.
// - On your PC (npm run dev) without those keys: the same few commands run on the file .data/redis.json.
import fs from 'node:fs/promises'
import path from 'node:path'

export const KEY = {
  days: 'faysal-day-plan:days',        // hash: "2026-12-10" → that day as JSON
  subs: 'faysal-day-plan:push-subs',   // hash: push endpoint → subscription JSON
  plan: 'faysal-day-plan:remind-plan', // JSON: the reminders for the next days
  last: 'faysal-day-plan:remind-last', // time of the last /api/remind run
  cron: 'faysal-day-plan:remind-cron', // time of the last run by the schedule (not by the open app)
  vapid: 'faysal-day-plan:vapid',      // JSON: push keys, made on first use
}

function upstash() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url: url.replace(/\/$/, ''), token } : null
}

// 'redis' | 'file' | null (on Vercel with no database connected)
export function backend() {
  if (upstash()) return 'redis'
  return process.env.VERCEL ? null : 'file'
}

export const parse = s => { try { return s ? JSON.parse(s) : null } catch { return null } }

export async function redis(command) {
  const up = upstash()
  command = command.map(String)
  if (!up) return fileRedis(command)
  const r = await fetch(up.url, { method: 'POST', headers: { Authorization: `Bearer ${up.token}` }, body: JSON.stringify(command) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || j.error) throw new Error(`Redis ${command[0]}: ${j.error || r.status}`)
  return j.result
}

// ---- local stand-in for the commands the app uses (npm run dev only) ----
const FILE = path.join(process.cwd(), '.data', 'redis.json')
let queue = Promise.resolve() // one command at a time
function fileRedis([cmd, key, ...a]) {
  const run = async () => {
    let db; try { db = JSON.parse(await fs.readFile(FILE, 'utf8')) || {} } catch { db = {} }
    const hash = () => (db[key] = db[key] && typeof db[key] === 'object' ? db[key] : {})
    let result, changed = true
    switch (cmd.toUpperCase()) {
      case 'GET': result = db[key] ?? null; changed = false; break
      case 'SET':
        if (a.includes('NX') && db[key] != null) { result = null; changed = false; break }
        db[key] = a[0]; result = 'OK'; break
      case 'GETSET': result = db[key] ?? null; db[key] = a[0]; break
      case 'HGETALL': result = Object.entries(db[key] || {}).flat(); changed = false; break
      case 'HMGET': result = a.map(f => db[key]?.[f] ?? null); changed = false; break
      case 'HLEN': result = Object.keys(db[key] || {}).length; changed = false; break
      case 'HSET': for (let i = 0; i < a.length; i += 2) hash()[a[i]] = a[i + 1]; result = a.length / 2; break
      case 'HDEL': result = a.filter(f => db[key] && f in db[key] && delete db[key][f]).length; break
      default: throw new Error(`${cmd} is not in the local stand-in (api/_store.js)`)
    }
    if (changed) {
      await fs.mkdir(path.dirname(FILE), { recursive: true })
      await fs.writeFile(FILE + '.tmp', JSON.stringify(db, null, 2))
      await fs.rename(FILE + '.tmp', FILE)
    }
    return result
  }
  return (queue = queue.then(run, run))
}
