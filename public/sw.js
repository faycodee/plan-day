// Service worker: shows the reminders sent by /api/remind, and opens the right day when you tap one.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

self.addEventListener('push', e => {
  let m = {}
  try { m = e.data ? e.data.json() : {} } catch { m = { body: e.data && e.data.text() } }
  e.waitUntil(self.registration.showNotification(m.title || 'النهار ديال فيصل', {
    body: m.body || '',
    tag: m.tag,            // a new reminder for the same thing replaces the old one
    renotify: !!m.tag,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    lang: 'ar', dir: 'rtl',
    data: { d: m.d, b: m.b },
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const { d, b } = e.notification.data || {}
  const url = d ? `/?d=${d}${b ? `&b=${encodeURIComponent(b)}` : ''}` : '/'
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of open) {
      if ('focus' in c) { await c.focus(); c.postMessage({ open: { d, b } }); return }
    }
    await self.clients.openWindow(url)
  })())
})
