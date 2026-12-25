// Demonstração sem servidor: o mesmo motor, a correr aqui, com os dados em IndexedDB e gente inventada a responder.
import { copies, type Shelf } from '../../core/copias';
import { accessOf, watchOf, authCall, closeSessions, createVault, purge, sessionOf, type AuthEnv, type Vault } from '../../core/auth';
import { react } from '../../core/demo/bots';
import { ONLINE, party, seedWorld, welcome } from '../../core/demo/seed';
import { halt } from '../../core/site';
import type { Copy, Ctx, Env } from '../../core/ctx';
import { madeByAi, sniff } from '../../core/files';
import { call, Fault, type Live, type MediaRow } from '../../core/index';
import { modern } from '../../core/antigo';
import { createDb, tableOf } from '../../core/store';
import { newId } from '../../core/text';
import { patrol, tick } from '../../core/tick';
import type { forecaster } from '../../core/weather';
import { openIdb, type Idb } from '../lib/idb';
import { toast } from '../ui/toast';
import type { Backend } from './backend';

const TOKENS = 'largo:contas', SKY = 'largo:tempo', VERSION = '3', MAX = 60 * 1024 * 1024;
const keep = { get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegação privada: vale só nesta visita */ } } };
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))), un = (s: string) => Uint8Array.from(atob(s), (k) => k.charCodeAt(0));
const derive = async (p: string, salt: Uint8Array<ArrayBuffer>) => b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 150_000 }, await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveBits']), 256));
const testing = import.meta.env.MODE === 'test';

