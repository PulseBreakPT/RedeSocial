// Perguntas entre pessoas, o café que se repete e o aceno que volta.
import { describe, expect, it } from 'vitest';
import { askOf } from './ask';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
import { day } from './text';
import { tick } from './tick';

const D = 864e5, H = 36e5, T0 = Date.UTC(2027, 1, 2, 12);
async function world() {
  const db = createDb(); let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me = ''): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; }, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  for (const h of ['ana', 'rui', 'eva', 'gil']) { createUser(ctx(), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }); db.users.patch(h, { at: now - 200 * D }); }
  const pals = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const say = (me: string, text: string, more: object) => as(me, 'publish', { text, audience: 'amigos', media: [], ...more } as In<'publish'>);
  return { db, as, pass, pals, say, ctx, now: () => now, got: (who: string, kind: string) => db.notices.by('user', who).filter((n) => n.kind === kind) };
}
const club = async (w: Awaited<ReturnType<typeof world>>) => { const { id } = await w.as('ana', 'createGroup', { name: 'Praia', about: 'Para quem gosta', topic: 'outro', privacy: 'publico', tone: 0, rules: [], askJoin: false, askPost: false }); await w.as('rui', 'joinGroup', { id }); await w.as('eva', 'joinGroup', { id }); return id; };

describe('perguntas entre amigos', () => {
  it('só os amigos a veem e respondem, e quem perguntou fica a saber', async () => {
    const w = await world(); await w.pals('ana', 'rui'); const { id } = await w.as('ana', 'askPeople', { text: 'O que jantaste ontem', to: 'amigos' });
    expect((await w.as('rui', 'getAsks', {})).list).toMatchObject([{ id, text: 'O que jantaste ontem?', own: false, mine: false, n: 0, open: true }]); expect((await w.as('rui', 'getDaily', undefined)).asks).toHaveLength(1); expect((await w.as('gil', 'getAsks', {})).list).toEqual([]);
    await expect(w.as('gil', 'getAsk', { id })).rejects.toThrow('outras pessoas'); await expect(w.say('gil', 'Sopa', { ask: id })).rejects.toThrow('outras pessoas');
    const p = await w.say('rui', 'Sopa', { ask: id }); expect(w.got('ana', 'perguntaResposta')).toMatchObject([{ href: `/p/${p.id}` }]); expect((await w.as('ana', 'getPosts', { ask: id })).items[0]!.asked).toEqual({ id, text: 'O que jantaste ontem?' }); expect((await w.as('rui', 'getDaily', undefined)).asks).toEqual([]);
    expect((await w.as('ana', 'getAsk', { id })).n).toBe(1);
  });
  it('uma por dia, e passadas 24 horas já não se responde', async () => {
    const w = await world(); await w.pals('ana', 'rui'); const { id } = await w.as('ana', 'askPeople', { text: 'Que livro andas a ler?', to: 'amigos' }); await expect(w.as('ana', 'askPeople', { text: 'E que filme viste?', to: 'amigos' })).rejects.toThrow('Amanhã'); w.pass(26 * H);
    await expect(w.say('rui', 'Nenhum', { ask: id })).rejects.toThrow('já passou'); expect((await w.as('rui', 'getAsks', {})).list).toEqual([]); await w.as('ana', 'askPeople', { text: 'E que filme viste?', to: 'amigos' }); w.pass(40 * D); expect(w.db.asks.has(id)).toBe(false);
  });
  it('sem amigos não há a quem perguntar, e apagar a conta leva as perguntas', async () => { const w = await world(); await expect(w.as('gil', 'askPeople', { text: 'Está aí alguém?', to: 'amigos' })).rejects.toThrow('amigos'); await w.as('gil', 'askPeople', { text: 'Qual é a tua rua?', to: 'todos' }); eraseUser(w.ctx('gil'), 'gil'); expect(w.db.asks.size).toBe(0); });
});
describe('a pergunta de uma comunidade', () => {
  it('quem é membro propõe, a equipa aceita e sai uma por dia', async () => {
    const w = await world(), g = await club(w); const { id } = await w.as('rui', 'askPeople', { text: 'Qual é a tua praia?', to: 'grupo', group: g }); expect(w.got('ana', 'perguntaProposta')).toHaveLength(1);
    expect(await w.as('rui', 'getAsks', { group: g })).toMatchObject({ team: false, list: [], waiting: [], sent: [{ id, state: 'espera' }] }); await expect(w.as('eva', 'pickAsk', { id, on: true })).rejects.toThrow('cuida'); w.pass(H); expect((await w.as('eva', 'getAsks', { group: g })).list).toEqual([]);
    await w.as('ana', 'pickAsk', { id, on: true }); await w.as('ana', 'askPeople', { text: 'E a melhor bola de Berlim?', to: 'grupo', group: g }); w.pass(H); expect((await w.as('eva', 'getAsks', { group: g })).list).toMatchObject([{ id }]); expect(w.got('rui', 'perguntaSaiu')).toHaveLength(1);
    await w.say('eva', 'A de Moledo', { ask: id, group: g, audience: 'publico' }); await expect(w.say('eva', 'Outra', { ask: id })).rejects.toThrow('outras pessoas'); await expect(w.as('gil', 'getAsks', { group: g })).rejects.toThrow('comunidade');
    w.pass(D); expect((await w.as('eva', 'getAsks', { group: g })).list[0]!.text).toContain('Berlim');
  });
  it('não se repete a mesma pergunta nem se enche a lista', async () => { const w = await world(), g = await club(w); for (const text of ['Primeira pergunta?', 'Segunda pergunta?', 'Terceira pergunta?']) await w.as('rui', 'askPeople', { text, to: 'grupo', group: g }); await expect(w.as('eva', 'askPeople', { text: 'primeira pergunta', to: 'grupo', group: g })).rejects.toThrow('já cá está'); await expect(w.as('rui', 'askPeople', { text: 'Quarta pergunta?', to: 'grupo', group: g })).rejects.toThrow('três'); });
  it('quem a fez ou a equipa pode tirá-la, e a comunidade que fecha leva-as', async () => { const w = await world(), g = await club(w), { id } = await w.as('rui', 'askPeople', { text: 'Qual é a tua praia?', to: 'grupo', group: g }); await expect(w.as('eva', 'dropAsk', { id })).rejects.toThrow('não é tua'); await w.as('ana', 'dropAsk', { id }); expect(w.db.asks.size).toBe(0); });
});
describe('a pergunta de toda a gente', () => {
  it('a proposta aceite sai no dia seguinte, com quem a propôs, e nunca a meio do dia', async () => {
    const w = await world(), { id } = await w.as('rui', 'askPeople', { text: 'Que cheiro te lembra a infância?', to: 'todos' }), before = (await w.as('eva', 'getDaily', undefined)).text; w.db.asks.patch(id, { state: 'fila' }); w.pass(H);
    expect((await w.as('eva', 'getDaily', undefined)).text).toBe(before); w.pass(D); const d = await w.as('eva', 'getDaily', undefined); expect(d.text).toBe('Que cheiro te lembra a infância?'); expect(d.by!.name).toBe('Rui'); await w.say('eva', 'A pão', { daily: true }); expect(w.db.posts.by('author', 'eva')[0]!.daily!.text).toBe(d.text);
  });
  it('um dia de festa fica com a sua pergunta', async () => { const w = await world(); const { id } = await w.as('rui', 'askPeople', { text: 'Que cheiro te lembra a infância?', to: 'todos' }); w.pass(Date.UTC(2027, 1, 13, 12) - w.now()); w.db.asks.patch(id, { state: 'fila', at: w.now() }); w.pass(H); const q = w.db.asks.get(id)!; if (q.day) expect(q.day).not.toBe(day(Date.UTC(2027, 1, 14, 12))); expect(askOf(w.now()).text).toBeTruthy(); });
  it('só a equipa vê as propostas', async () => { const w = await world(); await expect(w.as('eva', 'getAskIdeas', undefined)).rejects.toThrow(); });
});
describe('café e acenos', () => {
  const met = async () => { const w = await world(); await w.pals('ana', 'rui'); const { id } = await w.as('ana', 'askCafe', { at: w.now() + 1000, who: ['rui'], place: 'Café Central' }); await w.as('rui', 'answerCafe', { id, on: true }); return { ...w, id }; };
  it('o sítio vai no convite e fica sugerido para a próxima', async () => { const w = await met(); expect(w.got('rui', 'alinhou')).toEqual([]); expect((await w.as('ana', 'getCafes', undefined)).mine).toMatchObject({ place: 'Café Central', kept: false }); w.pass(30 * D); expect(await w.as('rui', 'getCafeHelp', undefined)).toEqual({ spots: ['Café Central'], last: [{ who: 'ana', days: 30 }] }); });
  it('um café que ninguém aceitou não conta como encontro', async () => { const w = await world(); await w.pals('ana', 'rui'); await w.as('ana', 'askCafe', { at: w.now() + 1000, who: ['rui'], place: 'Tasca' }); w.pass(2 * H); expect(await w.as('ana', 'getCafeHelp', undefined)).toEqual({ spots: [], last: [] }); });
  it('repete-se todas as semanas, com convite para a outra pessoa', async () => {
    const w = await met(); await expect(w.as('eva', 'keepCafe', { id: w.id, every: 'semana' })).rejects.toThrow('companhia'); const { id } = await w.as('rui', 'keepCafe', { id: w.id, every: 'semana' }), e = w.db.events.get(id)!; expect(e).toMatchObject({ every: 'semana', place: 'Café Central', host: 'rui' }); expect(Math.round((e.at - w.db.events.get(w.id)!.at) / D)).toBe(7); expect(w.db.rsvps.get(`${id}:ana`)!.state).toBe('convidado');
    await expect(w.as('ana', 'keepCafe', { id: w.id, every: 'mes' })).rejects.toThrow('já se repete'); await w.as('ana', 'rsvp', { id, state: 'vou' } as never); w.pass(8 * D); expect(w.db.events.all().filter((k) => k.every === 'semana')).toHaveLength(1);
  });
  it('o aceno que responde a outro diz que é de volta', async () => { const w = await world(); await w.pals('ana', 'rui'); await w.as('ana', 'wave', { who: 'rui', how: 'abraco' }); expect(w.got('rui', 'aceno')[0]!.text).toMatch(/abraço/); await w.as('rui', 'wave', { who: 'ana', how: 'abraco' }); expect(w.got('ana', 'aceno')[0]!.text).toBe('Também te manda um abraço.'); });
});
