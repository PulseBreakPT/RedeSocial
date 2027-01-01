// Conversas de grupo maiores, fixadas com prazo, autocolantes próprios, recados em vídeo, o que vê quem entra, respostas em privado, proteção e histórias para um grupo.
import { describe, expect, it } from 'vitest';
import { ROOM } from './chats';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { canReadMedia } from './mediaAccess';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';
import type { ChatRow } from './types';

const D = 864e5, T0 = Date.UTC(2026, 11, 1, 12);
function world() {
  const db = createDb(), gone: string[] = [], pushed: { to: string; title: string }[] = []; let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: (to, p) => { pushed.push({ to, title: p.title }); }, dropMedia: (l) => { gone.push(...l); }, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; }, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  const person = (h: string, birth = '1990-05-05') => { createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth, id: h }); db.users.patch(h, { at: now - 200 * D }); };
  for (const h of ['ana', 'rui', 'eva', 'gil']) person(h);
  const friends = (a: string, b: string) => { for (const [p, q] of [[a, b], [b, a]] as const) db.edges.put({ id: `amigo:${p}>${q}`, kind: 'amigo', from: p, to: q, at: now } as never); };
  for (const h of ['rui', 'eva', 'gil']) friends('ana', h);
  const sit = (chat: string, user: string) => db.chatMembers.put({ id: `${chat}:${user}`, chat, user, state: 'ativa', at: now, read: 0, got: 0 });
  const group = (id: string, people: string[], more: Partial<ChatRow> = {}) => { db.chats.put({ id, kind: 'conversa', name: 'Praia', tone: 1, owner: 'ana', admins: [], at: now, last: now, pinned: [], vanish: 0, ...more }); people.forEach((u) => sit(id, u)); return id; };
  const file = (id: string, owner: string, kind: 'foto' | 'video' = 'foto', dur?: number) => { db.media.put({ id, owner, kind, name: 'x', mime: kind === 'foto' ? 'image/png' : 'video/webm', size: 900, at: now, ...(dur && { dur }) } as never); return { id, kind }; };
  const say = (me: string, chat: string, text: string, more: Partial<In<'sendMessage'>> = {}) => as(me, 'sendMessage', { chat, text, ...more });
  const lines = async (me: string, chat: string) => (await as(me, 'getMessages', { chat })).items.filter((m) => m.kind !== 'sistema').map((m) => m.text);
  return { db, as, pass, person, friends, group, sit, file, say, lines, gone, pushed, ctx, now: () => now };
}

