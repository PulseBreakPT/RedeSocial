// Desafios por etapas e em equipa, o álbum que fica, e o caminho de uma mentoria.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const D = 864e5, H = 36e5, T0 = Date.UTC(2026, 11, 1, 12);
async function world() {
  const db = createDb(); let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me = ''): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; }, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  for (const h of ['ana', 'rui', 'eva', 'gil']) { createUser(ctx(), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }); db.users.patch(h, { at: now - 200 * D }); }
  const { id: g } = await as('ana', 'createGroup', { name: 'Praia', about: 'Para quem gosta', topic: 'outro', privacy: 'publico', tone: 0, rules: [], askJoin: false, askPost: false }); for (const u of ['rui', 'eva', 'gil']) await as(u, 'joinGroup', { id: g });
  const photo = (owner: string, id: string) => { db.media.put({ id, owner, kind: 'foto', mime: 'image/jpeg', name: 'f.jpg', size: 9, at: now } as never); return { id, kind: 'foto' } as never; };
  const post = (me: string, text: string, more: object = {}) => as(me, 'publish', { text, audience: 'publico', media: [], group: g, ...more } as In<'publish'>);
  const dare = (more: object = {}) => as('ana', 'saveChallenge', { group: g, title: 'Sete dias', about: '', kind: 'fotografia', days: 7, ...more } as In<'saveChallenge'>), see = async (me: string, id: string) => (await as(me, 'getChallenges', { group: g })).find((c) => c.id === id)!;
  return { db, as, pass, post, photo, dare, see, g, ctx, now: () => now, got: (who: string, kind: string) => db.notices.by('user', who).filter((n) => n.kind === kind) };
}

describe('desafios por etapas', () => {
  it('cada publicação fica na sua etapa, e a etapa diz quantas pessoas já lá passaram', async () => {
    const w = await world(), { id } = await w.dare({ steps: ['A tua rua', 'O teu pão'] }); await w.post('rui', 'Aqui', { challenge: id, step: 0 }); await w.post('eva', 'Ali', { challenge: id, step: 0 });
    expect((await w.see('rui', id)).steps).toEqual([{ text: 'A tua rua', n: 2, done: true }, { text: 'O teu pão', n: 0, done: false }]); expect((await w.see('gil', id)).steps![0]!.done).toBe(false);
    expect((await w.as('gil', 'getPosts', { group: w.g, challenge: id })).items[0]!.challenge).toMatchObject({ title: 'Sete dias', step: 'A tua rua' });
  });
  it('não há desafios de uma só etapa nem publicações para uma etapa que não existe', async () => {
    const w = await world(); await expect(w.dare({ steps: ['Só uma'] })).rejects.toThrow('pelo menos duas'); const { id } = await w.dare({ steps: ['Um', 'Dois'] }); await expect(w.post('rui', 'Olá', { challenge: id, step: 5 })).rejects.toThrow('etapa');
  });
});
describe('desafios a dois e em equipa', () => {
  it('chama-se, aceita-se, e o que um faz fica feito para os dois', async () => {
    const w = await world(), { id } = await w.dare({ steps: ['Um', 'Dois'], mode: 'dois' }); await w.as('rui', 'callTeam', { id, who: ['eva'] }); expect(w.got('eva', 'desafioEquipa')).toHaveLength(1);
    const c = await w.see('eva', id); expect(c.calls).toHaveLength(1); await w.as('eva', 'answerTeam', { id, team: c.calls![0]!.id, on: true }); await w.post('rui', 'Feito', { challenge: id, step: 0 });
    expect(await w.see('eva', id)).toMatchObject({ teams: 1, team: { room: 0 }, steps: [{ done: true }, { done: false }] });
  });
  it('a dois são dois, e quem já tem equipa não entra noutra', async () => {
    const w = await world(), { id } = await w.dare({ mode: 'dois' }); await expect(w.as('rui', 'callTeam', { id, who: ['eva', 'gil'] })).rejects.toThrow('só a dois'); await w.as('rui', 'callTeam', { id, who: ['eva'] }); await w.as('eva', 'answerTeam', { id, team: (await w.see('eva', id)).calls![0]!.id, on: true });
    await expect(w.as('gil', 'callTeam', { id, who: ['eva'] })).rejects.toThrow('já está noutra equipa');
  });
  it('recusar não avisa ninguém, e sair desfaz a equipa', async () => {
    const w = await world(), { id } = await w.dare({ mode: 'equipa' }); await w.as('rui', 'callTeam', { id, who: ['eva', 'gil'] }); const before = w.db.notices.by('user', 'rui').length; await w.as('eva', 'answerTeam', { id, team: (await w.see('eva', id)).calls![0]!.id, on: false }); expect(w.db.notices.by('user', 'rui')).toHaveLength(before); expect((await w.see('eva', id)).calls).toEqual([]);
    await w.as('gil', 'answerTeam', { id, team: (await w.see('gil', id)).calls![0]!.id, on: true }); await w.as('rui', 'leaveTeam', { id }); expect((await w.see('rui', id)).team).toBeUndefined(); expect((await w.see('gil', id)).team!.people.map((p) => p.id)).toEqual(['gil']);
  });
  it('quem sai da comunidade ou apaga a conta deixa também a equipa', async () => {
    const w = await world(), { id } = await w.dare({ mode: 'equipa' }); await w.as('rui', 'callTeam', { id, who: ['eva', 'gil'] }); await w.as('eva', 'answerTeam', { id, team: (await w.see('eva', id)).calls![0]!.id, on: true }); await w.as('gil', 'leaveGroup', { id: w.g }); eraseUser(w.ctx('sistema'), 'rui');
    expect(w.db.challenges.get(id)!.teams).toEqual([expect.objectContaining({ people: ['eva'], asked: [] })]);
  });
  it('num desafio de cada um por si não se chama ninguém, e de fora também não', async () => {
    const w = await world(), { id } = await w.dare(); await expect(w.as('rui', 'callTeam', { id, who: ['eva'] })).rejects.toThrow('por si'); const two = (await w.dare({ mode: 'dois' })).id; await w.as('gil', 'leaveGroup', { id: w.g }); await expect(w.as('gil', 'callTeam', { id: two, who: ['eva'] })).rejects.toThrow('comunidade');
  });
});
it('o álbum junta as fotografias de todos por etapas, e o que se apaga sai também dele', async () => {
  const w = await world(), { id } = await w.dare({ steps: ['Um', 'Dois'] }), a = await w.post('rui', 'Uma', { challenge: id, step: 1, media: [w.photo('rui', 'f1')] }); await w.post('eva', 'Outra', { challenge: id, step: 0, media: [w.photo('eva', 'f2')] }); await w.post('gil', 'Solta', { challenge: id, media: [w.photo('gil', 'f3')] });
  const album = await w.as('ana', 'getChallengeAlbum', { id }); expect(album.map((k) => [k.name, k.shots.map((s) => s.media.id)])).toEqual([['Um', ['f2']], ['Dois', ['f1']], ['', ['f3']]]); expect((await w.see('ana', id)).shots).toBe(3);
  await w.as('rui', 'deletePost', { id: a.id }); expect((await w.as('ana', 'getChallengeAlbum', { id })).map((k) => k.name)).toEqual(['Um', '']);
});

