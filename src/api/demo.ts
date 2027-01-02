import { peekMedia } from '../../core/porta';
import { canReadMedia } from '../../core/mediaAccess';
import { effectiveUpload } from '../../core/adminConfig';
// Demonstração sem servidor: o mesmo motor, a correr aqui, com os dados em IndexedDB e gente inventada a responder.
import { accessOf, authCall, closeSessions, createVault, purge, sessionOf, type AuthEnv, type Vault } from '../../core/auth';
import { PHOTOS } from './demoPhotos';
import { ONLINE, party, seedWorld, welcome } from '../../core/demo/seed';
import { halt } from '../../core/site';
import type { Ctx, Env } from '../../core/ctx';
import { madeByAi, sniff } from '../../core/files';
import { sharedMediaName } from '../../core/mediaName';
import { isTable } from '../../core/board';
import { hasTables } from '../../core/games';
import { addOps, call, Fault, knows } from '../../core/motor';
import type { Live, MediaRow } from '../../core/types';
import { modern } from '../../core/antigo';
import { createDb, tableOf } from '../../core/store';
import { newId } from '../../core/text';
import { tick } from '../../core/tick';
import type { forecaster } from '../../core/weather';
import { openIdb, type Idb } from '../lib/idb';
import { toast } from '../ui/toast';
import type { Backend } from './backend';

