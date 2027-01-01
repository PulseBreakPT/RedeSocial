import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import { DAY, HOUR } from './text';

const T0 = Date.UTC(2026, 11, 10, 15), MIN = 6e4;
function world() {
  const on = new Set<string>(), db = createDb(), env: Env = { online: (u) => on.has(u), emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() }, w = { now: T0 };
  const ctx = (me: string): Ctx => ({ db, env, me, now: w.now });
  const as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  for (const id of ['ana', 'rui', 'eva', 'gil', 'ivo', 'leo', 'mia']) createUser({ ...ctx(''), now: T0 - 90 * DAY }, { id, handle: id, name: id, birth: '1990-05-05' });
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const set = (who: string, k: object) => db.users.patch(who, { settings: { ...db.users.get(who)!.settings, ...k } });
  const say = (who: string, post: string, text = 'olá a todos', parent?: string) => as(who, 'comment', { post, text, ...(parent && { parent }) } as In<'comment'>) as Promise<{ id: string }>;
  const publish = (who: string, k: object = {}) => as(who, 'publish', { text: 'Bom dia a todos', audience: 'publico', media: [], comments: 'todos', ...k } as In<'publish'>) as Promise<{ id: string }>;
  const signals = async (me: string, id: string) => (await as(me, 'getPost', { id }) as { signals?: object }).signals;
  return { db, as, befriend, set, w, on, say, publish, signals };
}
const group = { name: 'Hortas', about: '', topic: 'casa', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 0 } as const;

describe('sinais de uma publicação', () => {
  it('conta só os comentários depois da última visita, e à parte os que me respondem', async () => {
    const k = world(), p = await k.publish('gil'); const mine = await k.say('ana', p.id); await k.say('rui', p.id);
    expect(await k.signals('ana', p.id)).not.toHaveProperty('fresh'); // nunca a vi: nada é novo
    k.w.now += MIN; await k.as('ana', 'seen', { list: [{ id: p.id, ms: 2000 }] }); k.w.now += HOUR;
    await k.say('eva', p.id, 'concordo'); await k.say('rui', p.id, 'também eu', mine.id); await k.say('ana', p.id, 'obrigada');
    expect(await k.signals('ana', p.id)).toMatchObject({ fresh: 2, toMe: 1, spoke: true });
    await k.as('ana', 'setLink', { who: 'rui', kind: 'silencia', on: true }); expect(await k.signals('ana', p.id)).toMatchObject({ fresh: 1 }); expect(await k.signals('ana', p.id)).not.toHaveProperty('toMe');
    await k.as('eva', 'block', { who: 'ana', on: true }); expect(await k.signals('ana', p.id)).not.toHaveProperty('fresh');
  });
  it('diz que estão a comentar só com mais de uma pessoa e durante pouco tempo', async () => {
    const k = world(), p = await k.publish('gil'); await k.say('rui', p.id); await k.say('rui', p.id, 'e mais isto'); expect((await k.signals('ana', p.id)) ?? {}).not.toHaveProperty('talking');
    await k.say('eva', p.id); expect(await k.signals('ana', p.id)).toMatchObject({ talking: 2 }); k.w.now += 16 * MIN; expect((await k.signals('ana', p.id)) ?? {}).not.toHaveProperty('talking');
  });
  it('não conta as reações da última hora quando estão escondidas', async () => {
    const k = world(), p = await k.publish('gil'); for (const u of ['rui', 'eva', 'ivo', 'leo', 'mia']) await k.as(u, 'react', { id: p.id, kind: 'gosto' });
    expect(await k.signals('ana', p.id)).toMatchObject({ hot: 5 }); k.db.posts.patch(p.id, { hideCounts: true }); expect((await k.signals('ana', p.id)) ?? {}).not.toHaveProperty('hot');
  });
  it('só diz que amigos votaram quando a sondagem mostra os nomes', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const p = await k.publish('gil', { poll: { options: ['Sim', 'Não'], multi: false, hours: 24, open: true } });
    const row = k.db.posts.get(p.id)!; await k.as('rui', 'vote', { id: p.id, options: [row.poll!.options[0]!.id] });
    k.db.posts.patch(p.id, { poll: { ...row.poll!, open: true } }); expect(await k.signals('ana', p.id)).toMatchObject({ voted: 1 }); expect((await k.signals('eva', p.id)) ?? {}).not.toHaveProperty('voted');
    const { open: _o, ...closed } = k.db.posts.get(p.id)!.poll!; k.db.posts.patch(p.id, { poll: closed as typeof row.poll }); expect((await k.signals('ana', p.id)) ?? {}).not.toHaveProperty('voted');
  });
  it('quando a guardei só eu sei', async () => {
    const k = world(), p = await k.publish('gil'); await k.as('ana', 'save', { id: p.id, on: true } as In<'save'>); expect(await k.signals('ana', p.id)).toMatchObject({ saved: T0 }); expect(await k.signals('rui', p.id)).toBeUndefined();
  });
});

