import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
function worker(fetch, {scope = 'https://lusorae.pt/', oldCaches = [], cached, cacheFailure, legacyAbortSignal = false} = {}) {
  const handlers = {}, calls = {fetch: [], cache: [], put: [], add: [], delete: []};
  const timers = new Map(); let clock = 0, timerId = 0;
  const setTimeout = (fn, delay) => {const id=++timerId;timers.set(id,{fn,at:clock+delay});return id;};
  const clearTimeout = id => timers.delete(id);
  const cache = {match: async () => {if(cacheFailure==='match')throw new Error('cache read failed');return cached;}, put: async (...entry) => {calls.put.push(entry);if(cacheFailure==='put')throw new DOMException('storage quota','QuotaExceededError');},
    add: async path => calls.add.push(path), keys: async () => [], delete: async () => {}};
  const caches = {open: async name => {calls.cache.push(name); if(cacheFailure==='open')throw new Error('cache unavailable');return cache;},
    keys: async () => oldCaches, delete: async name => {calls.delete.push(name); return true;}};
  const self = {registration: {scope}, addEventListener: (name, handler) => handlers[name] = handler,
    skipWaiting: async () => {}, clients: {claim: async () => {}}};
  runInNewContext(source, {URL, Response, AbortController, AbortSignal:legacyAbortSignal?class {}:AbortSignal, setTimeout, clearTimeout, self, location: {origin: new URL(scope).origin}, caches,
    fetch: async (...args) => {calls.fetch.push(args);return fetch(...args);}});
  return {calls, pendingTimers:()=>timers.size, advance(ms){clock+=ms;for(const [id,t] of timers)if(t.at<=clock){timers.delete(id);t.fn();}}, navigate(path = 'entrar', {method = 'GET', mode = 'navigate', url, signal} = {}) {
    let result;
    handlers.fetch({request: {url: url ?? new URL(path, scope).href, method, mode, signal},
      respondWith: promise => {result = promise;}});
    return result;
  }, event(name) {let result; handlers[name]({waitUntil: promise => result = promise}); return result;}};
}

for (const status of [404, 500, 503, 599]) test('neutral navigation fallback on HTTP '+status, async () => {
  const w = worker(async () => new Response('private error detail', {status}));
  const r = await w.navigate();
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
  const html = await r.text();
  assert.match(html, /Lusorae está temporariamente indisponível/);
  assert.match(html, /Tentar novamente/);
  assert.doesNotMatch(html, /private error detail|<form/);
  assert.equal(w.calls.cache.length, 0);
});

test('no GitHub Pages, o 404 das páginas interiores traz a aplicação e é ela que se mostra', async () => {
  const w = worker(async () => new Response('<div id="root"></div>', {status:404, headers:{'content-type':'text/html'}}), {scope:'https://pessoa.github.io/RedeSocial/'});
  const r = await w.navigate('mensagens');
  assert.equal(r.status, 200); assert.equal(await r.text(), '<div id="root"></div>');
  const down = worker(async () => new Response('falha', {status:503}), {scope:'https://pessoa.github.io/RedeSocial/'});
  assert.match(await (await down.navigate('mensagens')).text(), /temporariamente indisponível/);
});

for (const status of [200, 302, 401, 403, 429]) test('preserve response and auth boundaries '+status, async () => {
  const upstream = new Response('synthetic response', {status, headers: {'cache-control':'private','www-authenticate':'Basic realm="synthetic"'}});
  const w = worker(async () => upstream);
  assert.equal(await w.navigate(), upstream);
  assert.equal(w.calls.fetch[0][1].cache, 'no-store');
  assert.equal(w.calls.put.length, 0);
  assert.equal(w.calls.cache.length, 0);
});

test('offline never reuses former authenticated HTML or request details', async () => {
  const w = worker(async () => {throw new Error('synthetic private URL');},
    {cached:new Response('former private document',{status:200})});
  const r = await w.navigate('entrar?synthetic=secret');
  assert.equal(r.status,200);
  assert.doesNotMatch(await r.text(),/former private document|synthetic private URL|secret/);
  assert.equal(w.calls.cache.length,0);
  assert.equal(w.calls.put.length,0);
});

