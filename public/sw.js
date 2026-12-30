// 오프라인에서도 열리도록 앱과 지도를 보관한다
const NAME = 'chilhaebom-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('chilhaebom-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return
  e.respondWith((async () => {
    const c = await caches.open(NAME), old = await c.match(e.request)
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r })
    if (e.request.mode === 'navigate') return net.catch(() => old || Response.error())
    if (old) { e.waitUntil(net.catch(() => {})); return old }
    return net
  })())
})
