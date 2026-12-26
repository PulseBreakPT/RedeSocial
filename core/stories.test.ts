// Histórias e vídeos: quem vê o quê, correntes, destaques e sons.
import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser, eraseUser } from './people';
import { privacyRetention } from './tick';
import { createDb } from './store';

const T0 = Date.UTC(2026, 5, 10, 12), H = 36e5;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(); let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const story = async (who: string, more: Partial<In<'addStory'>> = {}) => { now += 1000; return (await as(who, 'addStory', { text: 'Olá', tone: 0, audience: 'amigos', stickers: [], ...more })).id; };
  return { db, as, ctx, befriend, story, pass: (ms: number) => { now += ms; } };
}
const join = (text: string, chain?: string) => ({ kind: 'junta' as const, text, y: 0.5, ...(chain && { chain }) });

describe('histórias', () => {
  it('esconde-se uma história, ou todas, de uma pessoa, e só quem a fez o sabe', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const id = await w.story('ana', { but: ['rui', 'ana', 'ninguem'] });
    expect(await w.as('rui', 'getReels', {})).toEqual([]); await expect(w.as('rui', 'viewStory', { id })).rejects.toThrow(/Não encontrámos/);
    const [seen] = await w.as('eva', 'getReels', {}); expect(seen!.stories[0]!.but).toBeUndefined(); expect((await w.as('ana', 'getReels', {}))[0]!.stories[0]!.but!.map((p) => p.id)).toEqual(['rui']);
    await w.as('ana', 'setLink', { who: 'eva', kind: 'oculta', on: true }); expect(await w.as('eva', 'getReels', {})).toEqual([]); expect((await w.as('ana', 'getBlocked', { kind: 'oculta' })).map((p) => p.id)).toEqual(['eva']);
    await w.as('ana', 'setLink', { who: 'eva', kind: 'oculta', on: false }); expect(await w.as('eva', 'getReels', {})).toHaveLength(1);
  });
  it('corrigir a história mantém quem não a vê', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const id = await w.story('ana', { but: ['rui'] }); await w.as('ana', 'editStory', { id, text: 'Olá outra vez', tone: 1, audience: 'publico', stickers: [], but: ['rui'] }); expect(await w.as('rui', 'getReels', { who: 'ana' })).toEqual([]);
  });
  it('mostra as correntes a acontecer, só com histórias que se podem ver', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); await w.story('rui', { stickers: [join('A tua janela')] }); const [c] = await w.as('ana', 'getChains', undefined);
    expect(c).toMatchObject({ text: 'A tua janela', n: 1, mine: false }); await w.story('ana', { stickers: [join('A tua janela', c!.chain)] }); await w.story('eva', { stickers: [join('O teu café')] });
    expect((await w.as('ana', 'getChains', undefined)).map((k) => [k.text, k.n, k.mine])).toEqual([['A tua janela', 2, true], ['O teu café', 1, false]]); expect(await w.as('gil', 'getChains', undefined)).toEqual([]);
    w.pass(25 * H); expect(await w.as('ana', 'getChains', undefined)).toEqual([]);
  });
  it('a capa do destaque é a que se escolheu, e muda se essa história for apagada', async () => {
    const w = world(), a = await w.story('ana', { text: 'primeira' }), b = await w.story('ana', { text: 'segunda' }); await w.as('ana', 'saveHighlight', { name: 'Verão', stories: [a, b], cover: b });
    const cover = async () => (await w.as('ana', 'getProfile', { who: 'ana' })).highlights[0]!.cover!.text; expect(await cover()).toBe('segunda'); await w.as('ana', 'deleteStory', { id: b }); expect(await cover()).toBe('primeira');
  });
});
describe('dados pessoais das histórias', () => {
  it('exporta apenas os vistos, respostas e reações da própria pessoa, incluindo a exportação seletiva', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const sid = await w.story('ana', { audience: 'publico', stickers: [{ kind: 'pergunta', text: 'Como estás?', y: 0.5 }] });
    await w.as('rui', 'viewStory', { id: sid }); await w.as('eva', 'viewStory', { id: sid });
    const sticker = w.db.stories.get(sid)!.stickers[0]!.id;
    await w.as('rui', 'answerSticker', { id: sid, sticker, answer: 'Resposta minha' });
    await w.as('eva', 'answerSticker', { id: sid, sticker, answer: 'Resposta privada de outra pessoa' });
    const all = await w.as('rui', 'exportData', {}), part = await w.as('rui', 'exportData', { parts: ['atividade'] });
    expect(all.historiasVistas).toEqual([w.db.storyViews.get(`${sid}:rui`)]);
    expect(part.historiasVistas).toEqual(all.historiasVistas);
    expect(JSON.stringify(part)).not.toContain('Resposta privada de outra pessoa');
    expect((await w.as('rui', 'exportData', { parts: ['perfil'] })).historiasVistas).toBeUndefined();
  });
  it('apagar uma conta elimina as visualizações dessa pessoa e as das histórias que publicou, sem tocar nas restantes', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('eva', 'ana'); await w.befriend('eva', 'rui'); const a = await w.story('ana', { audience: 'publico' }), b = await w.story('eva', { audience: 'publico' });
    await w.as('rui', 'viewStory', { id: a }); await w.as('ana', 'viewStory', { id: b }); await w.as('rui', 'viewStory', { id: b });
    eraseUser(w.ctx('ana'), 'ana');
    expect(w.db.stories.has(a)).toBe(false); expect(w.db.storyViews.by('story', a)).toEqual([]);
    expect(w.db.storyViews.by('user', 'ana')).toEqual([]); expect(w.db.storyViews.has(`${b}:rui`)).toBe(true);
  });
  it('a conservação elimina restos órfãos antigos mas preserva vistos de histórias e contas existentes', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const a = await w.story('ana', { audience: 'publico' });
    await w.as('rui', 'viewStory', { id: a });
    w.db.storyViews.put({ id: 'semhistoria:eva', story: 'semhistoria', user: 'eva', at: T0, answers: {} });
    w.db.storyViews.put({ id: `${a}:semautor`, story: a, user: 'semautor', at: T0, answers: {} });
    privacyRetention(w.ctx(''));
    expect(w.db.storyViews.all().map(v => v.id)).toEqual([`${a}:rui`]);
  });
});
describe('vídeos', () => {
  const reel = (t: string, more: Partial<In<'publish'>> = {}): In<'publish'> => ({ text: t, audience: 'publico', media: [], short: true, words: { lines: [t], tone: 0, style: 'palavra' }, music: 'pulso', ...more });
  it('os sons mais usados vêm primeiro, e só os que se podem usar', async () => {
    const w = world(), a = (await w.as('ana', 'publish', reel('um'))).id, b = (await w.as('eva', 'publish', reel('dois'))).id; await w.as('gil', 'publish', reel('escondido', { audience: 'eu' })); await w.as('rui', 'publish', reel('três', { sound: b, music: undefined }));
    const all = await w.as('rui', 'getSounds', undefined); expect(all.map((k) => [k.from.id, k.sound.uses])).toEqual([[b, 1], [a, 0]]);
  });
  it('o que há em comum só se mostra entre amigos', async () => {
    const w = world(); await expect(w.as('ana', 'getPair', { who: 'rui' })).rejects.toThrow(/amigos/); await w.befriend('ana', 'rui'); const { id } = await w.as('eva', 'publish', { text: 'Sopa de #abóbora', audience: 'publico', media: [] });
    for (const u of ['ana', 'rui']) await w.as(u, 'react', { id, kind: 'gosto' }); expect((await w.as('ana', 'getPair', { who: 'rui' })).topics).toContain('abobora');
  });
});