describe('quem conheço e segue', () => {
  it('não diz quem esconde o que segue, nem de quem esconde quem o segue', async () => {
    const look = async (prep: (k: ReturnType<typeof world>) => void) => { const k = world(); await k.befriend('ana', 'rui'); await k.as('rui', 'follow', { who: 'gil', on: true }); prep(k); return (await k.as('ana', 'getCommon', { who: 'gil' })).followers?.who.map((p) => p.id); };
    expect(await look(() => {})).toEqual(['rui']); expect(await look((k) => k.set('rui', { seguidores: 'ninguem' }))).toBeUndefined(); expect(await look((k) => k.set('gil', { seguidores: 'ninguem' }))).toBeUndefined(); expect(await look((k) => k.set('gil', { verAmigos: 'ninguem' }))).toBeUndefined();
  });
});

describe('o resumo do dia', () => {
  it('conta pessoas, não respostas, e só as de hoje que posso ler', async () => {
    const k = world(), p = await k.publish('ana'); await k.say('rui', p.id); await k.say('rui', p.id, 'outra vez'); await k.say('eva', p.id);
    expect((await k.as('ana', 'getPulse', undefined)).replied?.n).toBe(2); expect((await k.as('rui', 'getPulse', undefined)).replied).toBeUndefined();
    await k.as('ana', 'block', { who: 'eva', on: true }); expect((await k.as('ana', 'getPulse', undefined)).replied?.who.map((u) => u.id)).toEqual(['rui']);
    expect((await k.as('ana', 'getPulse', undefined)).replied?.href).toBe(`/p/${p.id}`);
    await k.as('ana', 'readNotices', {}); expect((await k.as('ana', 'getPulse', undefined)).replied).toBeUndefined(); // já o vi nos avisos
    const mine = await k.say('ana', (await k.publish('gil')).id); k.w.now += MIN; await k.say('rui', k.db.comments.get(mine.id)!.post, 'respondo-te', mine.id); expect((await k.as('ana', 'getPulse', undefined)).replied?.n).toBe(1);
    k.w.now += DAY; expect((await k.as('ana', 'getPulse', undefined)).replied).toBeUndefined();
  });
  it('o assunto da terra precisa de três pessoas que mostrem de onde são', async () => {
    const k = world(); for (const u of ['ana', 'rui', 'eva', 'gil']) k.db.users.patch(u, { city: 'Faro' }); for (const u of ['rui', 'eva', 'gil']) { k.set(u, { mostrar: undefined }); await k.publish(u, { text: 'Vamos à #feira' }); }
    expect((await k.as('ana', 'getPulse', undefined)).local).toEqual({ tag: 'feira', n: 3, city: 'Faro' });
    k.db.users.patch('gil', { city: 'Porto' }); expect((await k.as('ana', 'getPulse', undefined)).local).toBeUndefined();
  });
  it('sem nada para contar, vem vazio', async () => { const k = world(); expect(await k.as('ana', 'getPulse', undefined)).toEqual({}); });
});

