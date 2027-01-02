import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, Fault, ops, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';
import type { Live } from './types';

const SEGREDO = 'almofariz-de-teste';
function world() {
  const db = createDb(), sent: { to: string[]; e: Live }[] = [], pushed: { to: string; text: string }[] = []; let now = new Date(2026, 11, 1, 12).getTime();
  const env: Env = { online: (u) => u !== 'gil', emit: (to, e) => { sent.push({ to, e }); }, push: (to, n) => { pushed.push({ to, text: n.text }); }, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  for (const id of ['ana', 'rui', 'eva', 'gil']) createUser(ctx(''), { name: id, handle: id, id, birth: '1990-05-05' });
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const media = (who: string, id: string) => { db.media.put({ id, owner: who, kind: 'foto', mime: 'image/webp', name: '', size: 10, at: now }); return { id, kind: 'foto' as const, w: 10, h: 10 }; };
  return { db, as, sent, pushed, befriend, media, now: () => now, pass: (ms: number) => { now += ms; }, tick: () => tick(ctx('')) };
}
type World = ReturnType<typeof world>;
/** Tudo o que esta pessoa consegue ler, operação a operação, com os números que já conhecia. */
async function reads(w: World, me: string, id: string) {
  const out: [string, string][] = [];
  for (const [name, op] of Object.entries(ops) as [OpName, { write?: boolean }][]) if (!op.write) for (const input of [undefined, {}, { id }, { ids: [id] }, { post: id }, { who: 'ana' }, { author: 'ana', show: 'tudo' }, { scope: 'recente' }, { scope: 'paraTi' }, { q: 'almofariz' }])
    try { out.push([`${name} ${JSON.stringify(input)}`, JSON.stringify(await w.as(me, name, input as never) ?? null)]); } catch (e) { if (!(e instanceof Fault)) throw e; }
  return out;
}
const found = async (w: World, me: string, id: string) => (await reads(w, me, id)).filter(([, v]) => v.includes(SEGREDO)).map(([k]) => k);
describe('fechar uma publicação vale para o que já tinha sido preparado', () => {
  const open = async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva');
    for (const k of ['rui', 'eva']) await w.as(k, 'setLink', { who: 'ana', kind: 'aviso', on: true });
    const { id } = await w.as('ana', 'publish', { text: `Uma fotografia do ${SEGREDO} @rui`, audience: 'amigos', media: [w.media('ana', 'foto-a')] });
    await w.as('rui', 'save', { id, on: true });
    return { w, id };
  };
  it.each(['eu', 'proximos'] as const)('com «%s» o aviso e o excerto saem, e a autora continua a ver', async (audience) => {
    const { w, id } = await open(); await w.as('ana', 'setLink', { who: 'eva', kind: 'proximo', on: true });
    const before = await found(w, 'rui', id); for (const k of ['getNotices', 'getFeed', 'getPost', 'search']) expect(before.some((n) => n.startsWith(k)), k).toBe(true);
    await w.as('ana', 'editPost', { id, audience });
    expect(await found(w, 'rui', id)).toEqual([]);
    expect((await w.as('ana', 'getPost', { id })).text).toContain(SEGREDO);
    expect(JSON.stringify(await w.as('eva', 'getNotices', undefined)).includes(SEGREDO)).toBe(audience === 'proximos');
  });
  it('arquivar, arrumar várias e deixar de ser amigo têm o mesmo efeito', async () => {
    for (const close of [
      (w: World, id: string) => w.as('ana', 'setPost', { id, do: 'arquivar' }),
      (w: World, id: string) => w.as('ana', 'tidyPosts', { ids: [id], do: 'proximos' }),
      (w: World) => w.as('ana', 'setFriend', { who: 'rui', on: false }),
    ]) { const { w, id } = await open(); await close(w, id); expect(await found(w, 'rui', id)).toEqual([]); }
  });
  it('voltar a abrir devolve o aviso: nada se apagou', async () => {
    const { w, id } = await open(); await w.as('ana', 'editPost', { id, audience: 'eu' }); await w.as('ana', 'editPost', { id, audience: 'amigos' });
    expect(JSON.stringify(await w.as('rui', 'getNotices', undefined))).toContain(SEGREDO);
  });
  it('um aviso adiado não traz de volta o que se fechou', async () => {
    const { w, id } = await open(), [n] = await w.as('rui', 'getNotices', undefined); await w.as('rui', 'snoozeNotice', { id: n!.id, until: w.now() + 36e5 });
    await w.as('ana', 'editPost', { id, audience: 'eu' }); w.pass(2 * 36e5); w.tick(); expect(JSON.stringify(await w.as('rui', 'getNotices', undefined))).not.toContain(SEGREDO);
  });
  it('o resumo do dia só conta o que ainda se pode ver', async () => {
    const { w, id } = await open(), other = (await w.as('ana', 'publish', { text: 'Outra coisa', audience: 'amigos', media: [] })).id; w.db.notices.by('user', 'rui').forEach((n) => w.db.notices.del(n.id));
    for (const p of [id, other]) w.db.notices.put({ id: `r-${p}`, user: 'rui', kind: 'publicou', who: ['ana'], key: p, at: w.now(), read: false, href: `/p/${p}`, text: 'x', until: w.now() + 36e5, digest: true });
    await w.as('ana', 'editPost', { id, audience: 'eu' }); w.pushed.length = 0; w.pass(2 * 36e5); w.tick(); expect(w.pushed.filter((p) => p.to === 'rui').map((p) => p.text)).toEqual(['1 aviso por ver']);
  });
  it('avisa os aparelhos abertos de quem perdeu, sem dizer o quê, e não incomoda quem continua a ver', async () => {
    const { w, id } = await open(); w.sent.length = 0; await w.as('ana', 'editPost', { id, audience: 'eu' });
    const to = (who: string) => w.sent.filter((s) => s.to.includes(who));
    expect(to('rui').map((s) => s.e)).toEqual([{ t: 'mudou', topics: ['posts', 'notices'] }]); expect(to('gil')).toEqual([]);
    await w.as('ana', 'editPost', { id, audience: 'amigos' }); w.sent.length = 0; await w.as('ana', 'editPost', { id, text: 'Outro texto' }); expect(to('rui')).toEqual([]);
  });
  it('as decisões da moderação ficam, mesmo quando a publicação já não se vê', async () => {
    const { w, id } = await open(); w.db.notices.put({ id: 'n-decisao', user: 'rui', kind: 'moderacao', who: [], key: 'moderacao:x', at: w.now(), read: false, href: `/p/${id}`, text: 'Decisão' });
    await w.as('ana', 'editPost', { id, audience: 'eu' }); expect((await w.as('rui', 'getNotices', undefined)).map((n) => n.kind)).toEqual(expect.arrayContaining(['moderacao']));
  });
});
