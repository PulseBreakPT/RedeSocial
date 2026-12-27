// Pedidos fora de ordem, repetidos ou sobre o que já não existe: o motor recusa com uma frase e nunca deixa registos a meio.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { Fault } from './schema';
import { createDb } from './store';

const T0 = Date.UTC(2026, 5, 10, 12), DAY = 864e5;
function world() {
  const db = createDb(), emitted: { to: string[]; t: string }[] = []; let now = T0;
  const env: Env = { online: () => false, emit: (to, e) => { emitted.push({ to, t: e.t }); }, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  ['ana', 'rui', 'eva', 'gil'].forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  return { db, as, befriend, emitted };
}
const post = { text: '', audience: 'publico' as const, media: [] }, GROUP = { name: 'Caminhadas', about: '', topic: '', privacy: 'publico' as const, rules: [], askJoin: false, askPost: false, tone: 0 };

describe('o que já não existe', () => {
  it('a administração não cria contas ao mexer numa que já não há', async () => {
    const w = world(); w.db.users.patch('ana', { role: 'admin' });
    for (const go of [w.as('ana', 'verify', { who: 'nada', on: true }), w.as('ana', 'setRole', { who: 'nada', role: 'moderador' }), w.as('ana', 'liftSuspension', { who: 'nada', why: 'Revisão do caso' })]) await expect(go).rejects.toThrow(Fault);
    expect(w.db.users.size).toBe(4); expect(await w.as('rui', 'search', { q: 'a' })).toBeTruthy();
  });
  it('só se muda o papel de quem está na conversa ou na sala', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'createChat', { name: 'Serão', people: ['rui'] }), seats = w.db.chatMembers.size;
    await expect(w.as('ana', 'setChatPerson', { id, who: 'gil', do: 'remover' })).rejects.toThrow(Fault); await expect(w.as('ana', 'setChatPerson', { id, who: 'gil', do: 'admin' })).rejects.toThrow(Fault);
    const room = await w.as('ana', 'startRoom', { kind: 'sala', title: 'Serão', video: false, peer: 'pa' }), inside = w.db.roomMembers.size; await expect(w.as('ana', 'setRoomRole', { id: room.id, who: 'gil', do: 'orador' })).rejects.toThrow(Fault);
    expect([w.db.chatMembers.size, w.db.roomMembers.size]).toEqual([seats, inside]); expect((await w.as('ana', 'getMessages', { chat: id })).items.some((m) => m.text.includes('undefined'))).toBe(false);
  });
  it('apagar um canal termina a chamada que lá estava', async () => {
    const w = world(), g = await w.as('ana', 'createGroup', GROUP); await w.as('rui', 'joinGroup', { id: g.id }); await w.as('ana', 'saveChannel', { group: g.id, name: 'Voz', kind: 'voz' });
    const voice = w.db.chats.by('group', g.id).find((c) => c.kind === 'voz')!, r = await w.as('rui', 'startRoom', { kind: 'voz', chat: voice.id, video: false, peer: 'pr' }); await w.as('ana', 'deleteChannel', { id: voice.id });
    expect(w.db.rooms.get(r.id)?.ended).toBeTruthy(); expect(w.db.roomMembers.by('room', r.id)).toEqual([]); expect(w.emitted.some((e) => e.t === 'parou' && e.to.includes('rui'))).toBe(true); await expect(w.as('rui', 'heart', { id: r.id })).rejects.toThrow(/acabou/);
  });
  it('um endereço estragado não impede de publicar', async () => {
    const w = world(); await w.as('ana', 'publish', { ...post, text: 'vejam https://[ e http://%' }); await w.as('ana', 'publish', { ...post, text: 'e este https://[ ou https://exemplo.pt/a.' });
    const [last, first] = (await w.as('ana', 'getPosts', { author: 'ana' })).items; expect(first!.link).toBeUndefined(); expect(last!.link).toMatchObject({ url: 'https://exemplo.pt/a', site: 'exemplo.pt' }); await expect(w.as('ana', 'publish', { ...post, text: 'x', link: '**x**' })).rejects.toThrow(Fault);
  });
});

