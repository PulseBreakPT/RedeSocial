// As caras que vêm com as etiquetas em alta e com os avisos ao vivo.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import type { Live } from './types';

function world(people = ['ana', 'rui', 'eva', 'gil', 'zoe']) {
  const db = createDb(), sent: { to: string[]; e: Live }[] = []; let now = Date.UTC(2026, 5, 10, 12);
  const env: Env = { online: () => false, emit: (to, e) => { sent.push({ to: [...to], e }); }, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string, audience: In<'publish'>['audience'] = 'publico') => { now += 1000; return (await as(who, 'publish', { text, audience, media: [], comments: 'todos', tagged: [] })).id; };
  const got = <T extends Live['t']>(to: string, t: T) => sent.filter((s) => s.e.t === t && s.to.includes(to)).map((s) => s.e as Extract<Live, { t: T }>);
  return { as, befriend, post, got };
}
describe('em alta, com caras', () => {
  it('traz no máximo três, e os amigos vêm primeiro', async () => {
    const w = world(); await w.befriend('ana', 'zoe'); for (const u of ['rui', 'eva', 'gil', 'zoe']) await w.post(u, 'Hoje há #arraial');
    const [t] = await w.as('ana', 'getTrends', undefined); expect(t).toMatchObject({ tag: 'arraial', people: 4 }); expect(t!.who).toHaveLength(3); expect(t!.who[0]).toEqual({ id: 'zoe', name: 'Zoe', tone: expect.any(Number) });
  });
  it('não mostra quem só falou para os amigos nem quem está bloqueado', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.post('rui', 'Só para vocês #segredo', 'amigos'); await w.post('eva', 'Bom dia #manha'); await w.post('gil', 'Bom dia #manha');
    await w.as('ana', 'block', { who: 'eva', on: true });
    const all = await w.as('ana', 'getTrends', undefined); expect(all.map((t) => t.tag)).toEqual(['manha']); expect(all[0]).toMatchObject({ people: 1, who: [{ id: 'gil' }] });
  });
});
describe('em alta, só o que é de todos', () => {
  it('a etiqueta de uma comunidade fechada não aparece, nem a quem é membro', async () => {
    const w = world(), g = { name: 'Vizinhos', about: '', topic: '', rules: [], askJoin: false, askPost: false, tone: 0 }, { id } = await w.as('ana', 'createGroup', { ...g, privacy: 'privado' });
    await w.as('ana', 'publish', { text: 'Reunião #condominio', audience: 'publico', group: id, media: [], comments: 'todos', tagged: [] });
    expect(await w.as('ana', 'getTrends', undefined)).toEqual([]);
  });
});
describe('avisos ao vivo, com cara', () => {
  it('a mensagem e a reação levam a cara de quem foi, e nada mais dessa pessoa', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('rui', 'openChat', { who: 'ana' }); await w.as('rui', 'sendMessage', { chat: id, text: 'Jantamos?' });
    expect(w.got('ana', 'mensagem').at(-1)!.face).toEqual({ id: 'rui', name: 'Rui', tone: expect.any(Number) });
    const p = await w.post('ana', 'Bom dia'); await w.as('rui', 'react', { id: p, kind: 'gosto' });
    const last = w.got('ana', 'aviso').at(-1)!; expect(last).toMatchObject({ who: 'Rui', face: { id: 'rui' } }); expect(Object.keys(last.face!).sort()).toEqual(['id', 'name', 'tone']);
  });
});
