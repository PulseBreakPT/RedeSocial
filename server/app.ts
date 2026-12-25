// O servidor: um processo que atende pedidos, mantém as ligações abertas e entrega o site.
import { modern } from '../core/antigo';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, relative } from 'node:path';
import { Readable } from 'node:stream';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { config as limitsNow } from '../core/cargos';
import { copies } from '../core/copias';
import { accessOf, watchOf, authCall, closeSessions, createVault, digest, external, purge, sessionOf, sweepVault, token, type AuthEnv, type Methods } from '../core/auth';
import { as, changed, friendIds, type Ctx, type Env } from '../core/ctx';
import { madeByAi, sniff } from '../core/files';
import { call, Fault } from '../core/index';
import { halt } from '../core/site';
import { dropFromRooms } from '../core/rooms';
import { createDb, tableOf } from '../core/store';
import { MIN, newId } from '../core/text';
import { patrol, tick } from '../core/tick';
import type { Config } from './config';
import * as ext from './services';
import { shelf } from './copias';
import { disk, postgres, sqlite, type Change } from './storage';
import { forecaster } from '../core/weather';

const STATUS = { invalido: 400, entrar: 401, proibido: 403, nada: 404, limite: 429, conflito: 409 } as const;
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.ico': 'image/x-icon' };

