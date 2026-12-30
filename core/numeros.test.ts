// Os números de quem publica e o que é uma página: só o dono vê os seus, e só a equipa publica.
import { expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { PAGES } from './paginas';
import { createUser } from './people';
import { createDb } from './store';

const DAY = 864e5;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(); let now = Date.UTC(2026, 5, 10, 12);
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => { createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }); db.users.patch(h, { settings: { ...db.users.get(h)!.settings, privado: false } }); });
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => { now += 1000; return (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id; };
  return { db, as, post, pass: (ms: number) => { now += ms; } };
}
it('conta cada pessoa uma vez, compara com a altura anterior e não diz quem viu', async () => {
  const w = world(), old = await w.post('ana', 'antiga'); await w.as('rui', 'seen', { list: [{ id: old, ms: 900 }] }); w.pass(9 * DAY);
  const a = await w.post('ana', 'primeira'), b = await w.post('ana', 'segunda'); for (const who of ['rui', 'eva']) await w.as(who, 'seen', { list: [{ id: a, ms: 900 }] }); await w.as('rui', 'seen', { list: [{ id: b, ms: 900 }, { id: b, ms: 900 }] }); await w.as('rui', 'react', { id: b, kind: 'gosto' } as never); await w.as('eva', 'follow', { who: 'ana', on: true }); w.pass(1000);
  const n = await w.as('ana', 'getNumbers', { days: '7' }); expect(n).toMatchObject({ people: 2, peopleBefore: 1, views: 3, likes: 1, comments: 0, posts: 2, followers: 1, joined: 1, joinedBefore: 0 });
  expect(n.best.map((k) => [k.post.text, k.people])).toEqual([['primeira', 2], ['segunda', 1]]); expect(n.days).toHaveLength(7); expect(n.days.at(-1)!.people).toBe(2); expect(Object.keys(n)).not.toContain('who');
  expect(await w.as('rui', 'getNumbers', { days: '7' })).toMatchObject({ people: 0, posts: 0, best: [] });
});
it('numa página só a equipa publica; os outros seguem e comentam', async () => {
  const w = world(), g = await w.as('ana', 'createGroup', { name: 'Maresia', about: '', topic: PAGES.artista, privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 0 }); await w.as('rui', 'joinGroup', { id: g.id } as never);
  await expect(w.post('rui', 'olá', { group: g.id })).rejects.toThrow(/só publica a equipa/); const p = await w.post('ana', 'Disco novo', { group: g.id }); await w.as('rui', 'comment', { post: p, text: 'Boa!' } as never);
  // Uma comunidade normal continua aberta a quem lá está.
  const c = await w.as('ana', 'createGroup', { name: 'Caminhadas', about: '', topic: 'natureza', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 0 }); await w.as('rui', 'joinGroup', { id: c.id } as never); expect(await w.post('rui', 'olá', { group: c.id })).toBeTruthy();
});
it('a fila de imagens só traz fotografias e vídeos de quem conheço, duas por pessoa no máximo', async () => {
  const w = world(); w.db.media.put({ id: 'mda', owner: 'rui', kind: 'foto', mime: 'image/png', name: 'f', size: 9, at: 0 }); w.db.media.put({ id: 'mdg', owner: 'gil', kind: 'foto', mime: 'image/png', name: 'f', size: 9, at: 0 });
  await w.as('ana', 'follow', { who: 'rui', on: true }); for (const k of [1, 2, 3]) await w.post('rui', `foto ${k}`, { media: [{ id: 'mda', kind: 'foto' }] }); await w.post('rui', 'só texto'); await w.post('gil', 'desconhecido', { media: [{ id: 'mdg', kind: 'foto' }] });
  expect((await w.as('ana', 'getShots', undefined as never)).map((p) => p.text)).toEqual(['foto 3', 'foto 2']);
});
