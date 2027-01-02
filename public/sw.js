// Guarda apenas recursos estáticos. Documentos da aplicação e pedidos privados nunca são guardados.
const REVIEW_RESERVED='/__lusorae_review/';
const BASE = new URL(self.registration.scope).pathname, PREFIX=`largo-static:${BASE}:`, CACHE=`${PREFIX}4`;
const PAGES = new URL(self.registration.scope).hostname.endsWith('.github.io');
const safeAsset=f=>typeof f==='string'&&!f.includes('..')&&/^(?:assets\/[A-Za-z0-9_-][\w.-]*\.(?:js|css|woff2|png|jpe?g|webp|avif|svg|wasm)|fonts\/[A-Za-z0-9_-][\w.-]*\.(?:woff2|txt)|favicon\.svg|(?:icon-192|badge)\.png|manifest\.webmanifest)$/.test(f);
const cacheable=r=>r.ok&&!/no-store|private/i.test(r.headers.get('cache-control')??'');
const scoped=r=>{const u=new URL(r.url);return u.origin===location.origin&&u.pathname.startsWith(BASE)&&!(BASE==='/'&&(u.pathname===REVIEW_RESERVED.slice(0,-1)||u.pathname.startsWith(REVIEW_RESERVED)));};
// O Chrome pode fechar uma Trusted Web Activity ao receber 404, 5xx ou uma falha de rede.
// Esta página local é neutra: não mostra dados, não restaura sessões nem contorna a autenticação.
// Autossuficiente: o logótipo é o favicon oficial e o estilo é autorizado apenas
// pelo hash do bloco CSS. Não se carrega uma fonte, imagem ou script da rede.
const unavailableStyle = `:root{color-scheme:light dark;--wash:#fff;--paper:#fff;--ink:#191919;--muted:#5c5c5c;--edge:#dedede;--blue:#2a5cea;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:100%}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;padding:1.25rem;padding:max(1.25rem,env(safe-area-inset-top)) max(1.25rem,env(safe-area-inset-right)) max(1.25rem,env(safe-area-inset-bottom)) max(1.25rem,env(safe-area-inset-left));background:var(--wash);color:var(--ink)}
main{width:100%;max-width:28rem;margin:auto;padding:clamp(1.25rem,5vw,2rem);background:var(--paper);border:1px solid var(--edge);border-radius:1.5rem;overflow-wrap:anywhere;box-shadow:0 12px 32px #1919190d}
.brand{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;margin-bottom:1.75rem;font-size:1.25rem;font-weight:700;letter-spacing:-.04em}
.brand svg{display:block;width:3rem;height:3rem;flex:none}
h1{margin:0;font-size:clamp(1.5rem,5.5vw,2rem);line-height:1.2;font-weight:750;letter-spacing:-.035em}
p{margin:1rem 0 1.5rem;color:var(--muted);font-size:1rem;line-height:1.6}
a{display:flex;align-items:center;justify-content:center;min-height:3.25rem;width:100%;padding:.75rem 1rem;border-radius:.875rem;background:var(--blue);color:#fff;text-decoration:none;text-align:center;font-size:1rem;font-weight:650;line-height:1.35}
#retry-status{margin:0;font-size:.875rem;line-height:1.45}#retry-status:not(:empty){margin:.75rem 0 0}
a:focus-visible{outline:3px solid var(--ink);outline-offset:4px}
@media (prefers-color-scheme:dark){:root{--wash:#0e0e0e;--paper:#191919;--ink:#fff;--muted:#c5c5c5;--edge:#3b3b3b}main{box-shadow:none}}
@media (forced-colors:active){a{border:2px solid ButtonText;forced-color-adjust:auto}}
`;
const unavailableScript = `(()=>{
  const retry=document.getElementById('retry-link'), status=document.getElementById('retry-status');
  if(!retry||!status)return;
  const auto=document.querySelector('main').hasAttribute('data-autoretry');
  // Só um contador e um prazo, nunca URL, sessão, texto ou credencial.
  // O âmbito reservado tem chave própria e o sessionStorage pertence ao separador.
  const key=location.pathname.startsWith('/__lusorae_review/')?'lusorae-review:network-recovery-v1':'lusorae:network-recovery-v1';
  const backoff=[2000,5000,12000],windowMs=90000;
  let timer,busy=false;
  const cancel=()=>{if(timer!==undefined){clearTimeout(timer);timer=undefined;}};
  const get=()=>{
    try{
      const now=Date.now(),raw=sessionStorage.getItem(key),state=raw?JSON.parse(raw):null;
      if(state&&Number.isInteger(state.count)&&state.count>=0&&state.count<=backoff.length&&Number.isFinite(state.until)&&state.until>now&&state.until<=now+windowMs)return state;
      return {count:0,until:now+windowMs};
    }catch{return null;}
  };
  const paused='As tentativas automáticas estão em pausa. Podes tentar novamente.';
  const offline='O navegador indica ausência de ligação. A aguardar a reconexão.';
  const reload=automatic=>{
    if(busy)return;
    cancel();
    if(automatic){
      if(navigator.onLine===false){status.textContent=offline;return;}
      const state=get();
      if(!state||state.count>=backoff.length){status.textContent=paused;return;}
      try{
        const value=JSON.stringify({count:state.count+1,until:state.until});
        sessionStorage.setItem(key,value);
        if(sessionStorage.getItem(key)!==value)throw Error('Storage unavailable');
      }catch{status.textContent=paused;return;}
    }
    busy=true;status.textContent='A tentar estabelecer ligação…';retry.setAttribute('aria-disabled','true');
    // Este documento só nasce como fallback de uma navegação GET. Recarregar
    // preserva caminho, query e fragmento; nunca imita o envio de um formulário.
    location.reload();
  };
  const schedule=()=>{
    cancel();
    if(busy||!auto)return;
    if(navigator.onLine===false){status.textContent=offline;return;}
    const state=get();
    if(!state||state.count>=backoff.length){status.textContent=paused;return;}
    status.textContent='Vamos voltar a tentar automaticamente daqui a instantes.';
    timer=setTimeout(()=>reload(true),backoff[state.count]);
  };
  retry.addEventListener('click',e=>{e.preventDefault();reload(false);});
  window.addEventListener('online',schedule);window.addEventListener('offline',schedule);
  schedule();
})();`;
const navigationUnavailable = (status) => {
  const message = status === 404 ? 'Esta página não pôde ser encontrada. Tenta novamente daqui a instantes.'
    : status >= 500 ? 'O serviço não respondeu corretamente. Tenta novamente daqui a instantes.'
    : 'Verifica a ligação à Internet ou tenta novamente daqui a instantes.';
  return new Response(
    `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Lusorae — Temporariamente indisponível</title><style>${unavailableStyle}</style></head><body><main aria-labelledby="unavailable-title"${status === 404 ? '' : ' data-autoretry'}><div class="brand"><svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900" aria-hidden="true" focusable="false"><rect x="0" y="0" width="900" height="900" rx="210" fill="#2A5CEA"/><g transform="translate(76.5 62.5) scale(0.83)"><path fill="#FFFFFF" d="M231 529 C226 492 222 458 222 422 C222 218 350 31 505 31 C593 31 648 92 648 191 C648 353 528 495 391 622 C406 662 434 685 465 685 C520 685 577 631 654 631 C703 631 735 650 765 650 C808 650 843 619 861 602 Q879 585 881 616 C887 702 814 776 723 776 C687 776 671 771 650 771 C589 771 529 838 439 838 Q349 838 298 763 C252 827 189 866 124 866 C53 866 8 819 8 742 C8 642 99 560 231 529 Z M347 490 C453 377 523 263 523 186 Q523 147 496 147 C428 147 344 321 347 490 Z M248 627 C177 641 111 698 111 740 Q111 767 137 767 C177 767 228 695 248 627 Z" fill-rule="evenodd"/><circle cx="742" cy="431" r="114" fill="#FFFFFF"/></g></svg><span>Lusorae</span></div><h1 id="unavailable-title">Lusorae está temporariamente indisponível</h1><p>${message}</p><a id="retry-link" href="">Tentar novamente</a><p id="retry-status" role="status" aria-live="polite"></p></main><script>${unavailableScript}</script></body></html>`,
    {status:200, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'sha256-DQ2ahQoz1IULcZ+0rpHUv0KXD3UCtwQj2ICuhpRFxR4='; script-src 'sha256-dE2s0/VqelHupYPAdPRujjkoEwfB5pryzPJvia7Rnqg='; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}}
  );
};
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
    // O GitHub Pages devolve 404 em todas as páginas interiores, com a aplicação no corpo (404.html). Trocá-la pelo aviso deixava
    // de fora quem só recarregou a página. A entrega segue com 200, para o navegador não a tratar como falha.
    if (r.status === 404 && PAGES) return new Response(r.body, {status:200, headers:r.headers});
    return r.status === 404 || r.status >= 500 && r.status < 600 ? navigationUnavailable(r.status) : r;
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
  await Promise.allSettled((Array.isArray(list)?list:[]).filter(safeAsset).filter((f) => !f.endsWith('.webp') && !/^assets\/(?:localidades-[a-z0-9]+-|CityPicker-)/.test(f) && !f.endsWith('Fraunces-700Italic.woff2') && !/\/(paginas-\d|motor|modelos)-/.test(f)&&!/^assets\/\d{4}-\d{2}-\d{2}\.[a-f0-9]{16}-/.test(f)).map((f) => c.add(BASE + f)));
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
