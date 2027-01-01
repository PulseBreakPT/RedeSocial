// Lote C: entrar sem conta, partilhar o ecrã, grupos ligados a comunidades, mentoria e lições.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';
import type { GroupRow } from './types';
import { pulse, quitCall, visitAnswer, visitAt, visitName } from './visita';

const D = 864e5, T0 = Date.UTC(2026, 11, 1, 12);
function world() {
  const db = createDb(); let now = T0; const sent: { to: string[]; e: { t: string; from?: string; to?: string; data?: unknown } }[] = [];
  const env: Env = { online: () => false, emit: (to, e) => { sent.push({ to: [...to], e: e as never }); }, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me = ''): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; }, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  const person = (h: string, birth = '1990-05-05') => { createUser(ctx(), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth, id: h }); db.users.patch(h, { at: now - 200 * D }); };
  for (const h of ['ana', 'rui', 'eva', 'gil']) person(h);
  const friends = (a: string, b: string) => { for (const [p, q] of [[a, b], [b, a]] as const) db.edges.put({ id: `amigo:${p}>${q}`, kind: 'amigo', from: p, to: q, at: now } as never); };
  for (const h of ['rui', 'eva', 'gil']) friends('ana', h);
  const club = async (people: string[], more: Partial<GroupRow> = {}) => { const { id } = await as('ana', 'createGroup', { name: 'Praia', about: 'Para quem gosta', topic: 'outro', privacy: 'publico', tone: 0, rules: [], askJoin: false, askPost: false }); if (Object.keys(more).length) db.groups.patch(id, more); for (const u of people) db.members.put({ id: `${id}:${u}`, group: id, user: u, state: 'membro', role: 'membro', at: now }); return id; };
  const chat = (owner: string, people: string[], more = {}) => { const id = `c${db.chats.all().length}`; db.chats.put({ id, kind: 'conversa', name: 'Surf', tone: 1, owner, admins: [], at: now, last: now, pinned: [], vanish: 0, ...more }); for (const u of [owner, ...people]) db.chatMembers.put({ id: `${id}:${u}`, chat: id, user: u, state: 'ativa', at: now, read: 0, got: 0 }); return id; };
  const event = (more: Partial<In<'saveEvent'>> = {}) => as('ana', 'saveEvent', { name: 'Jantar', about: 'Com @rui', at: now + 3 * D, place: 'Rua das Flores 3', audience: 'amigos', tone: 0, ...more });
  return { db, as, pass, person, friends, club, chat, event, ctx, sent, step: (ms: number) => { now += ms; }, now: () => now };
}
type World = ReturnType<typeof world>;
const reply = (w: World, token: string, key: string, more: Partial<Parameters<typeof visitAnswer>[1]> = {}) => visitAnswer(w.ctx(), { token, name: 'Rita Sousa', state: 'vou', n: 0, adult: true, ...more }, key);