describe('o caminho de uma mentoria', () => {
  const start = async () => { const w = await world(); await w.as('ana', 'setMentoring', { id: w.g, on: true }); await w.as('ana', 'offerMentor', { id: w.g, about: 'Guitarra', seats: 1 }); await w.as('rui', 'askMentor', { id: w.g, who: 'ana', note: 'Quero aprender' }); const ask = (await w.as('ana', 'getMentors', { id: w.g })).pairs[0]!.id; await w.as('ana', 'answerMentor', { ask, on: true }); const mine = async (me = 'rui') => (await w.as(me, 'getMentors', { id: w.g })).pairs[0]!; return { ...w, ask, mine }; };
  it('os dois juntam objetivos e marcam-nos como feitos', async () => {
    const w = await start(); await w.as('ana', 'goalMentor', { ask: w.ask, text: 'Três acordes' }); const k = (await w.mine()).goals[0]!; await w.as('rui', 'goalMentor', { ask: w.ask, goal: k.id, done: true }); expect((await w.mine('ana')).goals).toEqual([{ id: k.id, text: 'Três acordes', done: true }]); await w.as('ana', 'goalMentor', { ask: w.ask, goal: k.id, done: false }); expect((await w.mine()).goals[0]!.done).toBe(false); await w.as('ana', 'goalMentor', { ask: w.ask, goal: k.id, drop: true }); expect((await w.mine()).goals).toEqual([]);
    await expect(w.as('eva', 'goalMentor', { ask: w.ask, text: 'Meter-me' })).rejects.toThrow('não é tua');
  });
  it('uma sessão avisa a outra pessoa e lembra as duas uma vez', async () => {
    const w = await start(); await w.as('ana', 'planMentor', { ask: w.ask, at: w.now() + 5 * H, about: 'Escalas' }); expect(w.got('rui', 'mentoriaSessao')).toHaveLength(1); w.pass(H); expect(w.got('rui', 'lembrete')).toHaveLength(0); w.pass(3.5 * H); w.pass(6e4); expect(w.got('rui', 'lembrete')).toHaveLength(1); expect(w.got('ana', 'lembrete')).toHaveLength(1); w.pass(3 * H); expect((await w.mine()).sessions[0]).toMatchObject({ past: true, about: 'Escalas' });
  });
  it('desmarcar avisa, e não se marca para trás nem em cima de outra', async () => {
    const w = await start(); await expect(w.as('ana', 'planMentor', { ask: w.ask, at: w.now() - H })).rejects.toThrow('para vir'); const at = w.now() + 2 * D; await w.as('ana', 'planMentor', { ask: w.ask, at }); await expect(w.as('rui', 'planMentor', { ask: w.ask, at: at + 6e4 })).rejects.toThrow('a essa hora'); await w.as('ana', 'unplanMentor', { ask: w.ask, session: (await w.mine()).sessions[0]!.id }); expect((await w.mine()).sessions).toEqual([]); expect(w.got('rui', 'mentoriaSessao').some((n) => n.text?.startsWith('Afinal'))).toBe(true);
  });
  it('acaba com um obrigado, e sem ele não se avisa ninguém', async () => {
    const w = await start(); await w.as('rui', 'endMentor', { ask: w.ask, thanks: 'Levo muito daqui.' }); expect(w.got('ana', 'mentoriaFim')[0]).toMatchObject({ text: 'Levo muito daqui.' }); const v = await start(); await v.as('rui', 'endMentor', { ask: v.ask }); expect(v.got('ana', 'mentoriaFim')).toHaveLength(0); expect(v.db.mentorships.all()).toEqual([]);
  });
});
