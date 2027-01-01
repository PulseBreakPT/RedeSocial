import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import { DAY } from './text';

const T0 = Date.UTC(2026, 11, 10, 12);
function world() {
  const db = createDb(), env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() }, w = { now: T0 };
  const ctx = (me: string): Ctx => ({ db, env, me, now: w.now });
  const as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  for (const id of ['ana', 'rui', 'eva', 'gil', 'ivo']) createUser({ ...ctx(''), now: T0 - 90 * DAY }, { id, handle: id, name: id, birth: '1990-05-05' });
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const set = (who: string, k: object) => db.users.patch(who, { settings: { ...db.users.get(who)!.settings, ...k } });
  return { db, as, befriend, set, w };
}
const post = (text: string) => ({ text, audience: 'publico' as const, media: [], comments: 'todos' as const });

describe('novidades dos amigos', () => {
  /** A Ana e o Rui são amigos há muito; o Rui fez agora amizade com a Eva. */
  const start = async () => { const k = world(); k.w.now = T0 - 30 * DAY; await k.befriend('ana', 'rui'); k.w.now = T0; await k.befriend('rui', 'eva'); return k; };
  it('conta a amizade nova, a fotografia e a comunidade, e cala-se ao fim de uma semana', async () => {
    const k = await start(); k.db.users.patch('rui', { photo: 'foto', changes: [{ at: T0 - 2000, what: 'photo', was: '' }] });
    expect((await k.as('ana', 'getHappenings', undefined)).map((h) => [h.kind, h.who.id, h.other?.id])).toEqual([['amizade', 'rui', 'eva'], ['fotografia', 'rui', undefined]]);
    k.db.users.patch('rui', { changes: [] }); const g = await k.as('gil', 'createGroup', { name: 'Hortas', about: '', topic: 'casa', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 0 }) as { id: string }; await k.as('rui', 'joinGroup', { id: g.id });
    expect((await k.as('ana', 'getHappenings', undefined)).find((h) => h.kind === 'comunidade')).toMatchObject({ who: { id: 'rui' }, group: { id: g.id, name: 'Hortas' } });
    // Uma comunidade onde não estou e não é aberta não se revela.
    k.db.groups.patch(g.id, { privacy: 'privado' }); expect((await k.as('ana', 'getHappenings', undefined)).some((h) => h.kind === 'comunidade')).toBe(false);
    k.w.now = T0 + 8 * DAY; expect(await k.as('ana', 'getHappenings', undefined)).toEqual([]);
  });
  it('só conta a amizades, e uma vez, mesmo sendo os dois meus amigos', async () => {
    const k = await start(); expect(await k.as('gil', 'getHappenings', undefined)).toEqual([]);
    k.w.now = T0 - 20 * DAY; await k.befriend('ana', 'eva'); k.w.now = T0; expect(await k.as('ana', 'getHappenings', undefined)).toHaveLength(1);
  });
  it('basta um dos dois desligar, esconder a lista de amigos ou ter menos de 18 anos', async () => {
    for (const who of ['rui', 'eva']) for (const off of [{ novidades: false }, { verAmigos: 'ninguem' }]) { const k = await start(); k.set(who, off); expect(await k.as('ana', 'getHappenings', undefined)).toEqual([]); }
    for (const who of ['rui', 'eva']) { const k = await start(); k.db.users.patch(who, { birth: '2011-01-01' }); k.set(who, { novidades: true }); expect(await k.as('ana', 'getHappenings', undefined)).toEqual([]); }
  });
  it('não traz quem bloqueei, quem me bloqueou nem quem silenciei', async () => {
    const a = await start(); await a.as('ana', 'setLink', { who: 'rui', kind: 'silencia', on: true }); expect(await a.as('ana', 'getHappenings', undefined)).toEqual([]);
    const b = await start(); await b.as('eva', 'block', { who: 'ana', on: true }); expect(await b.as('ana', 'getHappenings', undefined)).toEqual([]);
  });
  it('a definição muda-se por quem é dela, e nasce desligada numa conta reservada', async () => {
    const k = await start(); await k.as('rui', 'updateSettings', { novidades: false }); expect((await k.as('rui', 'getMe', undefined)).settings.novidades).toBe(false); expect(await k.as('ana', 'getHappenings', undefined)).toEqual([]);
  });
});

describe('o que se sabe de uma publicação', () => {
  it('diz que amigos comentaram, com eles à frente, e esquece quem não posso ler', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const { id } = await k.as('gil', 'publish', post('Olá')) as { id: string };
    for (const u of ['ivo', 'eva', 'rui', 'rui']) await k.as(u, 'comment', { post: id, text: `de ${u}` });
    const see = async () => (await k.as('ana', 'getPost', { id })).talkers; expect(await see()).toMatchObject({ friends: 1, who: [{ id: 'rui' }, { id: 'ivo' }, { id: 'eva' }] });
    await k.as('ana', 'block', { who: 'ivo', on: true }); expect((await see())!.who.map((p) => p.id)).toEqual(['rui', 'eva']);
    await k.as('ana', 'setLink', { who: 'rui', kind: 'silencia', on: true }); expect(await see()).toMatchObject({ friends: 0, who: [{ id: 'eva' }] });
  });
  it('conta os amigos que reagiram, e cala-se quando quem publicou esconde as reações', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const { id } = await k.as('gil', 'publish', post('Olá')) as { id: string }; await k.as('rui', 'react', { id, kind: 'gosto' }); await k.as('eva', 'react', { id, kind: 'gosto' });
    expect((await k.as('ana', 'getPost', { id })).friendsLiked).toBe(1); k.db.posts.patch(id, { hideCounts: true }); expect((await k.as('ana', 'getPost', { id })).friendsLiked).toBeUndefined();
  });
  it('diz o que tenho em comum com quem não é meu amigo, segundo as regras do perfil', async () => {
    const k = world(); await k.befriend('ana', 'rui'); await k.befriend('gil', 'rui'); const { id } = await k.as('gil', 'publish', post('Olá')) as { id: string }, known = async () => (await k.as('ana', 'getPost', { id })).known;
    expect(await known()).toEqual({ friends: 1 }); k.set('gil', { verAmigos: 'ninguem' }); expect(await known()).toBeUndefined();
    const g = await k.as('ivo', 'createGroup', { name: 'Hortas', about: '', topic: 'casa', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 0 }) as { id: string }; for (const u of ['ana', 'gil']) await k.as(u, 'joinGroup', { id: g.id });
    expect(await known()).toEqual({ friends: 0, group: { id: g.id, name: 'Hortas' } }); k.set('gil', { privado: true }); k.db.posts.patch(id, { group: g.id }); expect((await k.as('ana', 'getPost', { id }).catch(() => undefined))?.known).toBeUndefined();
  });
  it('a própria publicação, a de um amigo e a que saiu sem nome não trazem nada em comum', async () => {
    const k = world(); await k.befriend('ana', 'rui'); await k.befriend('gil', 'rui'); const mine = await k.as('ana', 'publish', post('minha')) as { id: string }, pal = await k.as('rui', 'publish', post('dele')) as { id: string }, hid = await k.as('gil', 'publish', post('sem nome')) as { id: string }, g = await k.as('ivo', 'createGroup', { name: 'Hortas', about: '', topic: 'casa', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 0 }) as { id: string }; for (const u of ['ana', 'gil']) await k.as(u, 'joinGroup', { id: g.id });
    k.db.posts.patch(hid.id, { author: 'anonimo', veil: 'gil', group: g.id }); for (const p of [mine, pal, hid]) expect((await k.as('ana', 'getPost', { id: p.id })).known).toBeUndefined();
  });
});