describe('responder a um encontro sem conta', () => {
  it('só se vê a morada depois de dizer que vai, e fechar a porta corta a ligação', async () => {
    const w = world(), { id } = await w.event(), token = (await w.as('ana', 'openEvent', { id, on: true })).token!; expect(token).toHaveLength(32);
    const seen = visitAt(w.ctx(), token); expect(seen).toMatchObject({ kind: 'encontro', about: 'Com @…', going: 1 }); expect(JSON.stringify(seen)).not.toContain('Flores');
    expect(reply(w, token, 'k1', { n: 1 })).toMatchObject({ place: 'Rua das Flores 3', going: 3, mine: { name: 'Rita Sousa', n: 1 } }); expect(reply(w, token, 'k1', { state: 'talvez' })).not.toHaveProperty('place');
    await w.as('ana', 'openEvent', { id, on: false }); expect(() => visitAt(w.ctx(), token)).toThrow('já não está aberta'); expect((await w.as('ana', 'getEvent', { id })).outs).toHaveLength(1);
  });
  it('conta para os lugares, passa à frente quem espera e avisa quem organiza', async () => {
    const w = world(), { id } = await w.event({ seats: 2 }), token = (await w.as('ana', 'openEvent', { id, on: true })).token!; reply(w, token, 'k1');
    expect(w.db.notices.by('user', 'ana').some((n) => n.text?.includes('Rita Sousa vai'))).toBe(true); expect((await w.as('rui', 'rsvp', { id, state: 'vou' })).state).toBe('espera'); expect(() => reply(w, token, 'k2')).toThrow('Já não há lugares');
    expect((await w.as('rui', 'getEvent', { id })).outs).toBeUndefined(); expect(await w.as('rui', 'getEvent', { id })).not.toHaveProperty('door'); await expect(w.as('rui', 'dropOut', { id, who: 'k1' })).rejects.toThrow('Só quem organiza');
    await w.as('ana', 'dropOut', { id, who: 'k1' }); expect(w.db.rsvps.get(`${id}:rui`)!.state).toBe('vou');
  });
  it('recusa menores, nomes com ligações e encontros que não se podem abrir', async () => {
    const w = world(), { id } = await w.event(), token = (await w.as('ana', 'openEvent', { id, on: true })).token!; expect(() => reply(w, token, 'k1', { adult: false })).toThrow('18 anos'); expect(() => reply(w, token, 'k1', { n: 2 })).toThrow('leva até 1');
    for (const bad of ['x', 'www.coisa', 'http://a.pt', 'ganha em loja.com', '12345', '<b>oi</b>']) expect(() => visitName(bad)).toThrow(); expect(visitName('  José   d\'Ávila ')).toBe("José d'Ávila");
    const days = await w.event({ days: [w.now() + 2 * D, w.now() + 4 * D] }); await expect(w.as('ana', 'openEvent', { id: days.id, on: true })).rejects.toThrow('Escolhe primeiro o dia'); await expect(w.as('rui', 'openEvent', { id, on: true })).rejects.toThrow('Só quem organiza');
    const g = await w.club([], { privacy: 'privado' }), inner = await w.event({ group: g, audience: 'grupo' }); await expect(w.as('ana', 'openEvent', { id: inner.id, on: true })).rejects.toThrow('comunidades públicas');
  });
  it('editar o encontro guarda as respostas, e uma semana depois os nomes saem', async () => {
    const w = world(), at = w.now() + D, { id } = await w.event({ at }), token = (await w.as('ana', 'openEvent', { id, on: true })).token!; reply(w, token, 'k1');
    await w.as('ana', 'saveEvent', { id, name: 'Jantar grande', about: '', at, place: 'Ali', audience: 'amigos', tone: 0 }); expect(w.db.events.get(id)).toMatchObject({ open: token, outs: [{ id: 'k1' }] });
    w.pass(5 * D); expect(w.db.events.get(id)!.outs).toHaveLength(1); w.pass(5 * D); expect(w.db.events.get(id)!.outs).toBeUndefined(); expect(w.db.events.get(id)!.open).toBeUndefined();
  });
});

