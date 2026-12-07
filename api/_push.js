// Sending notifications (Web Push) to every phone/PC that turned them on.
import webpush from 'web-push'
import { redis, parse, KEY } from './_store.js'

// Push keys (VAPID): from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY if you set them,
// otherwise made once and kept in the database — nothing to set up.
let cached = null
export async function vapidKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY }
  if (cached) return cached
  let keys = parse(await redis(['GET', KEY.vapid]))
  if (!keys) {
    await redis(['SET', KEY.vapid, JSON.stringify(webpush.generateVAPIDKeys()), 'NX']) // NX: two first calls at once keep one pair
    keys = parse(await redis(['GET', KEY.vapid]))
  }
  return (cached = keys)
}

export async function subscriptions() {
  const flat = (await redis(['HGETALL', KEY.subs])) || []
  const out = []
  for (let i = 0; i < flat.length; i += 2) { const s = parse(flat[i + 1]); if (s?.endpoint) out.push(s) }
  return out
}

// messages: [{ title, body, tag, d, b }] → sent to every device (or only `only` endpoint). Returns how many arrived.
export async function sendAll(messages, { only, site } = {}) {
  if (!messages.length) return 0
  const { publicKey, privateKey } = await vapidKeys()
  const subs = (await subscriptions()).filter(s => !only || s.endpoint === only)
  let ok = 0
  for (const s of subs) {
    const subject = process.env.VAPID_SUBJECT || (s.origin?.startsWith('https://') ? s.origin : site?.startsWith('https://') ? site : 'mailto:reminders@faysal-day-plan.app')
    for (const m of messages) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(m), {
          vapidDetails: { subject, publicKey, privateKey }, TTL: 60 * 60, urgency: 'high',
        })
        ok++
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) { await redis(['HDEL', KEY.subs, s.endpoint]); break } // this device turned them off
        console.error('push failed', e.statusCode, e.body || e.message)
      }
    }
  }
  return ok
}