describe('conversas até 1024 pessoas', () => {
  it('aceita convites até ao máximo e fecha a porta quando enche', async () => {
    const w = world(), g = w.group('g', ['ana']), many = Array.from({ length: ROOM - 2 }, (_, i) => `p${1000 + i}`); for (const u of many) w.person(u); for (const u of many) w.sit(g, u);
    w.db.chats.patch(g, { invite: 'liga', invited: ['eva'] });
    await expect(w.as('ana', 'addToChat', { id: g, people: ['rui', 'gil'] })).rejects.toThrow(/Não cabem tantas pessoas/);
    await w.as('rui', 'joinInvite', { invite: 'liga' }); expect((await w.as('ana', 'getChat', { id: g })).members).toBe(ROOM);
    await expect(w.as('gil', 'joinInvite', { invite: 'liga' })).rejects.toThrow(/Não cabe mais ninguém/); await expect(w.as('eva', 'answerGroupChat', { id: g, on: true })).rejects.toThrow(/Não cabe mais ninguém/); expect(w.db.chats.get(g)!.invited).toEqual(['eva']);
    w.db.chats.patch(g, { ask: true, asks: ['gil'] }); await expect(w.as('ana', 'answerJoin', { id: g, who: ['gil'], on: true })).rejects.toThrow(/Não cabe mais ninguém/); expect(w.db.chats.get(g)!.asks).toEqual(['gil']);
    await w.say('ana', g, 'Olá a todos'); expect(w.pushed.filter((p) => p.title === 'Ana em Praia')).toHaveLength(ROOM - 1);
    const all = await w.as('rui', 'getChatPeople', { id: g }); expect(all.n).toBe(ROOM); expect(all.people).toHaveLength(200); expect(all.people[0]).toMatchObject({ person: { id: 'ana' }, lead: 'dono' });
    expect((await w.as('rui', 'getChatPeople', { id: g, q: 'P2021' })).people.map((p) => p.person.id)).toEqual(['p2021']); await expect(w.as('gil', 'getChatPeople', { id: g })).rejects.toThrow();
  }, 30_000);
});
describe('mensagens fixadas com prazo', () => {
  it('saem sozinhas, e fixar sem prazo apaga o que havia', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui']), a = (await w.say('ana', g, 'Sábado às 10')).id, b = (await w.say('ana', g, 'Levar água')).id, pins = async () => (await w.as('rui', 'getChat', { id: g })).pins;
    await w.as('ana', 'setMessage', { id: a, pinned: true, days: 1 }); await w.as('ana', 'setMessage', { id: b, pinned: true }); expect((await pins()).map((p) => [p.id, !!p.until])).toEqual([[b, false], [a, true]]);
    w.pass(D + 1000); expect((await pins()).map((p) => p.id)).toEqual([b]); expect(w.db.chats.get(g)).toMatchObject({ pinned: [b] }); expect(w.db.chats.get(g)!.pinUntil).toBeUndefined();
    await w.as('ana', 'setMessage', { id: a, pinned: true, days: 7 }); await w.as('ana', 'setMessage', { id: a, pinned: true }); w.pass(30 * D); expect((await pins()).map((p) => p.id)).toEqual([a, b]);
    await expect(w.as('rui', 'setMessage', { id: a, pinned: false })).rejects.toThrow(/Só quem administra/); await w.as('ana', 'setMessage', { id: b, pinned: true, days: 7 }); await w.as('ana', 'deleteMessage', { id: b, all: true }); expect(w.db.chats.get(g)!.pinUntil).toBeUndefined();
  });
});
describe('autocolantes próprios', () => {
  it('guardam-se, enviam-se e o ficheiro só se apaga quando já nada o usa', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui']), s = w.file('st', 'ana'); await expect(w.as('rui', 'saveSticker', s)).rejects.toThrow(); await expect(w.as('ana', 'saveSticker', w.file('v', 'ana', 'video'))).rejects.toThrow(/fotografia/);
    await w.as('ana', 'saveSticker', s); await w.as('ana', 'saveSticker', s); expect((await w.as('ana', 'getStickers', undefined as never)).map((k) => k.id)).toEqual(['st']);
    const m = await w.say('ana', g, '', { kind: 'autocolante', media: [s] }); expect(m).toMatchObject({ kind: 'autocolante', media: [{ id: 'st' }] }); expect((await w.as('rui', 'getChats', undefined as never))[0]!.last!.kind).toBe('autocolante'); expect(canReadMedia(w.ctx('rui'), 'st')).toBe(true); expect(canReadMedia(w.ctx('eva'), 'st')).toBe(false);
    await w.as('ana', 'deleteMessage', { id: m.id, all: true }); expect(w.gone).toEqual([]); const n = await w.say('ana', g, '', { kind: 'autocolante', media: [s] }); await w.as('ana', 'dropSticker', { id: 'st' }); expect(w.gone).toEqual([]); await w.as('ana', 'deleteMessage', { id: n.id, all: true }); expect(w.gone).toEqual(['st']);
    await expect(w.say('ana', g, 'texto', { kind: 'autocolante', media: [w.file('t', 'ana')] })).rejects.toThrow(/só uma imagem/);
  });
  it('uma mensagem temporária que acaba não leva o ficheiro de outra', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui'], { vanish: 1 }), h = w.group('h', ['ana', 'rui']), m = await w.say('ana', g, '', { media: [w.file('f', 'ana')] }); await w.as('ana', 'forward', { id: m.id, to: [h] }); w.pass(2 * 36e5); expect(w.db.messages.by('chat', g)).toHaveLength(0); expect(w.gone).toEqual([]); expect(canReadMedia(w.ctx('rui'), 'f')).toBe(true);
  });
});
describe('recados em vídeo', () => {
  it('levam só um vídeo, até um minuto', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui']); expect(await w.say('ana', g, '', { kind: 'recado', media: [w.file('v', 'ana', 'video', 20)] })).toMatchObject({ kind: 'recado' });
    await expect(w.say('ana', g, '', { kind: 'recado', media: [w.file('l', 'ana', 'video', 200)] })).rejects.toThrow(/60 segundos/); await expect(w.say('ana', g, '', { kind: 'recado', media: [w.file('p', 'ana')] })).rejects.toThrow(/só o vídeo/);
  });
});
describe('o que vê quem entra', () => {
  it('nada, as últimas ou tudo, e nunca o que era para ver uma vez', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui'], { invite: 'liga' }); for (let n = 0; n < 30; n++) await w.say('ana', g, `m${n}`); await w.say('ana', g, '', { media: [w.file('o', 'ana')], once: true });
    await w.as('eva', 'joinInvite', { invite: 'liga' }); expect(await w.lines('eva', g)).toEqual([]); await expect(w.as('rui', 'updateChat', { id: g, recent: '25' })).rejects.toThrow();
    await w.as('ana', 'updateChat', { id: g, recent: '25' }); await w.as('gil', 'joinInvite', { invite: 'liga' }); const seen = await w.lines('gil', g); expect([seen.length, seen[0]]).toEqual([24, 'm6']); expect(await w.lines('rui', g)).toHaveLength(31); expect(await w.lines('eva', g)).toEqual([]);
    await w.as('ana', 'setChatPerson', { id: g, who: 'gil', do: 'remover' }); await w.as('ana', 'updateChat', { id: g, history: true }); expect((await w.as('ana', 'getChat', { id: g })).recent).toBeUndefined(); await w.as('gil', 'joinInvite', { invite: 'liga' }); expect(await w.lines('gil', g)).toHaveLength(30);
    await w.as('ana', 'updateChat', { id: g, recent: '0' }); expect(await w.as('ana', 'getChat', { id: g })).not.toMatchObject({ history: true }); expect(w.db.messages.by('chat', g).filter((m) => m.kind === 'sistema').map((m) => m.text)).toEqual(expect.arrayContaining(['passou a mostrar as últimas 25 mensagens a quem entrar', 'passou a mostrar todas as mensagens anteriores a quem entrar', 'deixou de mostrar mensagens anteriores a quem entrar']));
  });
});
describe('responder em privado', () => {
  it('só a quem escreveu, e a origem só aparece a quem ainda está no grupo', async () => {
    const w = world(); w.friends('rui', 'eva'); const g = w.group('g', ['ana', 'rui', 'eva']), m = await w.say('rui', g, 'Alguém tem boleia?'), { id: p } = await w.as('eva', 'openChat', { who: 'rui' }), { id: q } = await w.as('ana', 'openChat', { who: 'eva' });
    const r = await w.say('eva', p, 'Tenho eu', { reply: m.id }); expect(r.reply).toEqual({ id: m.id, name: 'Rui', text: 'Alguém tem boleia?', from: { id: g, name: 'Praia' } }); expect((await w.as('rui', 'getMessages', { chat: p })).items.at(-1)!.reply).toMatchObject({ from: { id: g } });
    await expect(w.say('ana', q, 'Vê isto', { reply: m.id })).rejects.toThrow(/não está disponível/); await expect(w.say('ana', w.group('k', ['ana', 'rui']), 'E aqui', { reply: m.id })).rejects.toThrow(/não está disponível/);
    await w.as('rui', 'leaveChat', { id: g }); expect((await w.as('rui', 'getMessages', { chat: p })).items.at(-1)!.reply).toBeUndefined(); expect((await w.as('eva', 'getMessages', { chat: p })).items.at(-1)!.reply).toBeTruthy(); await expect(w.say('rui', p, 'Boa', { reply: m.id })).rejects.toThrow(/não está disponível/);
  });
});
describe('proteção da conversa', () => {
  it('num grupo manda quem administra; a dois basta uma pessoa', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui']), h = w.group('h', ['ana', 'rui']), m = await w.say('ana', g, 'Só para nós'); await expect(w.as('rui', 'updateChat', { id: g, guard: true })).rejects.toThrow(/Só quem administra/); await w.as('rui', 'forward', { id: m.id, to: [h] });
    await w.as('ana', 'updateChat', { id: g, guard: true }); expect(await w.as('rui', 'getChat', { id: g })).toMatchObject({ guard: true, guardMine: false }); await expect(w.as('rui', 'forward', { id: m.id, to: [h] })).rejects.toThrow(/não se reencaminham/); await w.as('ana', 'updateChat', { id: g, guard: false }); expect((await w.as('rui', 'getChat', { id: g })).guard).toBeUndefined();
    const { id: p } = await w.as('ana', 'openChat', { who: 'rui' }); await w.as('ana', 'updateChat', { id: p, guard: true }); await w.as('rui', 'updateChat', { id: p, guard: true }); await w.as('ana', 'updateChat', { id: p, guard: false }); expect(await w.as('ana', 'getChat', { id: p })).toMatchObject({ guard: true, guardMine: false }); await w.as('rui', 'updateChat', { id: p, guard: false }); expect((await w.as('ana', 'getChat', { id: p })).guard).toBeUndefined();
    expect(w.db.messages.by('chat', p).filter((k) => k.kind === 'sistema')).toHaveLength(2);
  });
});
describe('histórias partilhadas com um grupo', () => {
  const story = (chat: string, more: Partial<In<'addStory'>> = {}): In<'addStory'> => ({ text: 'Chegámos', tone: 0, audience: 'grupo', chat, stickers: [], ...more });
  it('vê quem lá está, e mais ninguém', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui', 'eva']), { id } = await w.as('rui', 'addStory', story(g, { media: w.file('f', 'rui') })), reels = async (me: string, i: In<'getReels'>) => (await w.as(me, 'getReels', i)).flatMap((r) => r.stories.map((s) => s.id));
    expect(await reels('eva', { chat: g })).toEqual([id]); expect(await reels('eva', {})).toEqual([]); expect(await reels('ana', {})).toEqual([id]); expect(await reels('gil', { chat: g })).toEqual([]); expect(await reels('gil', { who: 'rui' })).toEqual([]); expect(canReadMedia(w.ctx('eva'), 'f')).toBe(true); expect(canReadMedia(w.ctx('gil'), 'f')).toBe(false);
    expect((await w.as('eva', 'getChat', { id: g })).stories).toEqual({ n: 1, seen: false }); await w.as('eva', 'viewStory', { id }); expect((await w.as('eva', 'getChat', { id: g })).stories).toEqual({ n: 1, seen: true }); await expect(w.as('gil', 'viewStory', { id })).rejects.toThrow();
    w.sit(g, 'gil'); expect(await reels('gil', { chat: g })).toEqual([]); w.db.chats.patch(g, { history: true }); expect(await reels('gil', { chat: g })).toEqual([id]);
    await w.as('rui', 'leaveChat', { id: g }); expect(await reels('eva', { chat: g })).toEqual([]); expect(await reels('rui', {})).toEqual([id]);
  });
  it('só para grupos onde se está e se pode escrever', async () => {
    const w = world(), g = w.group('g', ['ana', 'rui'], { can: { soEquipa: true } }), s = w.group('s', ['ana', 'rui'], { secret: true }), { id: p } = await w.as('ana', 'openChat', { who: 'rui' }); for (const c of [g, s, p, 'nada']) await expect(w.as('rui', 'addStory', story(c))).rejects.toThrow(/Escolhe um grupo/);
    const { id } = await w.as('ana', 'addStory', story(g)); await w.as('ana', 'setStoryAudience', { id, audience: 'amigos' }); expect(w.db.stories.get(id)!.chat).toBeUndefined(); expect((await w.as('rui', 'getChat', { id: g })).stories).toBeUndefined();
  });
});
describe('acompanhantes nos encontros', () => {
  it('quem organiza diz quantos, e os lugares contam-nos', async () => {
    const w = world(), base = { name: 'Jantar', about: '', at: T0 + 9 * D, place: 'Cais', audience: 'amigos' as const, tone: 0, seats: 5, plus: 3 }, { id } = await w.as('ana', 'saveEvent', base), take = (who: string, n: number) => w.as(who, 'tripOptions', { id, guest: n > 0, solo: false, ride: '', ...(n > 1 && { n }) }); await w.as('rui', 'rsvp', { id, state: 'vou' }); await w.as('eva', 'rsvp', { id, state: 'vou' });
    await expect(take('rui', 4)).rejects.toThrow(/até 3/); await expect(take('rui', 3)).rejects.toThrow(/tantos/); await take('rui', 2); expect(await w.as('ana', 'getEvent', { id })).toMatchObject({ going: 5, free: 0, plus: 3 }); expect((await w.as('ana', 'getEvent', { id })).guests.find((g) => g.person.id === 'rui')!.plus).toBe(2);
    await w.as('gil', 'rsvp', { id, state: 'vou' }); expect((await w.as('gil', 'getEvent', { id })).mine).toBe('espera'); await w.as('ana', 'saveEvent', { ...base, id, plus: 1 }); expect((await w.as('rui', 'getEvent', { id })).n).toBe(1); expect((await w.as('gil', 'getEvent', { id })).mine).toBe('vou');
    await w.as('ana', 'saveEvent', { ...base, id, plus: 0 }); expect((await w.as('rui', 'getEvent', { id })).guest).toBe(false); await expect(take('eva', 1)).rejects.toThrow(/não se levam/);
  });
});