describe('entrar numa chamada sem conta', () => {
  const start = async (w: World) => { const { code } = await w.as('ana', 'makeCallLink', { title: 'Reunião', video: true }), token = (await w.as('ana', 'openCallLink', { code, on: true })).token!; return { code, token }; };
  const beat = (w: World, token: string, me = 'g1', more: Partial<Parameters<typeof pulse>[1]> = {}, knock = () => {}) => { w.step(1000); return pulse(w.ctx(), { token, key: 'x', name: 'Rita', adult: true, peer: `p-${me}`, mic: true, cam: false, ack: 0, send: [], ...more }, me, knock); };
  it('bate à porta, entra quando alguém abre e troca recados nos dois sentidos', async () => {
    const w = world(), { code, token } = await start(w); expect(visitAt(w.ctx(), token)).toMatchObject({ kind: 'chamada', by: 'Ana', n: 0 }); expect(beat(w, token).state).toBe('ninguem');
    const room = await w.as('ana', 'enterCallLink', { code, peer: 'p-ana' }); let knocks = 0; expect(beat(w, token, 'g1', {}, () => { knocks++; }).state).toBe('espera'); beat(w, token, 'g1', {}, () => { knocks++; }); expect(knocks).toBe(1);
    const mine = await w.as('ana', 'getRoom', { id: room.id }); expect(mine.knocking).toEqual([{ id: 'g1', name: 'Rita' }]); expect(mine.members).toHaveLength(1);
    await w.as('ana', 'roomGuest', { id: room.id, guest: 'g1', do: 'entrar' }); expect(beat(w, token)).toMatchObject({ state: 'dentro', members: [{ peer: 'p-ana', name: 'Ana' }] });
    expect((await w.as('ana', 'getRoom', { id: room.id })).members[1]).toMatchObject({ guest: true, peer: 'p-g1', person: { name: 'Rita', handle: '' } });
    await w.as('ana', 'signal', { id: room.id, to: 'p-g1', data: { candidate: 1 } }); const got = beat(w, token).got!; expect(got).toMatchObject([{ from: 'p-ana', data: { candidate: 1 } }]); expect(beat(w, token).got).toHaveLength(1); expect(beat(w, token, 'g1', { ack: got[0]!.n }).got).toEqual([]);
    const send = [{ n: 1, to: 'p-ana', data: 'olá' }]; expect(beat(w, token, 'g1', { send }).ack).toBe(1); beat(w, token, 'g1', { send }); expect(w.sent.filter((s) => s.e.t === 'sinal' && s.to[0] === 'ana')).toHaveLength(1);
    quitCall(w.ctx(), token, 'g1'); expect(w.db.rooms.get(room.id)!.guests).toBeUndefined();
  });
  it('só trata da porta quem abriu a chamada, e quem é recusado não volta a bater', async () => {
    const w = world(), { code, token } = await start(w), room = await w.as('ana', 'enterCallLink', { code, peer: 'p-ana' }); await w.as('rui', 'enterCallLink', { code, peer: 'p-rui' }); beat(w, token);
    expect((await w.as('rui', 'getRoom', { id: room.id })).knocking).toBeUndefined(); await expect(w.as('rui', 'roomGuest', { id: room.id, guest: 'g1', do: 'entrar' })).rejects.toThrow('Só quem abriu');
    await w.as('ana', 'roomGuest', { id: room.id, guest: 'g1', do: 'recusar' }); expect(beat(w, token).state).toBe('recusada'); await w.as('ana', 'lockCallLink', { code, on: true }); expect(beat(w, token, 'g2').state).toBe('fechada');
  });
  it('conta para o máximo, sai quando deixa de dar sinal e acaba com a chamada', async () => {
    const w = world(), { code, token } = await start(w), room = await w.as('ana', 'enterCallLink', { code, peer: 'p-ana' });
    for (let n = 0; n < 7; n++) { beat(w, token, `g${n}`); await w.as('ana', 'roomGuest', { id: room.id, guest: `g${n}`, do: 'entrar' }); } beat(w, token, 'g8');
    await expect(w.as('ana', 'roomGuest', { id: room.id, guest: 'g8', do: 'entrar' })).rejects.toThrow('Já não cabe'); await expect(w.as('rui', 'enterCallLink', { code, peer: 'p-rui' })).rejects.toThrow('Já não cabe');
    w.pass(40_000); expect(w.db.rooms.get(room.id)!.guests).toBeUndefined(); beat(w, token); await w.as('ana', 'leaveRoom', { id: room.id }); expect(w.db.rooms.get(room.id)!.ended).toBeTruthy(); expect(beat(w, token).state).toBe('ninguem');
    expect(JSON.stringify(w.db.users.all())).not.toContain('Rita');
  });
  it('não mistura menores com quem não tem conta', async () => {
    const w = world(); w.person('teo', '2009-06-01'); w.db.guards.put({ id: 'gt', child: 'teo', parent: 'ana', state: 'ativa', limit: 0, at: 1 }); w.friends('ana', 'teo'); const { code } = await w.as('ana', 'makeCallLink', { title: 'Família', video: false }); await w.as('ana', 'enterCallLink', { code, peer: 'p-ana' }); await w.as('teo', 'enterCallLink', { code, peer: 'p-teo' });
    await expect(w.as('ana', 'openCallLink', { code, on: true })).rejects.toThrow('menos de 18'); await w.as('teo', 'leaveRoom', { id: w.db.rooms.by('link', code)[0]!.id }); await w.as('ana', 'openCallLink', { code, on: true }); await expect(w.as('teo', 'enterCallLink', { code, peer: 'p-teo' })).rejects.toThrow();
    const room = w.db.rooms.by('link', code)[0]!, token = w.db.callLinks.get(code)!.guest!; beat(w, token); await w.as('ana', 'openCallLink', { code, on: false }); expect(w.db.rooms.get(room.id)!.guests).toBeUndefined(); expect(() => beat(w, token)).toThrow('já não está aberta');
  });
});

