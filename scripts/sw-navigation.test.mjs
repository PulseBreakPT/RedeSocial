import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
function worker(fetch, {scope = 'https://lusorae.pt/', oldCaches = [], cached, cacheFailure} = {}) {
  const handlers = {}, calls = {fetch: [], cache: [], put: [], add: [], delete: []};
  const cache = {match: async () => {if(cacheFailure==='match')throw new Error('cache read failed');return cached;}, put: async (...entry) => {calls.put.push(entry);if(cacheFailure==='put')throw new DOMException('storage quota','QuotaExceededError');},
    add: async path => calls.add.push(path), keys: async () => [], delete: async () => {}};
  const caches = {open: async name => {calls.cache.push(name); if(cacheFailure==='open')throw new Error('cache unavailable');return cache;},
    keys: async () => oldCaches, delete: async name => {calls.delete.push(name); return true;}};
  const self = {registration: {scope}, addEventListener: (name, handler) => handlers[name] = handler,
    skipWaiting: async () => {}, clients: {claim: async () => {}}};
  runInNewContext(source, {URL, Response, self, location: {origin: new URL(scope).origin}, caches,
    fetch: async (...args) => {calls.fetch.push(args);return fetch(...args);}});
  return {calls, navigate(path = 'entrar', {method = 'GET', mode = 'navigate', url} = {}) {
    let result;
    handlers.fetch({request: {url: url ?? new URL(path, scope).href, method, mode},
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
  assert.doesNotMatch(html, /private error detail|<script|<form/);
  assert.equal(w.calls.cache.length, 0);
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
  const w=worker(async()=>Response.json(['assets/test.js','entrar','api/private','media/private','../bad.css','fonts/test.woff2']));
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
