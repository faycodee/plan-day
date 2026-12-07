// Optional backend: stores your days in server/db.json.
// Use it on your PC, a Raspberry Pi or any host with a disk (Render, Railway, a VPS).
// Vercel cannot keep this file between requests — see README.
import express from 'express'
import cors from 'cors'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const DB = process.env.DB_FILE || path.join(here, 'db.json')
const DIST = path.join(here, '..', 'dist')
const PORT = process.env.PORT || 3001
const DATE = /^\d{4}-\d{2}-\d{2}$/

async function readDb() {
  try { return JSON.parse(await fs.readFile(DB, 'utf8')) } catch { return { days: {} } }
}
let queue = Promise.resolve()
function writeDb(db) { // one write at a time; write to a temp file then rename, so the file is never half written
  queue = queue.then(async () => {
    const tmp = DB + '.tmp'
    await fs.writeFile(tmp, JSON.stringify(db, null, 2))
    await fs.rename(tmp, DB)
  })
  return queue
}

const app = express()
app.use(cors())
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.get('/api/days', async (_req, res) => res.json(await readDb()))
app.get('/api/days/:date', async (req, res) => {
  const db = await readDb(); const d = db.days[req.params.date]
  d ? res.json(d) : res.status(404).json({ error: 'not found' })
})
app.put('/api/days/:date', async (req, res) => {
  const { date } = req.params, body = req.body || {}
  if (!DATE.test(date) || typeof body !== 'object') return res.status(400).json({ error: 'bad request' })
  const db = await readDb(), cur = db.days[date]
  // keep whichever copy is newer
  if (!cur || (body.updated || 0) >= (cur.updated || 0)) {
    db.days[date] = { date, checks: body.checks || {}, gym: body.gym || {}, gk: body.gk, updated: body.updated || Date.now() }
    await writeDb(db)
  }
  res.json(db.days[date])
})

// serve the built React app (npm run build) from the same server
app.use(express.static(DIST))
app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(DIST, 'index.html'), err => err && res.status(404).end()))

app.listen(PORT, () => console.log(`Faysal Day Plan → http://localhost:${PORT}  (data: ${DB})`))