test('API, media, legal, writes, cross-origin and unscoped routes bypass fallback', () => {
  const w = worker(async () => {throw new Error('must not fetch');}, {scope:'https://lusorae.pt/app/'});
  for (const path of ['api','api/private','media','media/private','informacao-publica','informacao-publica/privacy.html'])
    assert.equal(w.navigate(path),undefined);
  assert.equal(w.navigate('entrar',{method:'POST'}),undefined);
  assert.equal(w.navigate('entrar',{url:'https://other.invalid/app/entrar'}),undefined);
  assert.equal(w.navigate('entrar',{url:'https://lusorae.pt/unscoped'}),undefined);
  assert.equal(w.calls.fetch.length,0);
});

test('non-navigation static assets still cache; private/no-store responses do not', async () => {
  for (const [header, expected] of [['public, max-age=60',1],['private',0],['no-store',0]]) {
    const w=worker(async()=>new Response('asset',{headers:{'cache-control':header}}));
    const r=await w.navigate('assets/test-hash.js',{mode:'cors'});
    assert.equal(await r.text(),'asset');
    assert.equal(w.calls.put.length,expected);
  }
  const w=worker(async()=>{throw new Error('must use cache');},{cached:new Response('cached asset')});
  assert.equal(await (await w.navigate('assets/test-hash.js',{mode:'cors'})).text(),'cached asset');
});

test('install precaches safe assets only, never a document or API', async () => {
  const w=worker(async()=>Response.json(['assets/test.js','assets/localidades-a0-ab123.js','assets/CityPicker-aBC123.js','entrar','api/private','media/private','../bad.css','fonts/test.woff2']));
  await w.event('install');
  assert.deepEqual(w.calls.add,['/assets/test.js','/fonts/test.woff2']);
  assert.equal(w.calls.fetch.length,1);
  assert.equal(w.calls.fetch[0][0],'/ficheiros.json');
  assert.equal(w.calls.put.length,0);
});

test('activation removes previous scoped document cache and preserves other projects', async () => {
  const w=worker(async()=>Response.json([]),{oldCaches:['largo-static:/:3','largo-static:/:4','largo-static:/OtherProject/:3','unrelated']});
  await w.event('activate');
  assert.deepEqual(w.calls.delete,['largo-static:/:3']);
});

for (const cacheFailure of ['open','match','put']) test('static asset survives optional cache '+cacheFailure+' failure', async () => {
  const upstream=new Response('synthetic hashed JS',{headers:{'cache-control':'public, max-age=60'}});
  const w=worker(async()=>upstream,{cacheFailure});
  const r=await w.navigate('assets/test-hash.js',{mode:'cors'});
  assert.equal(await r.text(),'synthetic hashed JS');
  assert.equal(w.calls.fetch.length,1);
});
test('cache failure never overrides private or no-store response policy', async () => {
  for(const header of ['private','no-store']){
    const upstream=new Response('synthetic private response',{headers:{'cache-control':header}});
    const w=worker(async()=>upstream,{cacheFailure:'match'});
    assert.equal(await w.navigate('assets/test-hash.js',{mode:'cors'}),upstream);
    assert.equal(w.calls.put.length,0);
  }
});
test('cache and network unavailable do not fabricate a static asset', async () => {
  const w=worker(async()=>{throw new Error('network unavailable');},{cacheFailure:'open'});
  await assert.rejects(w.navigate('assets/test-hash.js',{mode:'cors'}),/network unavailable/);
  assert.equal(w.calls.fetch.length,1);
});