const TOKENS = 'largo:contas', SKY = 'largo:tempo', VERSION = '3', MAX = 60 * 1024 * 1024;
/** Os gestos a que a gente inventada responde. Quem só lê não descarrega as respostas dela. */
const ANSWERED = new Set(['setFriend', 'publish', 'startGame', 'playGame', 'guessWord', 'planCall', 'enterCallLink', 'wave', 'setNote', 'comment', 'putKey', 'sendMessage', 'reactStory', 'follow', 'startRoom', 'joinGroup', 'inviteToGroup', 'inviteToEvent', 'askGuard']);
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
  const env: Env = {
    online: (u) => ONLINE.has(u) || u === me, limits: false, push: () => {}, after: (ms, fn) => { if (!testing) setTimeout(fn, ms); },
    emit: (to, e) => { if (to.includes(me)) tell(e); bus?.postMessage({ to, e }); },
    closeAccount: (u) => { purge(vault, u); }, signOut: (u) => closeSessions(vault, u).length, access: (u) => accessOf(vault, u),
    status: () => ({ kind: 'demonstração', since: performance.timeOrigin, store: store ? 'IndexedDB, neste navegador' : 'Só em memória', queue: queue.length, services: [['Email', false], ['SMS', false], ['Notificações push', false], ['Ajuda com IA', false], ['Tempo que faz', true]] }),
    ...(!testing && { weather: async (city, now, on) => (sky ??= (await import('../../core/weather')).forecaster({ keep: { get: () => keep.get(SKY), set: (v) => keep.set(SKY, v) } }))(city, now, on) }),
    dropMedia: (ids) => { for (const i of ids) { memory.delete(i); const u = urls.get(i); if (u) URL.revokeObjectURL(u); urls.delete(i); } void store?.write('ficheiros', ids.map((i) => [i, null])); },
  };
  const ctx = (who = me): Ctx => ({ db, env, me: who, now: Date.now() });
  if (!db.users.size) seedWorld(ctx('')); party(ctx('')); await flush();
  bus?.addEventListener('message', (m: MessageEvent<{ rows?: typeof queue; to?: string[]; e?: Live }>) => { const { rows, to, e } = m.data; if (rows) { for (const r of rows) { const t = into(r.table); if (r.row === null) t?.forget(r.id); else { const k = modern(r.table, r.row); if (k) t?.load(k); } } } if (e && to?.includes(me)) tell(e); });
  // Só um separador faz passar o tempo.
  const loop = () => { setInterval(() => tick(ctx('sistema')), 15_000); return new Promise(() => {}); }; if (!testing) { if (navigator.locks) void navigator.locks.request('largo:tempo', loop); else void loop(); }

  const enter = (): AuthEnv => ({
    x: ctx(), vault, tokens, set(t) { tokens = t; keep.set(TOKENS, t.join('.')); }, ua: navigator.userAgent, ip: 'este aparelho', origin: location.origin, site: 'Lusorae',
    methods: { server: false, email: true, sms: true, google: false, apple: false, passkeys: 'PublicKeyCredential' in window, ai: false, ice: [{ urls: 'stun:stun.l.google.com:19302' }], maxUpload: effectiveUpload(ctx(),MAX) },
    hash: async (p) => { const s = crypto.getRandomValues(new Uint8Array(16)); return `${b64(s)}$${await derive(p, s)}`; }, verify: async (p, h) => { const [s = '', k] = h.split('$'); return await derive(p, un(s)) === k; },
    // Aqui não sai email nenhum: mostra-se o que a mensagem diria.
    deliver: async (to, _s, body) => { const code = /Código: (\d+)/.exec(body)?.[1]; if (code) setTimeout(() => toast(`Demonstração: o código enviado para ${to} é ${code}`, { long: true }), 300); },
    hit: () => {}, closed: () => {}, passkeys: () => import('../../core/passkeys'),
  });
  // O que pouca gente usa vem num ficheiro à parte; os jogos de mesa também, com quem lá joga.
  const rare = async () => { const [m] = await Promise.all([import('../../core/raro'), import('../../core/demo/mesa')]); addOps(m.rare); };
  const fetchOps = async (name: string) => { if (!knows(name) || (name === 'startGame' && !hasTables())) await rare(); if (!knows(name)) addOps((await import('../../core/tarde')).late); };
  if (db.messages.all().some((m) => m.game && isTable(m.game.kind))) await rare();
  // O mapa das terras também diz quem mora ao lado: chega quando alguém pergunta pela terra.
  let towns: Promise<unknown> | undefined;
  const pause = () => (testing ? undefined : new Promise((r) => setTimeout(r, 40 + Math.random() * 60)));
  const file = (id: string): string | Promise<string | undefined> => { const u = urls.get(id) ?? PHOTOS[id.replace(/-album$/, '')]; if (u) return u; const make = (b?: Blob) => { if (!b) return; const n = urls.get(id) ?? URL.createObjectURL(b.type ? b : new Blob([b], { type: db.media.get(id)?.mime ?? '' })); urls.set(id, n); return n; }; return store ? store.get<Blob>('ficheiros', id).then(make) : Promise.resolve(make(memory.get(id))); };
  return {
    async rpc(name, input) { if (name === 'getNear' || (name === 'getFeed' && /"perto:/.test(JSON.stringify(input)))) await (towns ??= import('../../core/weather').catch(() => { towns = undefined; })); await pause(); await fetchOps(name); const x = ctx(), out = await call(x, name, input); if (ANSWERED.has(name)) await import('../../core/demo/bots').then((m) => m.react(x, me, name, (input ?? {}) as Record<string, unknown>, out, keep), () => { /* sem rede fica só sem resposta */ }); return structuredClone(out); },
    async auth(name, input) { await pause(); const a = enter(), out = await authCall(a, name, input), now = await mine(); if (now !== me) { me = now; if (name === 'register') welcome(ctx(), me); } await flush(); return out; },
    async upload(file, info) {
      if (!me) throw new Fault('Entra na tua conta para continuares.', 'entrar'); halt(ctx(), 'ficheiros'); const cap=effectiveUpload(ctx(),MAX); if(file.size>cap)throw new Fault(`Na demonstração os ficheiros vão até ${Math.floor(cap/1048576)} MB.`);
      const head = new Uint8Array(await file.slice(0, 4_000_000).arrayBuffer()), t = sniff(head, file.type), id = newId('md'); if (store) await store.write('ficheiros', [[id, file]]).catch(() => { throw new Fault('O navegador não tem espaço para este ficheiro.'); }); else memory.set(id, file);
      const row: MediaRow = { id, owner: me, kind: info.asFile ? 'ficheiro' : t.kind, mime: t.mime, name: sharedMediaName(info.asFile?'ficheiro':t.kind,info.name,t.mime), size: file.size, at: Date.now(), ...(info.w && { w: info.w }), ...(info.h && { h: info.h }), ...(info.dur && { dur: info.dur }), ...((info.ai || madeByAi(head)) && { ai: true }) }; db.media.put(row); info.onProgress?.(1); return row;
    },
    url(id) { if(!canReadMedia(ctx(),id)){const old=urls.get(id);if(old)URL.revokeObjectURL(old);urls.delete(id);return Promise.resolve(undefined);} return file(id); },
    async peekUrl(id, token) { return peekMedia(ctx(''), vault, token, id, me || undefined) ? file(id) : undefined; },
    listen(on, connected) { ears.add(on); connected(true); return () => ears.delete(on); },
  };
}
