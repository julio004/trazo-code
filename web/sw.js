// Offline support. BUILD and FILES are filled in by tools/build-web.js.
const BUILD = '__BUILD__', FILES = __FILES__;
const CACHE = `trazo-${BUILD}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('trazo-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'activate') self.skipWaiting(); });

/** Android share sheet: keep the pictures for the page and open it. */
async function receive(request) {
  try {
    const box = await caches.open('compartido');
    const files = (await request.formData()).getAll('imagenes').filter((f) => f instanceof File);
    await Promise.all(files.map((f, i) => box.put(`./compartido/${Date.now()}-${i}`, new Response(f, { headers: { 'content-type': f.type } }))));
  } catch { /* the page explains that nothing arrived */ }
  return Response.redirect('./app/?compartido=1', 303);
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/compartir')) { e.respondWith(receive(e.request)); return; }
  if (e.request.method !== 'GET') return;
  const page = e.request.mode === 'navigate';
  if (page && !url.pathname.endsWith('/app/')) { // the site comes from the network; without it, the app still works
    e.respondWith(fetch(e.request).catch(() => Response.redirect('./app/')));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(page ? 'app/' : e.request, { ignoreSearch: true })).then((hit) => hit ?? fetch(e.request)));
});