const stalledFetch = (_request, options) => new Promise((_resolve,reject) => {
  const signal=options?.signal;
  if(signal?.aborted)reject(new DOMException('Aborted','AbortError'));
  else signal?.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});
});
test('stalled navigation reaches neutral fallback after the initial response deadline', async () => {
  const w=worker(stalledFetch);
  const pending=w.navigate('entrar?synthetic=secret');
  assert.equal(w.pendingTimers(),1);
  w.advance(19_999);
  assert.equal(w.calls.fetch[0][1].signal.aborted,false);
  w.advance(1);
  const r=await pending;
  assert.equal(w.calls.fetch[0][1].signal.aborted,true);
  assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.match(await r.text(),/Lusorae está temporariamente indisponível/);
  assert.equal(w.calls.cache.length,0);assert.equal(w.calls.put.length,0);
  assert.equal(w.pendingTimers(),0);
});
test('real responses arriving before the deadline are not replaced and timers are removed', async () => {
  const upstream=new Response('synthetic auth challenge',{status:401,headers:{'www-authenticate':'Basic realm="synthetic"'}});
  let respond;
  const w=worker(()=>new Promise(resolve=>{respond=resolve;}));
  const pending=w.navigate();
  assert.equal(w.pendingTimers(),1);
  w.advance(19_999);respond(upstream);
  assert.equal(await pending,upstream);
  assert.equal(w.pendingTimers(),0);
  w.advance(1);
  assert.equal(w.calls.fetch[0][1].signal.aborted,false);
});
test('navigation cancellation also cancels the forwarded fetch before the deadline',async()=>{
  const caller=new AbortController(), w=worker(stalledFetch);
  const pending=w.navigate('entrar',{signal:caller.signal});
  assert.equal(w.pendingTimers(),1);
  caller.abort();
  const r=await pending;
  assert.equal(w.calls.fetch[0][1].signal.aborted,true);
  assert.equal(r.status,200);assert.equal(w.pendingTimers(),0);
  assert.equal(w.calls.cache.length,0);
});

test('original navigation signal stays connected after headers; timeout no longer affects the body',async()=>{
  const caller=new AbortController(), upstream=new Response('synthetic streamed document');
  const w=worker(async()=>upstream);
  const r=await w.navigate('entrar',{signal:caller.signal});
  assert.equal(r,upstream);assert.equal(w.pendingTimers(),0);
  const forwarded=w.calls.fetch[0][1].signal;
  assert.ok(forwarded);w.advance(40_000);assert.equal(forwarded.aborted,false);
  caller.abort();assert.equal(forwarded.aborted,true);
});
test('older browser without AbortSignal.any keeps the request original and existing fallback',async()=>{
  const caller=new AbortController(), upstream=new Response('synthetic',{status:401});
  const w=worker(async()=>upstream,{legacyAbortSignal:true});
  assert.equal(await w.navigate('entrar',{signal:caller.signal}),upstream);
  assert.equal(w.pendingTimers(),0);
  assert.equal(w.calls.fetch[0][0].signal,caller.signal);
  assert.equal(w.calls.fetch[0][1].signal,undefined);
  const offline=worker(async()=>{throw new Error('offline');},{legacyAbortSignal:true});
  assert.equal((await offline.navigate()).status,200);
});

test('root service worker never intercepts the reserved same-origin review path',()=>{
  const w=worker(async()=>{throw Error('must not fetch or mask review response');});
  for(const path of ['__lusorae_review','__lusorae_review/','__lusorae_review/app/','__lusorae_review/app/entrar','__lusorae_review/app/assets/test.js','__lusorae_review/codes']){
    assert.equal(w.navigate(path),undefined);
    assert.equal(w.navigate(path,{mode:'cors'}),undefined);
  }
  assert.equal(w.calls.fetch.length,0);assert.equal(w.calls.cache.length,0);
});