describe('partilhar o ecrã', () => {
  it('um de cada vez, e quem chega vê quem está a partilhar', async () => {
    const w = world(), c = w.chat('ana', ['rui', 'eva']), room = await w.as('ana', 'startRoom', { kind: 'chamada', chat: c, video: false, peer: 'pa' }); await w.as('rui', 'joinRoom', { id: room.id, peer: 'pr' });
    await w.as('ana', 'shareScreen', { id: room.id, stream: 'ecra-1' }); expect((await w.as('rui', 'getRoom', { id: room.id })).members.find((m) => m.peer === 'pa')!.share).toBe('ecra-1'); await expect(w.as('rui', 'shareScreen', { id: room.id, stream: 'ecra-2' })).rejects.toThrow('Já está alguém');
    await w.as('ana', 'shareScreen', { id: room.id }); await w.as('rui', 'shareScreen', { id: room.id, stream: 'ecra-2' }); await expect(w.as('eva', 'shareScreen', { id: room.id })).rejects.toThrow('Entra primeiro');
  });
});

describe('grupos ligados a uma comunidade', () => {
  it('a equipa liga logo, os outros pedem, e quem é da comunidade entra', async () => {
    const w = world(), g = await w.club(['rui', 'eva']), c = w.chat('rui', ['gil']); expect((await w.as('rui', 'linkChat', { id: c, group: g })).state).toBe('pedido'); expect(await w.as('eva', 'getClubChats', { group: g })).toEqual([]); await expect(w.as('eva', 'enterClub', { chat: c })).rejects.toThrow('já não está ligado');
    expect((await w.as('ana', 'getClubChats', { group: g }))[0]).toMatchObject({ state: 'pedido', by: { id: 'rui' } }); await expect(w.as('eva', 'answerClub', { group: g, chat: c, on: true })).rejects.toThrow('Só quem modera'); await w.as('ana', 'answerClub', { group: g, chat: c, on: true });
    w.friends('eva', 'rui'); expect((await w.as('eva', 'getClubChats', { group: g }))[0]).toMatchObject({ name: 'Surf', members: 2, mine: 'fora', friends: [{ id: 'rui' }] }); await w.as('eva', 'enterClub', { chat: c }); expect(w.db.chatMembers.get(`${c}:eva`)!.state).toBe('ativa');
    expect((await w.as('eva', 'getChat', { id: c })).club).toMatchObject({ id: g, name: 'Praia' }); const mine = w.chat('ana', []); expect((await w.as('ana', 'linkChat', { id: mine, group: g })).state).toBe('ligado');
  });
  it('com aprovação fica à espera, e só quem administra aceita', async () => {
    const w = world(), g = await w.club(['rui', 'eva']), c = w.chat('rui', [], { ask: true }); w.db.chats.patch(c, { club: { group: g, state: 'ligado', by: 'rui', at: 1 } }); expect(await w.as('eva', 'enterClub', { chat: c })).toEqual({ id: c, waiting: true }); expect((await w.as('rui', 'getChat', { id: c })).asks).toMatchObject([{ id: 'eva' }]);
    await w.as('rui', 'answerJoin', { id: c, who: ['eva'], on: true }); expect(w.db.chatMembers.has(`${c}:eva`)).toBe(true);
  });
  it('quem não é da comunidade fica à porta, as secretas não entram e apagar a comunidade solta os grupos', async () => {
    const w = world(), g = await w.club(['rui']), c = w.chat('rui', []); w.db.chats.patch(c, { club: { group: g, state: 'ligado', by: 'rui', at: 1 } }); await expect(w.as('gil', 'enterClub', { chat: c })).rejects.toThrow(); expect(await w.as('gil', 'getClubChats', { group: g })).toEqual([]);
    const s = w.chat('rui', [], { secret: true }); await expect(w.as('rui', 'linkChat', { id: s, group: g })).rejects.toThrow('não se pode ligar'); await expect(w.as('gil', 'linkChat', { id: w.chat('gil', []), group: g })).rejects.toThrow('de que fazes parte');
    await w.as('ana', 'deleteGroup', { id: g }); expect(w.db.chats.get(c)!.club).toBeUndefined(); expect(w.db.chats.has(c)).toBe(true);
  });
});