export async function demo(): Promise<Backend> {
  // ---------- dados ----------
  let store: Idb | undefined; const memory = new Map<string, Blob>(), urls = new Map<string, string>(); let queue: { table: string; id: string; row: unknown }[] = [], timer = 0;
  const bus = typeof BroadcastChannel === 'undefined' || testing ? undefined : new BroadcastChannel('largo'), ears = new Set<(e: Live) => void>();
  const flush = async () => { timer = 0; const list = queue; queue = []; if (!list.length) return; bus?.postMessage({ rows: list }); await store?.write('linhas', list.map((c) => [`${c.table}/${c.id}`, c.row])).catch(() => toast('O navegador não nos deixou guardar os dados desta demonstração.')); };
  const wrote = (table: string, id: string, row: unknown) => { queue.push({ table, id, row }); timer ||= window.setTimeout(() => void flush(), 30); };
  const db = createDb(wrote), vault: Vault = createVault(wrote);
  const into = (key: string) => (key.startsWith('s_') ? (vault as never as Record<string, unknown>)[key.slice(2)] : tableOf(db, key)) as { load(r: unknown): void; forget(id: string): void } | undefined;
  if (typeof indexedDB !== 'undefined' && !testing) try { store = await openIdb('largo', ['linhas', 'ficheiros']); if (await store.get('linhas', 'versao') !== VERSION) { await store.clear('linhas'); await store.clear('ficheiros'); await store.write('linhas', [['versao', VERSION]]); } else for (const [k, row] of await store.all<unknown>('linhas')) if (k !== 'versao') { const table = k.slice(0, k.indexOf('/')), now = modern(table, row); if (now) into(table)?.load(now); } } catch { store = undefined; }

  // ---------- motor ----------
  let tokens = keep.get(TOKENS).split('.').filter(Boolean); const mine = async () => (await sessionOf(vault, tokens[0], Date.now()))?.user ?? '', tell = (e: Live) => ears.forEach((f) => f(e));
  let me = await mine(), sky: ReturnType<typeof forecaster> | undefined;
  const spare = new Map<string, unknown>(), cop = { get: async <T>(k: string) => (store ? store.get<T>('ficheiros', k) : spare.get(k) as T | undefined), put: async (k: string, v: unknown) => { if (store) await store.write('ficheiros', [[k, v]]); else if (v === null) spare.delete(k); else spare.set(k, v); } }, IDX = 'copias', read = async () => await cop.get<Copy[]>(IDX) ?? [];
  const shelf: Shelf = { list: read, async put(c, b) { await cop.put(c.id, b); await cop.put(IDX, [...await read(), c]); }, get: (i) => cop.get(i), async note(c) { await cop.put(IDX, (await read()).map((k) => (k.id === c.id ? c : k))); }, async drop(i) { await cop.put(i, null); await cop.put(IDX, (await read()).filter((k) => k.id !== i)); } };
  const env: Env = {
    online: (u) => ONLINE.has(u) || u === me, limits: false, push: () => {}, after: (ms, fn) => { if (!testing) setTimeout(fn, ms); },
    emit: (to, e) => { if (to.includes(me)) tell(e); bus?.postMessage({ to, e }); },
    closeAccount: (u) => { purge(vault, u); }, signOut: (u) => closeSessions(vault, u).length, access: (u) => accessOf(vault, u),
    signOutOne: (s) => { const on = vault.sessions.has(s); vault.sessions.del(s); return on; }, watch: (team) => watchOf(vault, team), copies: copies(db, vault, shelf, () => ctx('sistema')),
    inspect: async (i) => { const b = store ? await store.get<Blob>('ficheiros', i) : memory.get(i); return b && { ...sniff(new Uint8Array(await b.slice(0, 64).arrayBuffer()), b.type), size: b.size }; },
    probe: async () => { const at = performance.now(), ok = await (async () => { try { await cop.put('sonda', 1); await cop.put('sonda', null); return true; } catch { return false; } })(); return [{ name: 'Dados deste navegador', ok: ok && !!store, ms: Math.round((performance.now() - at) * 10) / 10, note: store ? 'IndexedDB' : 'só em memória' }, { name: 'Fila de gravação', ok: queue.length < 500, ms: 0, note: `${queue.length} à espera` }, { name: 'Email', ok: false, ms: 0, note: 'não existe na demonstração' }]; },
    status: () => ({ kind: 'demonstração', since: performance.timeOrigin, store: store ? 'IndexedDB, neste navegador' : 'Só em memória', queue: queue.length, services: [['Email', false], ['SMS', false], ['Notificações push', false], ['Ajuda com IA', false], ['Tempo que faz', true]] }),
    ...(!testing && { weather: async (city, now, on) => (sky ??= (await import('../../core/weather')).forecaster({ keep: { get: () => keep.get(SKY), set: (v) => keep.set(SKY, v) } }))(city, now, on) }),
    dropMedia: (ids) => { for (const i of ids) { memory.delete(i); const u = urls.get(i); if (u) URL.revokeObjectURL(u); urls.delete(i); } void store?.write('ficheiros', ids.map((i) => [i, null])); },
  };
  const ctx = (who = me): Ctx => ({ db, env, me: who, now: Date.now() });
  if (!db.users.size) seedWorld(ctx('')); party(ctx('')); await flush();
  bus?.addEventListener('message', (m: MessageEvent<{ rows?: typeof queue; to?: string[]; e?: Live }>) => { const { rows, to, e } = m.data; if (rows) { for (const r of rows) { const t = into(r.table); if (r.row === null) t?.forget(r.id); else { const k = modern(r.table, r.row); if (k) t?.load(k); } } } if (e && to?.includes(me)) tell(e); });
  // Só um separador faz passar o tempo.
  const loop = () => { setInterval(() => { tick(ctx('sistema')); void patrol(ctx('sistema')); }, 15_000); return new Promise(() => {}); }; if (!testing) { if (navigator.locks) void navigator.locks.request('largo:tempo', loop); else void loop(); }

  const enter = (): AuthEnv => ({
    x: ctx(), vault, tokens, set(t) { tokens = t; keep.set(TOKENS, t.join('.')); }, ua: navigator.userAgent, ip: 'este aparelho', origin: location.origin, site: 'Largo',
    methods: { server: false, email: true, sms: true, google: false, apple: false, passkeys: 'PublicKeyCredential' in window, ai: false, ice: [{ urls: 'stun:stun.l.google.com:19302' }], maxUpload: MAX },
    hash: async (p) => { const s = crypto.getRandomValues(new Uint8Array(16)); return `${b64(s)}$${await derive(p, s)}`; }, verify: async (p, h) => { const [s = '', k] = h.split('$'); return await derive(p, un(s)) === k; },
    // Aqui não sai email nenhum: mostra-se o que a mensagem diria.
    deliver: async (to, _s, body) => { const code = /Código: (\d+)/.exec(body)?.[1]; if (code) setTimeout(() => toast(`Demonstração: o código enviado para ${to} é ${code}`, { long: true }), 300); },
    hit: () => {}, closed: () => {}, passkeys: () => import('../../core/passkeys'),
  });
  const pause = () => (testing ? undefined : new Promise((r) => setTimeout(r, 40 + Math.random() * 60)));
  return {
    async rpc(name, input) { await pause(); const x = ctx(), out = await call(x, name, input); react(x, me, name, (input ?? {}) as Record<string, unknown>, out, keep); return structuredClone(out); },
    async auth(name, input) { await pause(); const a = enter(), out = await authCall(a, name, input), now = await mine(); if (now !== me) { me = now; if (name === 'register') welcome(ctx(), me); } await flush(); return out; },
    async upload(file, info) {
      if (!me) throw new Fault('Entra na tua conta para continuares.', 'entrar'); halt(ctx(), 'ficheiros'); if (file.size > MAX) throw new Fault('Na demonstração os ficheiros vão até 60 MB.');
      const head = new Uint8Array(await file.slice(0, 4_000_000).arrayBuffer()), t = sniff(head, file.type), id = newId('md'); if (store) await store.write('ficheiros', [[id, file]]).catch(() => { throw new Fault('O navegador não tem espaço para este ficheiro.'); }); else memory.set(id, file);
      const row: MediaRow = { id, owner: me, kind: info.asFile ? 'ficheiro' : t.kind, mime: t.mime, name: (info.name ?? 'ficheiro').slice(0, 120), size: file.size, at: Date.now(), ...(info.w && { w: info.w }), ...(info.h && { h: info.h }), ...(info.dur && { dur: info.dur }), ...((info.ai || madeByAi(head)) && { ai: true }) }; db.media.put(row); info.onProgress?.(1); return row;
    },
    url(id) { const u = urls.get(id); if (u) return u; const make = (b?: Blob) => { if (!b) return; const n = urls.get(id) ?? URL.createObjectURL(b.type ? b : new Blob([b], { type: db.media.get(id)?.mime ?? '' })); urls.set(id, n); return n; }; return store ? store.get<Blob>('ficheiros', id).then(make) : Promise.resolve(make(memory.get(id))); },
    listen(on, connected) { ears.add(on); connected(true); return () => ears.delete(on); },
  };
}
