// Small helpers shared by the routes. Plain Node req/res, so the same files run on Vercel and in npm run dev.
export function send(res, code, obj) {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(obj))
}

export async function readBody(req, max = 4e6) {
  const b = req.body // Vercel parses it already; the dev server does not
  if (b != null && b !== '') return Buffer.isBuffer(b) || typeof b === 'string' ? JSON.parse(String(b)) : b
  const chunks = []; let size = 0
  for await (const c of req) { size += c.length; if (size > max) throw new Error('too big'); chunks.push(c) }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}
}

export const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {})

export function origin(req) {
  const h = req.headers || {}
  const host = h['x-forwarded-host'] || h.host || 'localhost'
  const proto = h['x-forwarded-proto'] || (/^(localhost|127\.)/.test(host) ? 'http' : 'https')
  return `${proto}://${host}`
}