describe('pedidos de conversa', () => {
  const asked = async () => { const w = world(), { id } = await w.as('rui', 'openChat', { who: 'ana' }); await w.as('rui', 'sendMessage', { chat: id, text: 'olá' }); return { w, id }; };
  it('responder duas vezes não muda uma conversa já aceite', async () => {
    const { w, id } = await asked(); await w.as('ana', 'answerRequest', { id, on: true }); await w.as('ana', 'answerRequest', { id, on: false }); expect((await w.as('ana', 'getChats', undefined)).map((c) => c.id)).toEqual([id]);
    const g = await w.as('ana', 'createGroup', GROUP), channel = w.db.chats.by('group', g.id)[0]!, seats = w.db.chatMembers.size; await w.as('ana', 'answerRequest', { id: channel.id, on: false }); expect(w.db.chatMembers.size).toBe(seats);
  });
  it('quem recusou pode voltar atrás e escrever, ou reencaminhar', async () => {
    const { w, id } = await asked(); await w.as('ana', 'answerRequest', { id, on: false }); expect(await w.as('ana', 'getChats', undefined)).toEqual([]);
    expect((await w.as('ana', 'openChat', { who: 'rui' })).id).toBe(id); await w.as('ana', 'sendMessage', { chat: id, text: 'afinal, olá' }); expect((await w.as('rui', 'getMessages', { chat: id })).items.at(-1)!.text).toBe('afinal, olá');
    const again = await asked(); await again.w.as('ana', 'answerRequest', { id: again.id, on: false }); const other = (await again.w.as('ana', 'openChat', { who: 'eva' })).id, m = await again.w.as('ana', 'sendMessage', { chat: other, text: 'passa a palavra' });
    await again.w.as('ana', 'forward', { id: m.id, to: ['rui'], kind: 'pessoa' }); expect((await again.w.as('rui', 'getMessages', { chat: again.id })).items.at(-1)!.text).toBe('passa a palavra');
  });
  it('recusar e bloquear corta tudo o que os ligava', async () => {
    const { w, id } = await asked(); await w.as('rui', 'follow', { who: 'ana', on: true }); await w.as('rui', 'setFriend', { who: 'ana', on: true }); await w.as('ana', 'answerRequest', { id, on: false, block: true });
    expect(await w.as('ana', 'getPeople', undefined)).toEqual([]); expect(await w.as('rui', 'getPeople', undefined)).toEqual([]); await expect(w.as('ana', 'openChat', { who: 'rui' })).rejects.toThrow(/conversar/);
  });
});

describe('pessoas bloqueadas', () => {
  it('não recebem pedidos nem novos seguidores de quem as bloqueou', async () => {
    const w = world(); await w.as('ana', 'block', { who: 'rui', on: true }); await expect(w.as('ana', 'setFriend', { who: 'rui', on: true })).rejects.toThrow(/Desbloqueia/); await expect(w.as('ana', 'follow', { who: 'rui', on: true })).rejects.toThrow(/Desbloqueia/);
    expect(await w.as('rui', 'getPeople', undefined)).toEqual([]); await w.as('ana', 'block', { who: 'rui', on: false }); await w.as('ana', 'setFriend', { who: 'rui', on: true }); expect(await w.as('rui', 'getPeople', undefined)).toHaveLength(1);
  });
  it('saem dos avisos, das reações, dos membros e das coleções', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const g = await w.as('eva', 'createGroup', GROUP); for (const k of ['ana', 'rui']) await w.as(k, 'joinGroup', { id: g.id });
    const p = await w.as('ana', 'publish', { ...post, text: 'bom dia' }); await w.as('rui', 'react', { id: p.id, kind: 'gosto' }); await w.as('gil', 'react', { id: p.id, kind: 'gosto' }); await w.as('ana', 'saveBox', { name: 'Receitas', shared: ['rui'] }); await w.as('ana', 'block', { who: 'rui', on: true });
    const seen = JSON.stringify([await w.as('ana', 'getNotices', undefined), await w.as('ana', 'getReactors', { id: p.id }), await w.as('ana', 'getMembers', { id: g.id }), await w.as('ana', 'getBoxes', undefined)]); expect(seen).not.toContain('"id":"rui"'); expect(seen).toContain('"id":"gil"');
    expect(await w.as('rui', 'getBoxes', undefined)).toEqual([]); expect(JSON.stringify(await w.as('eva', 'getMembers', { id: g.id }))).toContain('"id":"rui"');
  });
  it('o número de novidades da comunidade só conta o que a pessoa pode ver', async () => {
    const w = world(), g = await w.as('eva', 'createGroup', GROUP); for (const k of ['ana', 'rui']) await w.as(k, 'joinGroup', { id: g.id }); for (const k of ['eva', 'rui']) await w.as(k, 'publish', { ...post, audience: 'publico', text: `de ${k}`, group: g.id });
    const fresh = async () => (await w.as('ana', 'getGroup', { id: g.id })).fresh; expect(await fresh()).toBe(2); await w.as('ana', 'block', { who: 'rui', on: true }); expect(await fresh()).toBe(1);
  });
  it('um convite para um evento de quem foi bloqueado deixa de aparecer', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const e = await w.as('rui', 'saveEvent', { name: 'Magusto', about: '', at: T0 + 2 * DAY, place: 'Braga', audience: 'convidados', tone: 0 }); await w.as('rui', 'inviteToEvent', { id: e.id, who: ['ana'] });
    expect(await w.as('ana', 'getEvents', {})).toHaveLength(1); await w.as('ana', 'block', { who: 'rui', on: true }); expect(await w.as('ana', 'getEvents', {})).toEqual([]);
  });
});
