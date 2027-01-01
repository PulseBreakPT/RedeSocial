import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const D = 864e5, H = 36e5, T0 = Date.UTC(2026, 11, 1, 12), open = { audience: 'publico' as const, media: [] };
async function world(group: Partial<In<'createGroup'>> = {}) {
  const db = createDb(); let now = T0; const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; }, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  for (const h of ['ana', 'gil', 'rui', 'eva']) createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h });
  for (const u of db.users.all()) db.users.patch(u.id, { at: now - 200 * D });
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const { id: g } = await as('ana', 'createGroup', { name: 'Horta', about: '', topic: 'Geral', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 1, ...group } as In<'createGroup'>);
  const join = (u: string, role: 'membro' | 'moderador' = 'membro') => db.members.put({ id: `${g}:${u}`, group: g, user: u, state: 'membro', role, at: now });
  const post = async (me: string, text: string, more: object = {}) => as(me, 'publish', { ...open, text, group: g, ...more } as In<'publish'>);
  return { db, g, as, pass, post, join, befriend, now: () => now };
}

describe('guias da comunidade', () => {
  it('quem modera cria e arruma; quem é membro só lê', async () => {
    const w = await world(); w.join('rui'); const { id: p } = await w.post('rui', 'Como podar tomateiros'); await expect(w.as('rui', 'saveGuide', { id: w.g, title: 'Poda' })).rejects.toThrow();
    const { id: a } = await w.as('ana', 'saveGuide', { id: w.g, title: 'Poda', post: p }), { id: b } = await w.as('ana', 'saveGuide', { id: w.g, title: 'Rega' }); await expect(w.as('ana', 'saveGuide', { id: w.g, title: 'poda' })).rejects.toThrow(/Já há/);
    expect(await w.as('rui', 'getGuides', { id: w.g, post: p })).toMatchObject([{ id: a, n: 1, has: true, peek: ['Como podar tomateiros'] }, { id: b, n: 0, has: false }]); await w.as('ana', 'saveGuide', { id: w.g, guide: b, title: 'Rega', move: 'cima' }); expect((await w.as('rui', 'getGuides', { id: w.g })).map((k) => k.id)).toEqual([b, a]);
    await w.as('ana', 'guidePost', { id: w.g, guide: b, post: p, on: true }); expect((await w.as('rui', 'getGuide', { id: w.g, guide: b })).posts.map((k) => k.id)).toEqual([p]); await w.as('ana', 'guidePost', { id: w.g, guide: b, post: p, on: false }); expect((await w.as('rui', 'getGuide', { id: w.g, guide: b })).posts).toEqual([]);
    await w.as('rui', 'deletePost', { id: p }); expect((await w.as('rui', 'getGuide', { id: w.g, guide: a })).n).toBe(0); await w.as('ana', 'dropGuide', { id: w.g, guide: a }); expect((await w.as('rui', 'getGroup', { id: w.g })).guides).toBe(1);
  });
  it('não leva publicações de fora nem se abre a quem não pode ver a comunidade', async () => {
    const w = await world({ privacy: 'privado' }), { id: out } = await w.as('ana', 'publish', { ...open, text: 'Fora' } as In<'publish'>); await expect(w.as('ana', 'saveGuide', { id: w.g, title: 'Poda', post: out })).rejects.toThrow(/desta comunidade/); await expect(w.as('eva', 'getGuides', { id: w.g })).rejects.toThrow();
  });
});
describe('números da comunidade', () => {
  it('só para quem gere, em somas, e com o que está por responder', async () => {
    const w = await world({ nameless: true }); w.join('rui'); w.join('eva'); const { id: a } = await w.post('rui', 'Dúvida', { nameless: true }), { id: b } = await w.post('eva', 'Bom dia'); await w.as('eva', 'comment', { post: a, text: 'Conta lá' });
    await expect(w.as('rui', 'getGroupNumbers', { id: w.g, days: '7' })).rejects.toThrow(); const n = await w.as('ana', 'getGroupNumbers', { id: w.g, days: '7' });
    expect(n).toMatchObject({ active: 2, activeBefore: 0, posts: 2, comments: 1, members: 3, joined: 3 }); expect(n.best.map((p) => p.id)).toEqual([a]); expect(n.quiet.map((p) => p.id)).toEqual([b]); expect(n.days.reduce((t, k) => t + k.n, 0)).toBe(3); expect(n.days).toHaveLength(7); expect(n.peak).toBeUndefined();
  });
});
describe('regras que a comunidade aplica sozinha', () => {
  it('limite por pessoa em 24 horas, sem contar a equipa', async () => {
    const w = await world({ auto: { cap: 2 } }); w.join('rui'); await w.post('rui', 'Um'); await w.post('rui', 'Dois'); await expect(w.post('rui', 'Três')).rejects.toThrow(/até 2 vezes/); for (const t of ['a', 'b', 'c']) await w.post('ana', t); w.pass(D + H); expect((await w.post('rui', 'Três')).status).toBe('publicado');
  });
  it('ligações e primeiras publicações esperam pela equipa, e editar não fura a regra', async () => {
    const w = await world({ auto: { links: true } }); w.join('rui'); const a = await w.post('rui', 'Sem nada'); expect(a.status).toBe('publicado'); expect((await w.post('rui', 'Vê https://exemplo.pt')).status).toBe('pendente'); await expect(w.as('rui', 'editPost', { id: a.id, text: 'Agora https://exemplo.pt' })).rejects.toThrow(/ligaç/); expect((await w.post('ana', 'Vê https://exemplo.pt')).status).toBe('publicado');
    const f = await world({ auto: { first: true } }); f.join('rui'); const b = await f.post('rui', 'Olá'); expect(b.status).toBe('pendente'); await f.as('ana', 'setPost', { id: b.id, do: 'aprovar' }); expect((await f.post('rui', 'Outra')).status).toBe('publicado');
  });
  it('conta nova espera, e quem tem lá um amigo entra logo', async () => {
    const w = await world({ askJoin: true, auto: { friends: true, fresh: 7 } }); await w.befriend('rui', 'ana'); expect((await w.as('rui', 'joinGroup', { id: w.g })).state).toBe('membro'); expect((await w.as('eva', 'joinGroup', { id: w.g })).state).toBe('pedido');
    w.db.users.patch('gil', { at: w.now() - D }); await w.befriend('gil', 'ana'); expect((await w.as('gil', 'joinGroup', { id: w.g })).state).toBe('pedido');
  });
  it('até três perguntas à entrada, todas respondidas', async () => {
    const w = await world({ questions: ['Porque queres entrar?', 'De onde és?'] }); expect((await w.as('rui', 'getGroup', { id: w.g })).questions).toHaveLength(2); await expect(w.as('rui', 'joinGroup', { id: w.g, answers: ['Gosto'] })).rejects.toThrow(/perguntas/);
    await w.as('rui', 'joinGroup', { id: w.g, answers: ['Gosto', 'Braga'] }); expect((await w.as('ana', 'getMembers', { id: w.g })).find((m) => m.person.id === 'rui')?.answers).toEqual([{ q: 'Porque queres entrar?', a: 'Gosto' }, { q: 'De onde és?', a: 'Braga' }]);
    await w.as('ana', 'updateGroup', { id: w.g, questions: [] }); expect((await w.as('eva', 'joinGroup', { id: w.g })).state).toBe('membro');
  });
  it('a pergunta única das comunidades antigas continua a valer', async () => {
    const w = await world({ question: 'Porquê?' }); await expect(w.as('rui', 'joinGroup', { id: w.g })).rejects.toThrow(/pergunta/); expect((await w.as('rui', 'joinGroup', { id: w.g, answer: 'Sim' })).state).toBe('pedido');
  });
});
describe('pausa de um membro', () => {
  it('lê mas não escreve, e volta a poder quando o prazo passa', async () => {
    const w = await world(); w.join('rui'); w.join('gil', 'moderador'); const { id: p } = await w.post('ana', 'Olá'), { id: mine } = await w.post('rui', 'Meu'); await w.as('gil', 'setMember', { id: w.g, who: 'rui', do: 'calar', days: 2 });
    expect((await w.as('rui', 'getPost', { id: p })).canComment).toBe(false); for (const go of [() => w.post('rui', 'x'), () => w.as('rui', 'comment', { post: p, text: 'x' }), () => w.as('rui', 'editPost', { id: mine, text: 'x' }), () => w.as('rui', 'sendMessage', { chat: w.db.chats.by('group', w.g)[0]!.id, text: 'x' })]) await expect(go()).rejects.toThrow();
    expect((await w.as('rui', 'getGroup', { id: w.g })).hush).toBeGreaterThan(w.now()); expect(w.db.notices.by('user', 'rui').some((n) => n.kind === 'moderacao')).toBe(true); w.pass(3 * D); await w.as('rui', 'comment', { post: p, text: 'voltei' });
  });
  it('sair e voltar a entrar não a apaga, e quem modera não passa dos 7 dias', async () => {
    const w = await world(); w.join('rui'); w.join('gil', 'moderador'); await expect(w.as('gil', 'setMember', { id: w.g, who: 'rui', do: 'calar', days: 30 })).rejects.toThrow(/7 dias/); await expect(w.as('gil', 'setMember', { id: w.g, who: 'ana', do: 'calar' })).rejects.toThrow();
    await w.as('ana', 'setMember', { id: w.g, who: 'rui', do: 'calar', days: 3 }); await w.as('rui', 'leaveGroup', { id: w.g }); await expect(w.as('rui', 'joinGroup', { id: w.g })).rejects.toThrow(); w.pass(4 * D); expect((await w.as('rui', 'joinGroup', { id: w.g })).state).toBe('membro');
  });
});
describe('conversas de grupo', () => {
  const chat = async () => { const w = await world(); for (const u of ['rui', 'eva']) await w.befriend('ana', u); const { id } = await w.as('ana', 'createChat', { name: 'Jantar', people: ['rui', 'eva'] }); for (const u of ['rui', 'eva']) w.db.chatMembers.put({ id: `${id}:${u}`, chat: id, user: u, state: 'ativa', at: w.now(), read: 0, got: 0 }); return { ...w, id }; };
  it('a sondagem fecha à hora marcada e deixa o resultado, sem dizer quem votou', async () => {
    const w = await chat(), m = await w.as('ana', 'sendMessage', { chat: w.id, text: 'Onde?', poll: { options: ['Tasca', 'Casa'], hours: 2 } }), [a] = m.poll!.options; await w.as('rui', 'vote', { id: m.id, options: [a!.id] }); w.pass(H); expect(w.db.messages.get(m.id)!.poll!.told).toBeUndefined(); w.pass(H + 6e4); w.pass(6e4);
    const lines = w.db.messages.by('chat', w.id).filter((k) => /perguntou/.test(k.text)); expect(lines.map((k) => k.text)).toEqual(['perguntou «Onde?». Ganhou «Tasca», com 1 de 1 voto.']); await expect(w.as('eva', 'vote', { id: m.id, options: [a!.id] })).rejects.toThrow(/fechou/);
  });
  it('só quem a fez ou administra a fecha antes, e a pergunta corrige-se', async () => {
    const w = await chat(), m = await w.as('rui', 'sendMessage', { chat: w.id, text: 'Onde', poll: { options: ['Tasca', 'Casa'] } }); await w.as('rui', 'editMessage', { id: m.id, text: 'Onde jantamos?' }); expect(w.db.messages.get(m.id)).toMatchObject({ text: 'Onde jantamos?', kind: 'sondagem' }); await expect(w.as('eva', 'closeChatPoll', { id: m.id })).rejects.toThrow();
    await w.as('ana', 'closeChatPoll', { id: m.id }); await w.as('ana', 'closeChatPoll', { id: m.id }); expect(w.db.messages.by('chat', w.id).filter((k) => /Ninguém votou/.test(k.text))).toHaveLength(1);
  });
  it('uma sondagem agendada conta o prazo a partir da hora a que segue', async () => {
    const w = await chat(), at = w.now() + 5 * H, m = await w.as('ana', 'sendMessage', { chat: w.id, text: 'Onde?', at, poll: { options: ['Tasca', 'Casa'], hours: 1 } }); expect(w.db.messages.get(m.id)!.poll!.until).toBe(at + H); await w.as('ana', 'moveScheduled', { id: m.id, at: at + H }); expect(w.db.messages.get(m.id)!.poll!.until).toBe(at + 2 * H);
  });
  it('cada pessoa põe a sua etiqueta e toda a gente a vê', async () => {
    const w = await chat(); await w.as('rui', 'setMyTag', { id: w.id, tag: 'Traz o vinho' }); expect((await w.as('eva', 'getChat', { id: w.id })).tags).toEqual({ rui: 'Traz o vinho' }); await w.as('rui', 'setMyTag', { id: w.id, tag: '' }); expect((await w.as('eva', 'getChat', { id: w.id })).tags).toBeUndefined();
  });
  it('um grupo parecido leva os ajustes, e só a partir de um grupo meu', async () => {
    const w = await chat(); await w.as('ana', 'updateChat', { id: w.id, theme: 'mar', vanish: 24, can: { juntar: true } }); const { id } = await w.as('ana', 'createChat', { name: 'Almoço', people: ['rui'], like: w.id }); expect(w.db.chats.get(id)).toMatchObject({ theme: 'mar', vanish: 24, can: { juntar: true }, owner: 'ana' }); expect(w.db.chats.get(id)!.invited).toEqual(['rui']); await expect(w.as('gil', 'createChat', { name: 'X', people: ['ana'], like: w.id })).rejects.toThrow();
  });
});