test('fallback branded and self-contained, only a hash-pinned local recovery script', async () => {
  const w = worker(async () => { throw new Error('offline'); });
  const r = await w.navigate('mensagens/synthetic?secret=value');
  const html = await r.text(), style=html.match(/<style>([\s\S]*?)<\/style>/)?.[1];
  assert.ok(style, 'single offline stylesheet present');
  assert.equal((html.match(/<style>/g) ?? []).length, 1);
  assert.match(html, /<html lang="pt-PT">/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /<main aria-labelledby="unavailable-title"(?: data-autoretry)?>/);
  assert.match(html, /<h1 id="unavailable-title">Lusorae está temporariamente indisponível<\/h1>/);
  assert.match(html, /<svg [^>]*aria-hidden="true"[^>]*focusable="false"/);
  assert.match(html, /fill="#2A5CEA"/);
  assert.match(style, /--blue:#2a5cea/);
  assert.match(style, /system-ui/);
  assert.match(style, /min-height:3\.25rem/);
  assert.match(style, /focus-visible/);
  assert.match(style, /prefers-color-scheme:dark/);
  assert.doesNotMatch(html, /<form|<link|<img|\bsrc\s*=|\bstyle\s*=|http-equiv=|secret=value|mensagens\/synthetic/i);
  assert.doesNotMatch(style, /url\s*\(|@import/i);
  const csp=r.headers.get('content-security-policy');
  const hash=createHash('sha256').update(style).digest('base64');
  const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];assert.ok(script);assert.equal((html.match(/<script>/g) ?? []).length,1);
  assert.doesNotMatch(script,/fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|\.clear\s*\(/);
  const scriptHash=createHash('sha256').update(script).digest('base64');
  assert.equal(csp, "default-src 'none'; style-src 'sha256-"+hash+"'; script-src 'sha256-"+scriptHash+"'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  assert.equal(r.headers.get('referrer-policy'),'no-referrer');
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.equal(w.calls.fetch.length,1);
  assert.equal(w.calls.cache.length,0);
  assert.equal(w.calls.put.length,0);
});

test('retry stays a single GET hyperlink to the current path and query for root and scoped apps', async () => {
  for(const scope of ['https://lusorae.pt/','https://lusorae.pt/app/','https://lusorae.pt/__lusorae_review/app/']){
    const w=worker(async()=>{throw new Error('network unavailable');},{scope});
    const target=new URL('mensagens/synthetic?keep=1',scope);
    const html=await(await w.navigate('mensagens/synthetic?keep=1')).text();
    const links=[...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>/g)];
    assert.equal(links.length,1);
    assert.equal(links[0][1],'');
    assert.equal(new URL(links[0][1],target).href,target.href);
    assert.match(html, /<a id="retry-link" href="">Tentar novamente<\/a>/);
    assert.match(html,/location\.reload\(\)/);
    assert.match(html, /role="status" aria-live="polite"/);
    assert.doesNotMatch(html, /<form|<base|http-equiv=|<a[^>]*(?:target|download)=/i);
    assert.equal(w.calls.fetch.length,1);
    assert.equal(w.calls.fetch[0][0].method,'GET');
    assert.equal(w.navigate('mensagens/synthetic',{method:'POST'}),undefined);
    assert.equal(w.calls.fetch.length,1);
  }
});

test('unavailable screen distinguishes HTTP 404 and 5xx from network failures without claiming offline state', async () => {
  const message = async fetch => (await (await worker(fetch).navigate()).text());
  assert.match(await message(async()=>new Response('private',{status:404})),/Esta página não pôde ser encontrada/);
  const service=await message(async()=>new Response('private',{status:503}));
  assert.match(service,/O serviço não respondeu corretamente/);
  assert.doesNotMatch(service,/Verifica a ligação à Internet/);
  const network=await message(async()=>{throw new Error('timeout or offline');});
  assert.match(network,/Verifica a ligação à Internet ou tenta novamente/);
  assert.doesNotMatch(network,/Estás sem Internet|Sem Internet/i);
});

async function recoveryDocument({httpStatus, storage, now=1_000, path='/perfil/fixture', online=true, storageFails=false}={}){
  const w=worker(async()=>{if(httpStatus)return new Response('synthetic',{status:httpStatus});throw Error('offline');});
  const html=await(await w.navigate()).text();
  const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script);
  const items=storage??new Map(),events={},listeners={},timers=new Map();
  let time=now,id=0,reloads=0,net=online,prevented=0;
  const status={textContent:''},retry={addEventListener:(event,fn)=>listeners[event]=fn,setAttribute:(key,value)=>retry[key]=value};
  const main={hasAttribute:key=>html.includes(' '+key)};
  const document={getElementById:name=>name==='retry-link'?retry:status,querySelector:()=>main};
  const sessionStorage={getItem:k=>{if(storageFails)throw Error('denied');return items.get(k)??null;},setItem:(k,v)=>{if(storageFails)throw Error('denied');items.set(k,v);}};
  runInNewContext(script,{document,sessionStorage,location:{pathname:path,reload:()=>{reloads++;}},navigator:{get onLine(){return net;}},window:{addEventListener:(name,fn)=>events[name]=fn},Date:{now:()=>time},setTimeout:(fn,delay)=>{const n=++id;timers.set(n,{fn,at:time+delay});return n;},clearTimeout:n=>timers.delete(n)});
  return {storage:items,status,retry,get time(){return time;},get reloads(){return reloads;},get prevented(){return prevented;},get timers(){return timers.size;},
    advance(ms){time+=ms;for(const [n,t]of timers)if(t.at<=time){timers.delete(n);t.fn();}},network(on){net=on;events[on?'online':'offline']();},click(){listeners.click({preventDefault:()=>{prevented++;}});}};
}

test('recovery waits for online, suspends timer while offline, then explicitly reloads on backoff', async()=>{
  const d=await recoveryDocument({online:false});
  assert.equal(d.timers,0);assert.match(d.status.textContent,/navegador indica ausência/);
  d.network(true);assert.equal(d.timers,1);
  d.advance(1000);assert.equal(d.reloads,0);
  d.network(false);d.advance(6000);assert.equal(d.reloads,0);assert.equal(d.timers,0);
  d.network(true);d.advance(1999);assert.equal(d.reloads,0);
  d.advance(1);assert.equal(d.reloads,1);assert.equal(d.retry['aria-disabled'],'true');
  assert.match(d.status.textContent,/A tentar estabelecer ligação/);
});

test('three bounded automatic reloads survive document replacement without touching draft data',async()=>{
  const storage=new Map([['largo:rascunho','synthetic draft']]);let now=1000;
  for(const ms of [2000,5000,12000]){
    const d=await recoveryDocument({storage,now});
    d.advance(ms-1);assert.equal(d.reloads,0);d.advance(1);assert.equal(d.reloads,1);now=d.time;
  }
  const cap=await recoveryDocument({storage,now});assert.equal(cap.timers,0);
  cap.advance(30000);assert.equal(cap.reloads,0);assert.match(cap.status.textContent,/tentativas automáticas estão em pausa/i);
  assert.equal(storage.get('largo:rascunho'),'synthetic draft');
  assert.deepEqual([...storage.keys()].sort(),['largo:rascunho','lusorae:network-recovery-v1']);
  const state=JSON.parse(storage.get('lusorae:network-recovery-v1'));
  assert.equal(state.count,3);assert.deepEqual(Object.keys(state).sort(),['count','until']);
  cap.click();cap.click();assert.equal(cap.reloads,1);assert.equal(cap.prevented,2);
});
test('404 or unavailable storage never loops; manual remains available and does not clear unrelated state',async()=>{
  for(const config of [{httpStatus:404},{storageFails:true}]){
    const d=await recoveryDocument(config);d.advance(60000);assert.equal(d.reloads,0);assert.equal(d.timers,0);
    d.click();assert.equal(d.reloads,1);
  }
  const shared=new Map();
  const normal=await recoveryDocument({storage:shared});normal.advance(2000);
  const review=await recoveryDocument({storage:shared,path:'/__lusorae_review/app/entrar'});review.advance(2000);
  assert.deepEqual([...shared.keys()].sort(),['lusorae-review:network-recovery-v1','lusorae:network-recovery-v1']);
});
