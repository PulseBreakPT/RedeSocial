// Guarda a aplicação para abrir sem rede. Nunca guarda conversas nem ficheiros: esses pedidos vão sempre ao servidor.
const BASE = new URL(self.registration.scope).pathname, PREFIX=`largo-static:${BASE}:`, CACHE=`${PREFIX}3`;
const safeAsset=f=>typeof f==='string'&&!f.includes('..')&&/^(?:assets\/[A-Za-z0-9_-][\w.-]*\.(?:js|css|woff2|png|jpe?g|webp|avif|svg|wasm)|fonts\/[A-Za-z0-9_-][\w.-]*\.(?:woff2|txt)|favicon\.svg|(?:icon-192|badge)\.png|manifest\.webmanifest)$/.test(f);
const cacheable=r=>r.ok&&!/no-store|private/i.test(r.headers.get('cache-control')??'');
const scoped=r=>{const u=new URL(r.url);return u.origin===location.origin&&u.pathname.startsWith(BASE);};
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c=await caches.open(CACHE),html=await fetch(BASE,{cache:'reload'});if(cacheable(html)&&/html/.test(html.headers.get('content-type')??''))await c.put(BASE,html.clone());
  const list = await fetch(`${BASE}ficheiros.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  // As outras línguas e versões legais arquivadas só se guardam quando alguém as usa.
  await Promise.allSettled((Array.isArray(list)?list:[]).filter(safeAsset).filter((f) => !f.endsWith('.webp') && !f.endsWith('Fraunces-700Italic.woff2') && !/\/(paginas-\d|motor|modelos)-/.test(f)&&!/^assets\/\d{4}-\d{2}-\d{2}\.[a-f0-9]{16}-/.test(f)).map((f) => c.add(BASE + f)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // NUNCA apagar caches de outros projetos publicados no mesmo domínio GitHub Pages.
  for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);
  if((await caches.keys()).includes('largo-1')){const old=await caches.open('largo-1');for(const r of await old.keys())if(scoped(r))await old.delete(r);}
  // Guarda também os ficheiros da versão anterior: quem a tem aberta continua a andar pelas páginas. Só saem os de antes dela.
  const c = await caches.open(CACHE), OLD = `${BASE}anterior.json`, before = await c.match(OLD).then((r) => r?.json()).catch(() => undefined), list = await fetch(`${BASE}ficheiros.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined);
  if (list) { await c.put(OLD, new Response(JSON.stringify(list))); if (before) { const keep = new Set([...(Array.isArray(list)?list:[]),...(Array.isArray(before)?before:[])].filter(safeAsset).map(f=>BASE+f)); for (const r of await c.keys()) { const p = new URL(r.url).pathname; if (p.startsWith(`${BASE}assets/`) && !keep.has(p)) await c.delete(r); } } }
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const path = u.pathname.slice(BASE.length); if (path.startsWith('api/') || path.startsWith('media/') || path.startsWith('informacao-publica/') || path === 'informacao-publica') return; // documento legal: rede direta, sem cache/fallback da SPA
  // Sempre confirmada com o sítio: uma página guardada pelo navegador pode pedir ficheiros que já não existem.
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(async (r) => { if (cacheable(r) && /html/.test(r.headers.get('content-type') ?? '')) await (await caches.open(CACHE)).put(BASE, r.clone()); return r; }).catch(async () => (await (await caches.open(CACHE)).match(BASE)) ?? Response.error())); return; }
  if (safeAsset(path) && /^(assets|fonts)\//.test(path)) e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then((hit) => hit ?? fetch(e.request).then(async (r) => { if(cacheable(r))await (await caches.open(CACHE)).put(e.request,r.clone()); return r; })));
});
self.addEventListener('push', (e) => e.waitUntil((async () => {
  const n = e.data?.json() ?? {}; const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (open.some((c) => c.visibilityState === 'visible')) return; // já está a ver a aplicação
  await self.registration.showNotification(n.title ?? 'Lusorae', { body: n.text, tag: n.tag, icon: `${BASE}icon-192.png`, badge: `${BASE}badge.png`, data: n.href });
})()));
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil((async () => {
  const target=new URL(String(e.notification.data??'').replace(/^\//,''),self.registration.scope);const to=target.origin===location.origin&&target.pathname.startsWith(BASE)?target.href:self.registration.scope, open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (open[0]) { await open[0].focus(); await open[0].navigate(to).catch(() => self.clients.openWindow(to)); } else await self.clients.openWindow(to);
})()); });
