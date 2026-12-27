import { describe, expect, it } from 'vitest';
import { perViewer } from '../src/lib/sense';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const D = 864e5, T0 = Date.UTC(2026, 11, 1, 12), open = { audience: 'publico' as const, media: [] };
function world() {
  const db = createDb(); let now = T0; const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  for (const h of ['ana', 'rui', 'eva', 'gil']) createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h });
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (me: string, text: string, more: object = {}) => { now += 1000; return (await as(me, 'publish', { ...open, text, ...more } as In<'publish'>)).id; };
  return { db, as, pass, befriend, post, now: () => now };
}

describe('descobrir até ao fim', () => {
  it('a pesquisa dá tudo, página a página, sem repetir', async () => {
    const w = world(); for (let k = 0; k < 47; k++) await w.post('rui', `Bifana ${k}`); const top = await w.as('ana', 'search', { q: 'bifana' }); expect([top.posts.length, top.total]).toEqual([6, 47]);
    const got: string[] = []; let after: string | undefined; do { const p = await w.as('ana', 'getFound', { q: 'bifana', ...(after && { after }) }); got.push(...p.items.map((k) => k.id)); after = p.next; } while (after); expect([got.length, new Set(got).size]).toEqual([47, 47]);
  });
  it('explorar também continua, e respeita as palavras silenciadas', async () => {
    const w = world(); for (let k = 0; k < 30; k++) await w.post('rui', `Mar ${k}`); await w.post('rui', 'Falar de futebol'); const all = async () => { const a = await w.as('ana', 'getOutside', {}), b = await w.as('ana', 'getOutside', { after: a.next! }); return [...a.items, ...b.items].map((p) => p.text); }; expect(await all()).toHaveLength(31);
    await w.as('ana', 'updateSettings', { palavras: ['futebol'] } as In<'updateSettings'>); expect(await all()).not.toContain('Falar de futebol'); expect((await w.as('ana', 'getFound', { q: 'futebol' })).items).toHaveLength(0);
  });
});
describe('comentários', () => {
  it('responder a uma resposta fica ligado a ela e avisa quem a escreveu', async () => {
    const w = world(), id = await w.post('ana', 'Olá'), c = await w.as('rui', 'comment', { post: id, text: 'Primeiro' }), r = await w.as('eva', 'comment', { post: id, text: 'Resposta', parent: c.id }), z = await w.as('gil', 'comment', { post: id, text: 'À Eva', parent: r.id });
    const list = (await w.as('ana', 'getComments', { post: id })).flatMap((k) => [k, ...k.replies]), last = list.find((k) => k.id === z.id)!; expect(last.parent).toBe(c.id); expect(last.to).toEqual({ id: r.id, name: 'Eva' }); expect(list.find((k) => k.id === r.id)!.to).toBeUndefined(); expect((await w.as('eva', 'getNotices', undefined)).some((n) => n.kind === 'resposta' && n.who.some((p) => p.id === 'gil'))).toBe(true);
  });
});
describe('guardados', () => {
  it('a nota é só minha, a coleção tem capa e o que desapareceu diz-se', async () => {
    const w = world(), a = await w.post('rui', 'Receita de bacalhau'), b = await w.post('rui', 'Vai sumir'), { id: box } = await w.as('ana', 'saveBox', { name: 'Receitas' }); await w.as('ana', 'save', { id: a, on: true, box, note: 'Para o Natal' }); await w.as('ana', 'save', { id: b, on: true, box, note: 'Era boa' });
    expect((await w.as('ana', 'getPost', { id: a })).savedNote).toBe('Para o Natal'); expect((await w.as('rui', 'getPost', { id: a })).savedNote).toBeUndefined();
    await w.as('rui', 'setPost', { id: b, do: 'arquivar' }); expect((await w.as('ana', 'getBoxes', undefined))[0]).toMatchObject({ count: 1, cover: { text: 'Receita de bacalhau' } }); expect(await w.as('ana', 'getLostSaves', undefined)).toMatchObject([{ id: b, note: 'Era boa' }]); expect(await w.as('ana', 'dropLostSaves', undefined)).toEqual({ n: 1 }); expect(await w.as('ana', 'getLostSaves', undefined)).toEqual([]); expect((await w.as('ana', 'getPost', { id: a })).saved).toBe(true);
  });
});
describe('eventos', () => {
  const base = { name: 'Magusto', about: '', at: T0 + 3 * D, place: 'Porto', audience: 'publico' as const, tone: 0 };
  it('o programa fica por ordem de escrita e só aceita horas', async () => {
    const w = world(); await expect(w.as('ana', 'saveEvent', { ...base, plan: [{ at: '25:00', what: 'x' }] })).rejects.toThrow(/18:30/); const { id } = await w.as('ana', 'saveEvent', { ...base, plan: [{ at: '9:30', what: 'Lume' }, { at: '18:00', what: 'Castanhas' }] }); expect((await w.as('rui', 'getEvent', { id })).plan).toEqual([{ at: '09:30', what: 'Lume' }, { at: '18:00', what: 'Castanhas' }]);
    await w.as('ana', 'saveEvent', { ...base, id, plan: [] }); expect((await w.as('rui', 'getEvent', { id })).plan).toBeUndefined();
  });
  it('adiar pergunta outra vez os dias, sem perder quem ia', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', base); await w.as('rui', 'rsvp', { id, state: 'vou' }); const days = [T0 + 10 * D, T0 + 11 * D]; await w.as('ana', 'saveEvent', { ...base, id, days }); const e = await w.as('rui', 'getEvent', { id }); expect([e.was, e.mine, e.days!.length]).toEqual([base.at, 'talvez', 2]);
    expect((await w.as('rui', 'getNotices', undefined)).some((n) => n.text === 'Foi adiado. Diz em que dias podes.')).toBe(true); await w.as('rui', 'voteDays', { id, days: [e.days![1]!.id] }); await w.as('ana', 'pickDay', { id, day: e.days![1]!.id }); expect(await w.as('rui', 'getEvent', { id })).toMatchObject({ at: days[1], was: base.at, mine: 'vou' });
  });
});
describe('avisos', () => {
  it('o que espera resposta fica à parte e desaparece quando se resolve', async () => {
    const w = world(); await w.as('rui', 'setFriend', { who: 'ana', on: true }); await w.as('eva', 'setFriend', { who: 'ana', on: true }); expect((await w.as('ana', 'getNotices', undefined)).filter((n) => n.open)).toHaveLength(2);
    await w.as('ana', 'setFriend', { who: 'rui', on: true }); await w.as('eva', 'setFriend', { who: 'ana', on: false }); expect((await w.as('ana', 'getNotices', undefined)).filter((n) => n.kind === 'amizade').map((n) => [n.who.map((p) => p.id), n.open])).toEqual([[['rui'], undefined]]);
  });
});
describe('memórias', () => {
  it('a linha do tempo filtra por pessoa e deixa de lembrar o que se pede', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const a = await w.post('ana', 'Com o Rui', { tagged: ['rui'] }), b = await w.post('ana', 'Sozinha'); const ids = async (i: In<'getTimeline'> = {}) => (await w.as('ana', 'getTimeline', i)).items.map((k) => k.id); expect(await ids()).toEqual(expect.arrayContaining([a, b, 'rui', 'eva'])); expect((await ids({ who: 'rui' })).sort()).toEqual([a, 'rui'].sort());
    await w.as('ana', 'hideMemory', { id: 'rui', on: true }); expect((await ids()).sort()).toEqual([b, 'eva'].sort()); expect((await w.as('ana', 'getTimeline', {})).hidden).toEqual([{ id: 'rui', name: 'Rui' }]); w.pass(365 * D); expect((await w.as('ana', 'getMemories', undefined)).years.flatMap((y) => y.posts.map((p) => p.id))).toEqual([b]);
    await w.as('ana', 'hideMemory', { id: 'rui', on: false }); expect(await ids()).toContain(a);
  });
});
describe('comunidades e diretos', () => {
  it('o histórico diz quem decidiu o quê, e só a equipa o vê', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', { name: 'Hortas', about: 'Terra', privacy: 'publico', rules: [], topic: '', askJoin: false, askPost: false, tone: 0 } as In<'createGroup'>); await w.as('rui', 'joinGroup', { id }); await w.as('ana', 'setMember', { id, who: 'rui', do: 'banir' }); expect(await w.as('ana', 'getGroupLog', { id })).toMatchObject([{ do: 'banir', by: { id: 'ana' }, who: { id: 'rui' } }]); await w.as('eva', 'joinGroup', { id }); await expect(w.as('eva', 'getGroupLog', { id })).rejects.toThrow();
  });
  it('a imagem baixa com muita gente e o som nunca desaparece', () => { expect(perViewer(1)).toEqual({ video: 1_500_000, audio: 48_000, scale: 1 }); expect(perViewer(5).video).toBe(800_000); expect(perViewer(24)).toEqual({ video: 166_667, audio: 24_000, scale: 4 }); expect(perViewer(0).video).toBe(1_500_000); });
});

it('a cronologia não revela marcações pendentes de terceiros',async()=>{const w=world();await w.befriend('ana','rui');await w.befriend('ana','eva');await w.befriend('rui','eva');await w.as('eva','updateSettings',{marcas:'pedir'});const post=await w.post('ana','Com amigos',{tagged:['rui','eva']});const pending=await w.as('rui','getTimeline',{who:'eva'});expect(pending.items.map(p=>p.id)).not.toContain(post);await w.as('eva','answerTag',{id:post,on:true});expect((await w.as('rui','getTimeline',{who:'eva'})).items.map(p=>p.id)).toContain(post);});