export async function start(cfg: Config, services: Partial<Pick<typeof ext, 'preview'>> & { deliver?: AuthEnv['deliver']; ai?: Env['ai']; weather?: Env['weather'] } = {}) {
  // ---------- dados ----------
  let queue: Change[] = [], busy: Promise<void> | undefined, closed = false;
  const wrote = (table: string, id: string, row: unknown) => { queue.push({ table, id, json: row === null ? null : JSON.stringify(row) }); };
  const pg = cfg.database ? await postgres(cfg) : undefined, store = pg?.store ?? await sqlite(cfg.dir), files = pg && cfg.mediaInDb ? pg.files : disk(cfg.media), db = createDb(wrote), vault = createVault(wrote);
  await store.load((t, row) => { const table = t.startsWith('s_') ? (vault as never as Record<string, { load(r: unknown): void }>)[t.slice(2)] : tableOf(db, t); const k = table && modern(t, row); if (k) table.load(k as never); });
  /** Se a gravação falhar o processo termina: mais vale reiniciar com o que está gravado do que responder com dados que se vão perder. */
  const settle = async (): Promise<void> => { while (!closed && (queue.length || busy)) { if (busy) { await busy; continue; } const list = queue; queue = []; busy = store.save(list).catch((e) => { console.error('falha ao gravar', e); process.exit(1); }).finally(() => { busy = undefined; }); await busy; } };

  // ---------- pessoas ligadas ----------
  const live = new Map<string, Set<WebSocket>>(), bySession = new Map<string, Set<WebSocket>>(), gone = new Map<string, NodeJS.Timeout>();
  const deliver = services.deliver ?? ext.deliverer(cfg), push = ext.pusher(cfg, vault), ai = services.ai ?? ext.brain(cfg), mailed = new Map<string, number>();
  const env: Env = {
    online: (u) => live.has(u), limits: cfg.limits, preview: services.preview ?? ext.preview,
    // O servidor pede por toda a gente: quem dá o tempo não chega a ver o endereço de ninguém.
    weather: services.weather ?? forecaster({ agent: `${cfg.site.replace(/[^\x20-\x7e]/g, '')}/1.0 (+${cfg.url})` }), ...(ai && { ai }), after: (ms, fn) => { setTimeout(() => { fn(); void settle(); }, ms).unref(); },
    emit(to, e) { const m = JSON.stringify(e); for (const u of to) for (const s of live.get(u) ?? []) if (s.bufferedAmount < 2_000_000) s.send(m); },
    push(user, n) { if (live.has(user)) return; void push.send(user, n); const u = db.users.get(user), c = vault.creds.get(user), key = `${user}:${n.tag}`, now = Date.now(); if (u?.settings.email && c?.email && c.emailOk && (cfg.smtp || services.deliver) && (mailed.get(key) ?? 0) < now - 6 * 36e5) { if (mailed.size > 50_000) mailed.clear(); mailed.set(key, now); void deliver(c.email, n.title, `${n.text}\n\n${cfg.url}${n.href}\n\nPara deixares de receber estes emails: ${cfg.url}/definicoes/avisos`).catch(() => {}); } },
    ...((cfg.smtp || services.deliver) && { write: (to: string, subject: string, text: string) => { void deliver(to, `${subject} · ${cfg.site}`, text).catch((e: Error) => console.error('email', e.message)); } }),
    dropMedia(ids) { if (ids.length) void files.drop(ids).catch((e) => console.error('apagar ficheiros', e)); },
    closeAccount(u) { for (const s of purge(vault, u)) for (const w of bySession.get(s) ?? []) w.close(4001); },
    signOut(u) { const out = closeSessions(vault, u); for (const s of out) for (const w of bySession.get(s) ?? []) w.close(4001); return out.length; }, access: (u) => accessOf(vault, u),
    signOutOne(id) { if (!vault.sessions.has(id)) return false; vault.sessions.del(id); for (const w of bySession.get(id) ?? []) w.close(4001); return true; }, watch: (team) => watchOf(vault, team),
    async inspect(id) { const size = await files.size(id); if (size === undefined) return; const parts: Buffer[] = []; for await (const b of files.get(id, 0, Math.min(size, 64) - 1)) parts.push(b as Buffer); return { ...sniff(Buffer.concat(parts), db.media.get(id)?.mime), size }; },
    async probe() {
      const time = async (name: string, f: () => unknown, note?: string) => { const at = performance.now(); try { await f(); return { name, ok: true, ms: Math.round((performance.now() - at) * 10) / 10, ...(note && { note }) }; } catch (e) { return { name, ok: false, ms: Math.round(performance.now() - at), note: clean((e as Error).message) }; } };
      return [await time('Base de dados', async () => { await store.save([{ table: 'sonda', id: 'sonda', json: '{"id":"sonda"}' }, { table: 'sonda', id: 'sonda', json: null }]); }), await time('Ficheiros', async () => { await files.put('sonda', Readable.from([Buffer.from('ok')]), 10); if (await files.size('sonda') !== 2) throw new Error('o ficheiro não ficou inteiro'); await files.drop(['sonda']); }), await time('Tempo real', () => { if (!wss) throw new Error('parado'); }, `${wss.clients.size} ligações`), await time('Tarefas com hora', () => { if (Date.now() - ticked > 60_000) throw new Error('não correm há mais de um minuto'); }), await time('Fila de gravação', () => { if (queue.length > 5000) throw new Error('está a acumular'); }, `${queue.length} à espera`), { name: 'Email', ok: methods.email, ms: 0, note: methods.email ? 'ligado, não se envia nada no teste' : 'não está ligado' }, { name: 'Notificações push', ok: !!push.key, ms: 0, note: push.key ? 'ligadas' : 'não estão ligadas' }];
    },
    copies: copies(db, vault, shelf(cfg.dir, pg && cfg.mediaInDb ? pg.files : undefined), () => as(ctx(), 'sistema')),
    logs: () => [...faults].reverse(), routes: () => [...paths].map(([name, l]) => { const r = l.filter((k) => k.at > Date.now() - 60 * MIN), s = r.map((k) => k.ms).sort((a, b) => a - b); return { name, n: r.length, bad: r.filter((k) => k.bad).length, ms: Math.round(s.reduce((t, k) => t + k, 0) / (s.length || 1)), p95: Math.round(s[Math.floor(s.length * 0.95)] ?? 0) }; }).filter((r) => r.n),
    status: () => ({ kind: 'servidor', since: Date.now() - process.uptime() * 1000, store: pg ? 'Postgres' : 'SQLite', memory: process.memoryUsage().rss, sockets: [...live.values()].reduce((t, l) => t + l.size, 0), queue: queue.length, minutes: pulse(), services: [['Email', methods.email], ['SMS', methods.sms], ['Notificações push', !!push.key], ['Entrar com Google', methods.google], ['Entrar com Apple', methods.apple], ['Ajuda com IA', !!ai]] }),
  };
  // Quantos pedidos por minuto, quantos falharam do nosso lado e quanto demoraram. Só somas, e só da última hora.
  /** Falhas para a equipa ler: sem moradas, contactos, chaves nem números compridos. */
  const clean = (t: string) => t.split('\n')[0]!.replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[endereço]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '[ip]').replace(/\+?\d[\d ]{7,}\d/g, '[número]').replace(/[\w-]{20,}/g, '[…]').replace(/(\/[\w.-]+){2,}/g, '[caminho]').slice(0, 200), faults: { at: number; where: string; text: string }[] = [], fault = (where: string, e: unknown) => { faults.push({ at: Date.now(), where: where.replace(/[\w-]{20,}|\d{4,}/g, '…').slice(0, 80), text: clean(e instanceof Error ? e.message : String(e)) }); if (faults.length > 200) faults.shift(); };
  const paths = new Map<string, { at: number; ms: number; bad: boolean }[]>(), pathOf = (name: string, ms: number, bad: boolean) => { let l = paths.get(name); if (!l) { if (paths.size > 600) return; paths.set(name, l = []); } l.push({ at: Date.now(), ms, bad }); if (l.length > 300) l.shift(); }; let ticked = Date.now();
  const beats = new Map<number, { n: number; bad: number; ms: number }>(), beatOf = (ms: number, bad: boolean) => { const k = Math.floor(Date.now() / MIN), b = beats.get(k) ?? { n: 0, bad: 0, ms: 0 }; beats.set(k, { n: b.n + 1, bad: b.bad + Number(bad), ms: b.ms + ms }); if (beats.size > 61) for (const o of beats.keys()) if (o < k - 60) beats.delete(o); }, pulse = () => { const k = Math.floor(Date.now() / MIN); return Array.from({ length: 60 }, (_, i) => { const b = beats.get(k - 59 + i); return { n: b?.n ?? 0, bad: b?.bad ?? 0, ms: b ? Math.round(b.ms / b.n) : 0 }; }); };
  const ctx = (me = ''): Ctx => ({ db, env, me, now: Date.now() });
  const top = () => Math.min(cfg.maxUpload, limitsNow(ctx('')).fileMb * 1048576);
  const methods: Methods = { server: true, email: !!cfg.smtp || !!services.deliver, sms: !!cfg.twilio, google: !!cfg.google, apple: !!cfg.apple, passkeys: true, push: push.key, ai: !!ai, ice: cfg.ice, get maxUpload() { return top(); } };
  const hits = new Map<string, number[]>(), hit = (key: string, max: number, per: number) => { if (!cfg.limits) return; const now = Date.now(), l = (hits.get(key) ?? []).filter((t) => t > now - per); if (l.length >= max) throw new Fault('Foram muitas tentativas seguidas. Espera um bocadinho e tenta outra vez.', 'limite'); l.push(now); hits.set(key, l); if (hits.size > 100_000) hits.clear(); };

  // ---------- pedidos ----------
  const secure = cfg.url.startsWith('https://'), NAME = secure ? '__Host-contas' : 'contas', origins = new Set([cfg.url, ...cfg.extraOrigins]);
  const cookies = (q: IncomingMessage) => Object.fromEntries((q.headers.cookie ?? '').split(';').map((c) => { const i = c.indexOf('='); return [c.slice(0, i).trim(), c.slice(i + 1).trim()]; })), tokens = (q: IncomingMessage) => (cookies(q)[NAME] ?? '').split('.').filter((t) => /^[\w-]{20,60}$/.test(t)).slice(0, 6);
  const ipOf = (q: IncomingMessage) => (cfg.trustProxy ? String(q.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() : '') || q.socket.remoteAddress || '';
  const cookie = (r: ServerResponse, value: string) => r.appendHeader('set-cookie', `${value}; Path=/; HttpOnly${secure ? '; Secure' : ''}`), same = (q: IncomingMessage) => { const o = q.headers.origin; return !!o && origins.has(o); };
  const authEnv = (q: IncomingMessage, r: ServerResponse): AuthEnv => ({ x: ctx(), vault, methods, tokens: tokens(q), set: (t) => cookie(r, `${NAME}=${t.join('.')}; Max-Age=${t.length ? 90 * 86400 : 0}; SameSite=Lax`), ua: q.headers['user-agent'] ?? '', ip: ipOf(q), origin: cfg.url, site: cfg.site, ...(cfg.admin && { admin: cfg.admin }), hash: ext.hash, verify: ext.verify, deliver, hit, closed: (l) => l.forEach((s) => bySession.get(s)?.forEach((w) => w.close(4001))), passkeys: () => import('../core/passkeys') });
  const body = async (q: IncomingMessage, max = 512 * 1024) => { const all: Buffer[] = []; let n = 0; for await (const b of q) { n += (b as Buffer).length; if (n > max) throw new Fault('Isso é grande demais para enviar.'); all.push(b as Buffer); } return Buffer.concat(all).toString('utf8'); };
  const json = (r: ServerResponse, status: number, v: unknown) => { r.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(v ?? null)); };
  const go = (r: ServerResponse, to: string) => { r.writeHead(303, { location: to, 'cache-control': 'no-store' }); r.end(); };

  async function api(q: IncomingMessage, r: ServerResponse, path: string, url: URL) {
    const oauth = path.match(/^\/api\/oauth\/(google|apple)(\/volta)?$/); if (oauth) return social(q, r, url, oauth[1] as 'google' | 'apple', !!oauth[2]);
    if (q.method !== 'POST') throw new Fault('Alguma coisa não bateu certo. Atualiza a página.', 'nada'); if (!same(q)) throw new Fault('Pedido de outra origem recusado.', 'proibido');
    const auth = path.match(/^\/api\/auth\/(\w+)$/), rpc = path.match(/^\/api\/rpc\/(\w+)$/);
    if (auth) { const v = await authCall(authEnv(q, r), auth[1]!, JSON.parse(await body(q) || 'null')); await settle(); return json(r, 200, v); }
    const s = await sessionOf(vault, tokens(q)[0], Date.now()); if (!s) throw new Fault('Entra na tua conta para continuares.', 'entrar');
    if (rpc) { const v = await call(ctx(s.user), rpc[1]!, JSON.parse(await body(q) || 'null') ?? undefined); await settle(); return json(r, 200, v); }
    if (path === '/api/media') return upload(q, r, url, s.user); throw new Fault('Alguma coisa não bateu certo. Atualiza a página.', 'nada');
  }
  async function upload(q: IncomingMessage, r: ServerResponse, url: URL, me: string) {
    halt(ctx(me), 'ficheiros'); hit(`ficheiro:${me}`, 60, 10 * MIN); if (Number(q.headers['content-length'] ?? 0) > top()) throw new Fault(`O ficheiro passa os ${Math.round(top() / 1048576)} MB.`); if (db.media.by('owner', me).reduce((t, m) => t + m.size, 0) > cfg.quota) throw new Fault('Já não tens espaço na conta. Apaga publicações com vídeo para continuares.', 'limite');
    // Lê os primeiros bytes para saber o que é, e só depois guarda.
    const it = q[Symbol.asyncIterator](), head: Buffer[] = []; let n = 0; while (n < 1_000_000) { const { value, done } = await it.next(); if (done) break; head.push(value as Buffer); n += (value as Buffer).length; } const first = Buffer.concat(head), num = (k: string, max: number) => { const v = Number(url.searchParams.get(k)); return v > 0 && v <= max ? v : undefined; }; if (!first.length) throw new Fault('O ficheiro está vazio.');
    const id = newId('md'), t = sniff(first, q.headers['content-type'] ?? ''), asFile = url.searchParams.get('ficheiro') === '1', size = await files.put(id, Readable.from((async function* () { yield first; for (;;) { const { value, done } = await it.next(); if (done) return; yield value as Buffer; } })()), cfg.maxUpload).catch((e: Error) => { throw e.message === 'grande' ? new Fault(`O ficheiro passa os ${Math.round(cfg.maxUpload / 1048576)} MB.`) : e; });
    const w = num('w', 20000), h = num('h', 20000), dur = num('dur', 36000), row = db.media.put({ id, owner: me, kind: asFile ? 'ficheiro' : t.kind, mime: t.mime, name: (url.searchParams.get('name') ?? 'ficheiro').replace(/[\\/\0-\x1f"]/g, '_').slice(0, 120), size, at: Date.now(), ...(w && { w }), ...(h && { h }), ...(dur && { dur }), ...((url.searchParams.get('ai') === '1' || madeByAi(first)) && { ai: true }) }); await settle(); json(r, 200, row);
  }
  async function media(q: IncomingMessage, r: ServerResponse, id: string) {
    const m = db.media.get(id), s = await sessionOf(vault, tokens(q)[0], Date.now()); if (!m || !s) { r.writeHead(404); r.end(); return; }
    const base = { 'content-type': m.mime, 'cache-control': 'private, max-age=31536000, immutable', 'accept-ranges': 'bytes', 'content-security-policy': "default-src 'none'; sandbox", ...(m.kind === 'ficheiro' && { 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(m.name)}` }) }, rg = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? '');
    let from = 0, to = m.size - 1; if (rg && (rg[1] || rg[2])) { if (rg[1]) { from = Number(rg[1]); if (rg[2]) to = Math.min(to, Number(rg[2])); } else from = Math.max(0, m.size - Number(rg[2])); if (from > to) { r.writeHead(416, { 'content-range': `bytes */${m.size}` }); r.end(); return; } r.writeHead(206, { ...base, 'content-range': `bytes ${from}-${to}/${m.size}`, 'content-length': to - from + 1 }); } else r.writeHead(200, { ...base, 'content-length': m.size });
    if (q.method === 'HEAD') { r.end(); return; } const st = files.get(id, from, to); st.on('error', () => r.destroy()); r.on('close', () => st.destroy()); st.pipe(r);
  }
  // ---------- entrar com Google ou Apple ----------
  async function social(q: IncomingMessage, r: ServerResponse, url: URL, name: 'google' | 'apple', back: boolean) {
    const p = (ext.providers(cfg) as Record<string, ext.Provider>)[name]; if (!p) throw new Fault('Por aqui ainda não dá para entrar dessa maneira.', 'nada'); const redirect = `${cfg.url}/api/oauth/${name}/volta`, CK = secure ? '__Host-ida' : 'ida';
    if (!back) { const state = token(18), nonce = token(18), verifier = token(48), bind = token(18); vault.codes.put({ id: `ida:${state}`, hash: await digest(bind), until: Date.now() + 10 * MIN, tries: 0, data: JSON.stringify({ nonce, verifier, name }) }); await settle(); cookie(r, `${CK}=${bind}; Max-Age=600; SameSite=${secure && p.form ? 'None' : 'Lax'}`); return go(r, `${p.auth}?${new URLSearchParams({ client_id: p.id, redirect_uri: redirect, response_type: 'code', scope: p.scope, state, nonce, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', ...(p.form && { response_mode: 'form_post' }) })}`); }
    const f = q.method === 'POST' ? new URLSearchParams(await body(q, 20_000)) : url.searchParams, row = vault.codes.get(`ida:${f.get('state')}`), bind = cookies(q)[CK]; if (row) vault.codes.del(row.id); cookie(r, `${CK}=; Max-Age=0`);
    try { if (!row || row.until < Date.now() || !bind || row.hash !== await digest(bind) || !f.get('code')) throw new Error('estado'); const d = JSON.parse(row.data!) as { nonce: string; verifier: string; name: string }; if (d.name !== name) throw new Error('fornecedor'); const who = await ext.exchange(p, f.get('code')!, d.verifier, redirect, d.nonce); let full = who.name; if (!full && f.get('user')) { const n = (JSON.parse(f.get('user')!) as { name?: { firstName?: string; lastName?: string } }).name; full = [n?.firstName, n?.lastName].filter(Boolean).join(' '); } const v = await external(authEnv(q, r), name, who.sub, who.email, full); await settle(); return go(r, 'register' in v ? `/entrar?novo=${v.register}&nome=${encodeURIComponent(v.name ?? '')}` : 'need' in v ? `/entrar?codigo=${v.flow}` : '/'); } catch (e) { console.warn('entrada social', (e as Error).message); return go(r, '/entrar?erro=social'); }
  }

  // ---------- site ----------
  type Asset = { type: string; raw: Buffer; br?: Buffer; gz?: Buffer; tag: string; keep: boolean }; const assets = new Map<string, Asset>();
  const scan = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== '.vite') scan(p); continue; } const type = TYPES[extname(n)] ?? 'application/octet-stream', /** O endereço público só se sabe aqui: a construção deixa a marca %SITE%. */ raw = /\.(html|xml|txt)$/.test(n) ? Buffer.from(readFileSync(p, 'utf8').replaceAll('%SITE%', cfg.url)) : readFileSync(p), text = /text|json|svg|javascript/.test(type); assets.set(`/${relative(cfg.web, p).replaceAll('\\', '/')}`, { type, raw, tag: `"${createHash('sha1').update(raw).digest('base64url')}"`, keep: p.includes(`${join(cfg.web, 'assets')}`), ...(text && raw.length > 900 && { br: brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }), gz: gzipSync(raw) }) }); } }; if (existsSync(cfg.web)) scan(cfg.web);
  const CSP = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; media-src 'self' blob:; connect-src 'self' ${cfg.url.replace(/^http/, 'ws')}; font-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'`;
  function site(q: IncomingMessage, r: ServerResponse, path: string) {
    const own = assets.get(path) ?? assets.get(`${path.replace(/\/+$/, '')}.html`), a = own ?? (/^\/(assets|fonts)\//.test(path) ? undefined : assets.get('/index.html')); if (!a || (q.method !== 'GET' && q.method !== 'HEAD')) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); r.end('Não encontrado'); return; }
    const head: Record<string, string> = { 'content-type': a.type, etag: a.tag, 'cache-control': a.keep ? 'public, max-age=31536000, immutable' : 'no-cache', vary: 'accept-encoding', /** O que pede conta não aparece nos motores de busca. */ ...(!own && path !== '/' && { 'x-robots-tag': 'noindex' }) }; if (q.headers['if-none-match'] === a.tag) { r.writeHead(304, head); r.end(); return; } const ae = String(q.headers['accept-encoding'] ?? ''), out = a.br && /\bbr\b/.test(ae) ? (head['content-encoding'] = 'br', a.br) : a.gz && /\bgzip\b/.test(ae) ? (head['content-encoding'] = 'gzip', a.gz) : a.raw; r.writeHead(200, { ...head, 'content-length': String(out.length) }); r.end(q.method === 'HEAD' ? undefined : out);
  }
  const server = http.createServer((q, r) => {
    const t0 = performance.now(); if (q.url?.startsWith('/api/')) r.on('finish', () => { const ms = performance.now() - t0, bad = r.statusCode >= 500; beatOf(ms, bad); if (r.statusCode !== 404) pathOf(q.url!.split('?')[0]!.replace(/^\/api\/(rpc\/)?/, '').slice(0, 60), ms, bad); });
    void (async () => {
      r.setHeader('content-security-policy', CSP); r.setHeader('x-content-type-options', 'nosniff'); r.setHeader('referrer-policy', 'strict-origin-when-cross-origin'); r.setHeader('permissions-policy', 'camera=(self), microphone=(self), geolocation=(self), display-capture=(), payment=()'); if (secure) r.setHeader('strict-transport-security', 'max-age=31536000');
      const url = new URL(q.url ?? '/', cfg.url), path = decodeURIComponent(url.pathname);
      try { if (path === '/saude') return json(r, 200, { ok: true, pessoas: db.users.size }); if (path.startsWith('/api/')) return await api(q, r, path, url); if (path.startsWith('/media/')) return await media(q, r, path.slice(7)); site(q, r, path); }
      catch (e) { if (r.headersSent) { r.destroy(); return; } const f = e instanceof Fault ? e : e instanceof SyntaxError ? new Fault('Alguma coisa não bateu certo. Tenta outra vez.') : undefined; if (!f) { console.error(q.method, path, e); fault(path, e); } await settle(); json(r, f ? STATUS[f.code] : 500, { error: f?.message ?? 'Algo correu mal do nosso lado, desculpa. Tenta outra vez.', code: f?.code ?? 'servidor' }); }
    })().catch((e) => { console.error(e); r.destroy(); });
  });
  server.requestTimeout = 10 * MIN; server.headersTimeout = 20_000;

  // ---------- tempo real ----------
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }), presence = (u: string) => changed(ctx(u), friendIds(ctx(u), u), 'people', 'chats');
  server.on('upgrade', (q, socket, head) => { void (async () => { const s = q.url?.startsWith('/api/vivo') && same(q) ? await sessionOf(vault, tokens(q)[0], Date.now()) : undefined; if (!s || !db.users.has(s.user)) { socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n'); return; } wss.handleUpgrade(q, socket, head, (w) => connect(w, s.user, s.id)); })().catch(() => socket.destroy()); });
  function connect(w: WebSocket & { alive?: boolean }, me: string, session: string) {
    const fresh = !live.has(me); clearTimeout(gone.get(me)); gone.delete(me); (live.get(me) ?? live.set(me, new Set()).get(me)!).add(w); (bySession.get(session) ?? bySession.set(session, new Set()).get(session)!).add(w); if (fresh) presence(me);
    w.alive = true; w.on('pong', () => { w.alive = true; }); w.on('message', () => { w.alive = true; }); w.on('error', () => w.terminate());
    w.on('close', () => { bySession.get(session)?.delete(w); if (!bySession.get(session)?.size) bySession.delete(session); const l = live.get(me); l?.delete(w); if (l?.size) return; live.delete(me); if (db.users.has(me)) { db.users.patch(me, { seen: Date.now() }); presence(me); } gone.set(me, setTimeout(() => { gone.delete(me); dropFromRooms(ctx(me), me); void settle(); }, 20_000).unref()); void settle(); });
  }
  const beat = setInterval(() => { for (const w of wss.clients as Set<WebSocket & { alive?: boolean }>) { if (w.alive === false) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 25_000), clock = setInterval(() => { ticked = Date.now(); tick(as(ctx(), 'sistema')); void patrol(as(ctx(), 'sistema'))?.then(settle); sweepVault(vault, Date.now()); void settle(); }, 15_000);
  // Ao reiniciar ninguém está em chamada: as que ficaram abertas terminam.
  for (const m of db.roomMembers.all()) dropFromRooms(ctx(m.user), m.user); await settle();
  await new Promise<void>((ok, no) => { server.once('error', no); server.listen(cfg.port, () => ok()); });
  return { db, vault, settle, port: (server.address() as { port: number }).port, async stop() { clearInterval(beat); clearInterval(clock); gone.forEach((t) => clearTimeout(t)); await Promise.all([...wss.clients].map((c) => new Promise<void>((ok) => { c.once('close', () => ok()); c.close(1012); setTimeout(() => c.terminate(), 300).unref(); }))); server.closeAllConnections(); await new Promise((ok) => server.close(ok)); await settle(); closed = true; await store.close(); } };
}
