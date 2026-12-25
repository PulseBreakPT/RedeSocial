// Guarda a aplicação para abrir sem rede. Nunca guarda conversas nem ficheiros: esses pedidos vão sempre ao servidor.
const CACHE = 'largo-1', BASE = new URL(self.registration.scope).pathname;
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE), html = await (await fetch(BASE, { cache: 'reload' })).text();
  await c.put(BASE, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  const list = await fetch(`${BASE}ficheiros.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  // As outras línguas só se guardam quando alguém as usa.
  await Promise.allSettled(list.filter((f) => !/\/(paginas-\d|motor|modelos)-/.test(f)).map((f) => c.add(BASE + f)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  // Guarda também os ficheiros da versão anterior: quem a tem aberta continua a andar pelas páginas. Só saem os de antes dela.
  const c = await caches.open(CACHE), OLD = `${BASE}anterior.json`, before = await c.match(OLD).then((r) => r?.json()).catch(() => undefined), list = await fetch(`${BASE}ficheiros.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined);
  if (list) { await c.put(OLD, new Response(JSON.stringify(list))); if (before) { const keep = new Set([...list, ...before].map((f) => BASE + f)); for (const r of await c.keys()) { const p = new URL(r.url).pathname; if (p.startsWith(`${BASE}assets/`) && !keep.has(p)) await c.delete(r); } } }
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const path = u.pathname.slice(BASE.length); if (path.startsWith('api/') || path.startsWith('media/')) return;
  // Sempre confirmada com o sítio: uma página guardada pelo navegador pode pedir ficheiros que já não existem.
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(async (r) => { if (r.ok && /html/.test(r.headers.get('content-type') ?? '')) await (await caches.open(CACHE)).put(BASE, r.clone()); return r; }).catch(async () => (await caches.match(BASE, { ignoreVary: true })) ?? Response.error())); return; }
  if (path.startsWith('assets/') || path.startsWith('fonts/')) e.respondWith(caches.match(e.request, { ignoreVary: true }).then((hit) => hit ?? fetch(e.request).then(async (r) => { if (r.ok) await (await caches.open(CACHE)).put(e.request, r.clone()); return r; })));
});
self.addEventListener('push', (e) => e.waitUntil((async () => {
  const n = e.data?.json() ?? {}; const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (open.some((c) => c.visibilityState === 'visible')) return; // já está a ver a aplicação
  await self.registration.showNotification(n.title ?? 'Largo', { body: n.text, tag: n.tag, icon: `${BASE}icon-192.png`, badge: `${BASE}icon-192.png`, data: n.href });
})()));
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil((async () => {
  const to = new URL(String(e.notification.data ?? '').replace(/^\//, ''), self.registration.scope).href, open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (open[0]) { await open[0].focus(); await open[0].navigate(to).catch(() => self.clients.openWindow(to)); } else await self.clients.openWindow(to);
})()); });