describe('o que temos em comum', () => {
  it('diz as comunidades só enquanto as posso ver e nada a quem está bloqueado', async () => {
    const k = world(), g = await k.as('gil', 'createGroup', { ...group } as unknown as In<'createGroup'>) as { id: string }; for (const u of ['ana', 'rui']) await k.as(u, 'joinGroup', { id: g.id } as In<'joinGroup'>);
    expect((await k.as('ana', 'getCommon', { who: 'rui' })).groups).toMatchObject({ n: 1, names: ['Hortas'] });
    await k.as('rui', 'block', { who: 'ana', on: true }); expect(await k.as('ana', 'getCommon', { who: 'rui' })).toEqual({}); expect(await k.as('ana', 'getCommon', { who: 'ana' })).toEqual({});
  });
  it('a amizade tem data, a terra respeita quem a esconde, e as publicações por ver acabam ao vê-las', async () => {
    const k = world(); await k.befriend('ana', 'rui'); for (const u of ['ana', 'rui']) k.db.users.patch(u, { city: 'Faro' }); const p = await k.publish('rui');
    expect(await k.as('ana', 'getCommon', { who: 'rui' })).toMatchObject({ since: T0, city: 'Faro', unseen: 1 }); await k.as('ana', 'seen', { list: [{ id: p.id, ms: 2000 }] }); expect(await k.as('ana', 'getCommon', { who: 'rui' })).not.toHaveProperty('unseen');
    k.db.users.patch('rui', { memorial: { at: T0 } as never }); expect(await k.as('ana', 'getCommon', { who: 'rui' })).toEqual({});
  });
});

describe('vida da comunidade', () => {
  it('diz quem está cá só a quem é de lá, e só quem mostra que está online', async () => {
    const k = world(), g = await k.as('gil', 'createGroup', { ...group } as unknown as In<'createGroup'>) as { id: string }; for (const u of ['ana', 'rui', 'eva']) await k.as(u, 'joinGroup', { id: g.id } as In<'joinGroup'>); k.on.add('rui').add('eva');
    expect(await k.as('ana', 'getGroup', { id: g.id })).toMatchObject({ here: 2, joinedWeek: 3 }); k.set('eva', { online: false }); expect((await k.as('ana', 'getGroup', { id: g.id })).here).toBe(1);
    const out = await k.as('ivo', 'getGroup', { id: g.id }); for (const key of ['here', 'joinedWeek', 'talks']) expect(out).not.toHaveProperty(key);
  });
});

describe('novidades nas conversas', () => {
  it('conta reações às minhas mensagens até lá voltar, sem avisar a outra pessoa', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const c = await k.as('ana', 'openChat', { who: 'rui' }) as { id: string }, m = await k.as('ana', 'sendMessage', { chat: c.id, text: 'Olá!' }) as { id: string }, see = async (u: string) => (await k.as(u, 'getChats', undefined)).find((x) => x.id === c.id)!;
    k.w.now += MIN; await k.as('rui', 'reactMessage', { id: m.id, kind: 'gosto' } as In<'reactMessage'>); expect((await see('ana')).reacted).toBe(1); expect(await see('rui')).not.toHaveProperty('reacted');
    k.w.now += MIN; await k.as('ana', 'markRead', { id: c.id }); expect(await see('ana')).not.toHaveProperty('reacted');
  });
  it('numa conversa trancada não adianta nada', async () => {
    const k = world(); await k.befriend('ana', 'rui'); const c = await k.as('ana', 'openChat', { who: 'rui' }) as { id: string }; await k.as('rui', 'sendMessage', { chat: c.id, text: 'Olá @ana, vê isto @ana' }); await k.as('rui', 'sendMessage', { chat: c.id, text: '@ana?' });
    const see = async () => (await k.as('ana', 'getChats', undefined)).find((x) => x.id === c.id)!; expect((await see()).mentions).toBe(2);
    const row = k.db.chatMembers.by('user', 'ana').find((r) => r.chat === c.id)!; k.db.chatMembers.patch(row.id, { locked: true }); expect(await see()).not.toHaveProperty('mentions');
  });
});