describe('mentoria', () => {
  it('oferecer, pedir, aceitar e acabar, sem serem amigos e sem deixar rasto', async () => {
    const w = world(), g = await w.club(['rui', 'eva']); await expect(w.as('rui', 'offerMentor', { id: g, about: 'Aprender a surfar' })).rejects.toThrow('desligada'); await expect(w.as('rui', 'setMentoring', { id: g, on: true })).rejects.toThrow(); await w.as('ana', 'setMentoring', { id: g, on: true });
    await w.as('rui', 'offerMentor', { id: g, about: 'Aprender a surfar', seats: 1 }); expect((await w.as('eva', 'getMentors', { id: g })).offers).toMatchObject([{ person: { id: 'rui' }, free: 1 }]); await w.as('eva', 'askMentor', { id: g, who: 'rui', note: 'Nunca subi para uma prancha' });
    const ask = (await w.as('rui', 'getMentors', { id: g })).pairs[0]!; expect(ask).toMatchObject({ role: 'mentor', state: 'pedido', person: { id: 'eva' } }); await expect(w.as('eva', 'answerMentor', { ask: ask.id, on: true })).rejects.toThrow('não é para ti'); expect((await w.as('rui', 'answerMentor', { ask: ask.id, on: true })).chat).toBeTruthy();
    await expect(w.as('ana', 'askMentor', { id: g, who: 'rui', note: 'Também quero' })).rejects.toThrow('lugares livres'); expect((await w.as('ana', 'getMentors', { id: g })).running).toBe(1); expect((await w.as('ana', 'getMentors', { id: g })).pairs).toEqual([]); await w.as('eva', 'endMentor', { ask: ask.id }); expect(w.db.mentorships.all()).toEqual([]);
  });
  it('é só para adultos, respeita bloqueios e limpa-se quando alguém sai', async () => {
    const w = world(); w.person('teo', '2009-06-01'); w.db.guards.put({ id: 'gt', child: 'teo', parent: 'ana', state: 'ativa', limit: 0, at: 1 }); const g = await w.club(['rui', 'eva', 'teo']); await w.as('ana', 'setMentoring', { id: g, on: true }); await expect(w.as('teo', 'offerMentor', { id: g, about: 'Jogar à bola' })).rejects.toThrow('só para adultos'); await w.as('ana', 'offerMentor', { id: g, about: 'Cozinhar', seats: 2 });
    await expect(w.as('teo', 'askMentor', { id: g, who: 'ana', note: 'Ensina-me' })).rejects.toThrow('não está disponível'); await w.as('eva', 'askMentor', { id: g, who: 'ana', note: 'Ensina-me' }); await w.as('eva', 'leaveGroup', { id: g }); w.pass(1000); expect(w.db.mentorships.all()).toEqual([]);
    await w.as('ana', 'block', { who: 'rui', on: true }); expect((await w.as('rui', 'getMentors', { id: g })).offers).toEqual([]);
  });
});

describe('lições', () => {
  it('cada um marca as suas, a ordem muda e a equipa só vê somas a partir de cinco', async () => {
    const w = world(); const people = ['rui', 'eva', 'gil', 'lia', 'noa']; w.person('lia'); w.person('noa'); const g = await w.club(people), a = (await w.as('ana', 'publish', { text: 'Passo um', audience: 'publico', group: g, media: [] })).id, b = (await w.as('ana', 'publish', { text: 'Passo dois', audience: 'publico', group: g, media: [] })).id;
    const k = (await w.as('ana', 'saveGuide', { id: g, title: 'Começar', course: true, post: a })).id; await w.as('ana', 'guidePost', { id: g, guide: k, post: b, on: true }); await w.as('rui', 'doneLesson', { id: g, guide: k, post: a, on: true });
    expect((await w.as('rui', 'getGuides', { id: g }))[0]).toMatchObject({ course: true, n: 2, done: 1 }); expect((await w.as('rui', 'getGuide', { id: g, guide: k })).ticked).toEqual([a]); expect((await w.as('ana', 'getGuides', { id: g }))[0]).toMatchObject({ done: 0 }); expect((await w.as('ana', 'getGuides', { id: g }))[0]!.taken).toBeUndefined();
    for (const u of people) for (const p of u === 'rui' ? [a, b] : [a]) await w.as(u, 'doneLesson', { id: g, guide: k, post: p, on: true }); expect((await w.as('ana', 'getGuides', { id: g }))[0]!.taken).toEqual({ began: 5, ended: 1 }); expect((await w.as('rui', 'getGuides', { id: g }))[0]!.taken).toBeUndefined();
    await w.as('ana', 'moveLesson', { id: g, guide: k, post: b, move: 'cima' }); expect((await w.as('rui', 'getGuide', { id: g, guide: k })).posts.map((p) => p.id)).toEqual([b, a]); await expect(w.as('rui', 'moveLesson', { id: g, guide: k, post: b, move: 'cima' })).rejects.toThrow();
    await w.as('ana', 'saveGuide', { id: g, guide: k, title: 'Começar', course: false }); await expect(w.as('rui', 'doneLesson', { id: g, guide: k, post: a, on: true })).rejects.toThrow('não está disponível');
  });
});
