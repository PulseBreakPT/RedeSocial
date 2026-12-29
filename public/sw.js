// Guarda apenas recursos estáticos. Documentos da aplicação e pedidos privados nunca são guardados.
const REVIEW_RESERVED='/__lusorae_review/';
const BASE = new URL(self.registration.scope).pathname, PREFIX=`largo-static:${BASE}:`, CACHE=`${PREFIX}4`;
const safeAsset=f=>typeof f==='string'&&!f.includes('..')&&/^(?:assets\/[A-Za-z0-9_-][\w.-]*\.(?:js|css|woff2|png|jpe?g|webp|avif|svg|wasm)|fonts\/[A-Za-z0-9_-][\w.-]*\.(?:woff2|txt)|favicon\.svg|(?:icon-192|badge)\.png|manifest\.webmanifest)$/.test(f);
const cacheable=r=>r.ok&&!/no-store|private/i.test(r.headers.get('cache-control')??'');
const scoped=r=>{const u=new URL(r.url);return u.origin===location.origin&&u.pathname.startsWith(BASE)&&!(BASE==='/'&&(u.pathname===REVIEW_RESERVED.slice(0,-1)||u.pathname.startsWith(REVIEW_RESERVED)));};
// O Chrome pode fechar uma Trusted Web Activity ao receber 404, 5xx ou uma falha de rede.
// Esta página local é neutra: não mostra dados, não restaura sessões nem contorna a autenticação.
const navigationUnavailable = () => new Response(
  '<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Lusorae — Temporariamente indisponível</title></head><body><main><h1>Lusorae está temporariamente indisponível</h1><p>Verifica a ligação à Internet e tenta novamente daqui a instantes.</p><p><a href="">Tentar novamente</a></p></main></body></html>',
  {status:200, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}}
);
// Limita a espera inicial pelos cabeçalhos do documento, não a leitura do seu
// corpo nem outros pedidos. Numa ligação instável o utilizador tem um estado
// recuperável e decide quando tentar novamente. Respeita também o cancelamento
// da navegação pelo próprio navegador.
const navigationResponseDeadline = 20_000;
async function navigateFromNetwork(request) {
  let timer;
  try {
    const options = {cache:'no-store'};
    // Se não for possível combinar sinais, manter a semântica original do
    // navegador. Não substituir o sinal original nem interromper o corpo
    // depois de os cabeçalhos já terem sido entregues.
    if (typeof AbortController === 'function' && typeof AbortSignal !== 'undefined'
        && typeof AbortSignal.any === 'function') {
      const controller = new AbortController();
      options.signal = request.signal ? AbortSignal.any([request.signal, controller.signal]) : controller.signal;
      timer = setTimeout(() => controller.abort(), navigationResponseDeadline);
    }
    const r = await fetch(request, options);
    return r.status === 404 || r.status >= 500 && r.status < 600 ? navigationUnavailable() : r;
  } catch {
    return navigationUnavailable();
  } finally {
    if(timer!==undefined)clearTimeout(timer);
  }
}
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c=await caches.open(CACHE);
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
  // Avisos antigos podiam conter prévias privadas; só esta inscrição é afetada.
  try { for(const n of (await self.registration.getNotifications?.() ?? [])) n.close(); } catch { /* suporte do navegador variável */ }
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !scoped(e.request)) return;
  const path = u.pathname.slice(BASE.length); if (['api','media','informacao-publica'].some(p => path === p || path.startsWith(`${p}/`))) return; // documento legal: rede direta, sem cache/fallback da SPA
  // Nunca reutilizar HTML entre sessões. Mantém respostas de autenticação e autorização,
  // redireções, limites e restantes estados HTTP intactos; só trata falhas de navegação documentadas.
  if (e.request.mode === 'navigate') {
    e.respondWith(navigateFromNetwork(e.request));
    return;
  }
  if (safeAsset(path) && /^(assets|fonts)\//.test(path)) e.respondWith((async () => {
    let c;
    // A cache estática é uma otimização, não uma condição para servir JS/CSS pela rede.
    try { c = await caches.open(CACHE); const hit = await c.match(e.request); if (hit) return hit; } catch { /* armazenamento indisponível */ }
    const r = await fetch(e.request);
    if (c && cacheable(r)) try { await c.put(e.request, r.clone()); } catch { /* quota: entregar a resposta original */ }
    return r;
  })());
});
self.addEventListener('push', (e) => e.waitUntil((async () => {
  const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(scoped);
  if (open.some((c) => c.visibilityState === 'visible')) return; // já está a ver a aplicação
  // Não confiar em payloads de versões antigas, que podem chegar depois de mudar de conta.
  await self.registration.showNotification('Lusorae', { body: 'Tens atividade nova. Abre o Lusorae para ver.', tag: 'lusorae-activity', icon: `${BASE}icon-192.png`, badge: `${BASE}badge.png` });
})()));
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil((async () => {
  const to=self.registration.scope,open=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(scoped);
  if (open[0]) { await open[0].focus(); await open[0].navigate(to).catch(() => self.clients.openWindow(to)); } else await self.clients.openWindow(to);
})()); });
