// O que se diz de quem está cá agora e de quem também viu: só a amigos, só com o sim de cada um.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import { DAY } from './text';
import type { Agora, Signals } from './types';

const T0 = Date.UTC(2026, 11, 10, 15);
function world() {
  const db = createDb(), env: Env = { online: () => true, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() }, w = { now: T0 }, ctx = (me: string): Ctx => ({ db, env, me, now: w.now });
  const as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  for (const id of ['ana', 'rui', 'eva', 'gil']) createUser({ ...ctx(''), now: T0 - 90 * DAY }, { id, handle: id, name: id, birth: '1990-05-05' });
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const now = async (me: string) => await as(me, 'getNow', undefined as In<'getNow'>) as Agora;
  const open = (who: string, kind: 'sala' | 'direto', audience: 'publico' | 'amigos' = 'publico') => as(who, 'startRoom', { kind, title: 'À mesa', video: false, audience, peer: `p-${who}` } as In<'startRoom'>) as Promise<{ id: string }>;
  return { db, as, w, befriend, now, open };
}

describe('quem está cá agora', () => {
  it('mostra um direto a quem o pode ver, e cala-o a quem silenciou ou bloqueou', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const r = await k.open('rui', 'direto', 'amigos');
    expect((await k.now('ana')).live).toEqual([{ who: 'rui', room: r.id }]); expect((await k.now('eva')).live).toEqual([]); expect((await k.now('rui')).live).toEqual([]);
    await k.as('ana', 'setLink', { who: 'rui', kind: 'silencia', on: true }); expect((await k.now('ana')).live).toEqual([]);
  });
  it('diz que amigos estão numa sala, e só amigos que mostram que estão cá', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const r = await k.open('rui', 'sala');
    expect((await k.now('ana')).voice).toMatchObject({ n: 1, room: r.id, name: 'À mesa' }); expect(await k.now('eva')).not.toHaveProperty('voice');
    await k.as('rui', 'updateSettings', { online: false } as In<'updateSettings'>); expect(await k.now('ana')).not.toHaveProperty('voice');
  });
  it('não convida para a sala onde já estou', async () => { const k = world(); await k.befriend('ana', 'rui'); const r = await k.open('rui', 'sala'); await k.as('ana', 'joinRoom', { id: r.id, peer: 'p-ana' } as In<'joinRoom'>); expect(await k.now('ana')).not.toHaveProperty('voice'); });
});
describe('amigos que também viram', () => {
  it('só conta quem disse que sim, e nunca a quem não é amigo', async () => {
    const k = world(); await k.befriend('ana', 'rui'); await k.as('gil', 'publish', { text: 'um vídeo', audience: 'publico', media: [], comments: 'todos' } as In<'publish'>); const p = k.db.posts.all()[0]!; k.db.posts.patch(p.id, { short: true });
    await k.as('rui', 'seen', { list: [{ id: p.id, ms: 4000 }] }); const said = async (me: string) => ((await k.as(me, 'getPost', { id: p.id })) as { signals?: Signals }).signals?.watched;
    expect(await said('ana')).toBeUndefined(); await k.as('rui', 'updateSettings', { vistos: true } as In<'updateSettings'>);
    expect(await said('ana')).toMatchObject({ n: 1 }); expect(await said('eva')).toBeUndefined();
    await k.as('ana', 'setLink', { who: 'rui', kind: 'silencia', on: true }); expect(await said('ana')).toBeUndefined();
  });
  it('quem é menor não o pode ligar', async () => { const k = world(); k.db.users.patch('rui', { birth: '2011-01-01' }); await expect(k.as('rui', 'updateSettings', { vistos: true } as In<'updateSettings'>)).rejects.toThrow(); });
});
describe('momentos da amizade', () => {
  it('lembra um mês só no próprio dia, e o ano como sempre', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const at = new Date(T0), next = (m: number, d = 0) => new Date(at.getFullYear(), at.getMonth() + m, at.getDate() + d, 15).getTime(), bonds = (months?: boolean) => k.as('ana', 'getBonds', { days: 0, ...(months && { months }) } as In<'getBonds'>);
    k.w.now = next(1); expect(await bonds(true)).toMatchObject([{ months: 1, years: 0 }]); expect(await bonds()).toEqual([]);
    k.w.now = next(1, 1); expect(await bonds(true)).toEqual([]); k.w.now = next(2); expect(await bonds(true)).toEqual([]);
    k.w.now = next(12); expect(await bonds(true)).toMatchObject([{ years: 1 }]);
  });
});
