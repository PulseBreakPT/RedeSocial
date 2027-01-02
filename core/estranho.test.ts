import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { Ctx } from './ctx';
import { call, Fault, ops } from './index';
import { createUser } from './people';
import { createDb } from './store';
import type { Check } from './schema';

// Uma pessoa sem ligação a ninguém experimenta todas as operações com os números das coisas privadas de outra.
// Nada do que é privado pode aparecer numa resposta, nem mudar.
const NOW = Date.UTC(2026, 11, 28, 12), DAY = 864e5, MARK = 'SEGREDO-DA-VITIMA';
const quiet = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
const WORDS = [...new Set(readdirSync('core').filter((f) => f.endsWith('.ts') && !f.includes('.test.')).flatMap((f) => [...readFileSync(join('core', f), 'utf8').matchAll(/one\(([^()]*)\)/g)].flatMap((m) => [...m[1]!.matchAll(/'([^']{1,24})'/g)].map((k) => k[1]!))))];

/** Descobre um pedido válido, campo a campo, pelas queixas do próprio validador. */
function solve(check: Check<unknown>, target: string): { ok: boolean; input?: unknown } {
  const keys: string[] = [], got: Record<string, unknown> = {};
  const wide = [target, [target], 1, NOW + DAY, true, 'texto de teste', '2026-12-30', '#112233', 'https://exemplo.pt', [], {}, [{ id: target, kind: 'foto' }], { id: target, kind: 'foto' }, ...WORDS];
  // As chaves opcionais também levam o número alheio, se o campo o aceitar.
  try { check(new Proxy({}, { get: (_t, k) => { if (typeof k === 'string' && !keys.includes(k)) keys.push(k); return undefined; } }), 'pedido'); } catch { /* pára no primeiro em falta */ }
  const failsAt = (v: Record<string, unknown>) => { try { check(v, 'pedido'); return ''; } catch (e) { return (e as { campo?: string }).campo?.split(' ')[0] ?? /«([^» ]+)/.exec((e as Error).message)?.[1] ?? '?'; } };
  for (let n = 0; n < 40; n++) {
    const at = failsAt(got); if (!at) break; if (at === '?' || at === 'pedido' || got[at] !== undefined) return { ok: false };
    const ok = wide.find((v) => failsAt({ ...got, [at]: v }) !== at); if (ok === undefined) return { ok: false }; got[at] = ok;
  }
  if (failsAt(got)) return { ok: false };
  try { check(new Proxy(got, { get: (t, k) => { if (typeof k === 'string' && !keys.includes(k)) keys.push(k); return t[k as string]; } }), 'pedido'); } catch { /* já se sabe que passa */ }
  for (const k of keys) if (got[k] === undefined && !failsAt({ ...got, [k]: target })) got[k] = target;
  return { ok: true, input: Object.keys(got).length ? got : undefined };
}

async function world() {
  const db = createDb(); let time = NOW;
  const ctx = (me: string): Ctx => ({ db, env: quiet, me, now: time++ });
  for (const id of ['vitima', 'amiga', 'estranho']) createUser(ctx(''), { name: id, handle: id, id, birth: '1990-01-01' });
  const as = (me: string, name: string, i?: unknown) => call(ctx(me), name, i) as Promise<{ id: string }>;
  await as('vitima', 'setFriend', { who: 'amiga', on: true }); await as('amiga', 'setFriend', { who: 'vitima', on: true });
  const file = (id: string) => { db.media.put({ id, owner: 'vitima', kind: 'foto', mime: 'image/png', name: `${MARK}.png`, size: 10, at: NOW }); return { id, kind: 'foto' }; };
  const post = await as('vitima', 'publish', { text: MARK, audience: 'eu', media: [file('md-post')] });
  const shared = await as('vitima', 'publish', { text: MARK, audience: 'amigos', media: [] });
  const said = await as('amiga', 'comment', { post: shared.id, text: MARK });
  const chat = await as('vitima', 'openChat', { who: 'amiga' });
  const message = await as('vitima', 'sendMessage', { chat: chat.id, text: MARK });
  const group = await as('vitima', 'createGroup', { name: MARK, about: MARK, topic: 'outro', privacy: 'secreto', tone: 0, rules: [], askJoin: false, askPost: false });
  const event = await as('vitima', 'saveEvent', { name: MARK, about: MARK, at: NOW + 5 * DAY, place: MARK, audience: 'convidados', tone: 0 });
  const album = await as('vitima', 'saveAlbum', { name: MARK, about: MARK });
  const capsule = await as('vitima', 'saveCapsule', { title: MARK, open: NOW + 30 * DAY, with: ['amiga'], text: MARK, media: [] });
  const story = await as('vitima', 'addStory', { text: MARK, tone: 0, audience: 'amigos', stickers: [] });
  const help = await as('vitima', 'openHelpRequest', { kind: 'support', category: 'conta', title: MARK, body: MARK });
  const targets = { post, shared, said, chat, message, group, event, album, capsule, story, help, media: { id: 'md-post' }, vitima: { id: 'vitima' } };
  return { db, as, targets: Object.entries(targets).map(([k, v]) => [k, v?.id] as const) };
}
const PRIVATE = ['posts', 'comments', 'chats', 'chatMembers', 'messages', 'groups', 'events', 'albums', 'capsules', 'stories', 'opsRecords', 'media'] as const;

/** Corre todas as operações como `me`, cada uma num mundo novo, para um passo não abrir nem fechar caminho ao seguinte. */
async function sweep(me: string) {
  const leaks: string[] = [], changed: string[] = [], broke: string[] = [], blind: string[] = [], reached = new Set<string>();
  for (const [name, op] of Object.entries(ops) as [string, { check: Check<unknown>; write?: boolean }][]) {
    const w = await world(), hers = () => { const out: Record<string, string> = {}; for (const t of PRIVATE) for (const r of (w.db[t] as unknown as { all(): { id: string }[] }).all()) { const s = JSON.stringify(r); if (s.includes(MARK)) out[`${t}:${r.id}`] = s; } return out; };
    for (const [kind, target] of w.targets) {
      expect(target, kind).toBeTruthy();
      const { ok, input } = solve(op.check, target!); if (!ok) { blind.push(name); break; }
      const before = hers(); let out: unknown;
      try { out = await w.as(me, name, input); reached.add(name); } catch (e) { if (!(e instanceof Fault)) broke.push(`${name} ${kind}: ${(e as Error).message}`); else if (e.message.includes(MARK)) leaks.push(`${name} (${kind}, erro)`); }
      if (JSON.stringify(out ?? null).includes(MARK)) leaks.push(`${name} (${kind})`);
      if (op.write) { const after = hers(); for (const k in before) if (after[k] !== before[k]) changed.push(`${name} (${kind}): ${k.split(':')[0]}`); }
      if (!w.db.users.get(me) || w.db.users.get(me)!.status !== 'ativa') break;
    }
  }
  return { leaks, changed, broke, blind, reached: [...reached] };
}
it('um estranho não lê nem muda nada privado, em nenhuma operação', async () => {
  const r = await sweep('estranho');
  if (process.env.VER) (await import('node:fs')).writeFileSync(process.env.VER, JSON.stringify(r, null, 1));
  expect(r.leaks).toEqual([]); expect(r.changed).toEqual([]);
  // As que exigem dados que o varrimento não sabe inventar. Uma operação nova que caia aqui pede um teste próprio.
  expect(r.blind.length).toBeLessThanOrEqual(13);
}, 60_000);
it('o mesmo varrimento apita quando quem pede pode mesmo ver', async () => {
  const r = await sweep('vitima');
  if (process.env.VER) (await import('node:fs')).writeFileSync(`${process.env.VER}v`, JSON.stringify(r, null, 1));
  for (const n of ['getPost', 'getComments', 'getChat', 'getEvent', 'getMyHelpRequests']) expect(r.leaks.some((l) => l.startsWith(n)), n).toBe(true); expect(r.changed.length).toBeGreaterThan(10);
}, 60_000);
