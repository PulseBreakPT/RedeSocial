import { describe, expect, it } from 'vitest';
import { call, ops, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const D = 864e5, T0 = Date.UTC(2026, 11, 1, 12), open = { audience: 'publico' as const, media: [] };
/** A ana manda na comunidade, o gil modera, o rui publica sem nome, a eva é membro e a zoe está de fora. */
async function world(group: Partial<In<'createGroup'>> = {}) {
  const db = createDb(), sent: { to: string[]; what: string }[] = []; let now = T0;
  const env: Env = { online: () => true, emit: (to: string[], e: unknown) => { sent.push({ to: [...to], what: JSON.stringify(e) }); }, push: (to: string, n: unknown) => { sent.push({ to: [to], what: JSON.stringify(n) }); }, dropMedia: () => {}, limits: false, after: (_: number, fn: () => void) => fn() } as unknown as Env;
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; }, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  for (const h of ['ana', 'gil', 'rui', 'eva', 'zoe']) createUser(ctx(''), { name: { ana: 'Ana Alva', gil: 'Gil Gama', rui: 'Ruibarbo Real', eva: 'Eva Esteves', zoe: 'Zoe Zarco' }[h]!, handle: h === 'rui' ? 'ruibarbo' : h, birth: '1990-05-05', id: h });
  const { id: g } = await as('ana', 'createGroup', { name: 'Conversa franca', about: '', topic: 'Geral', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 1, nameless: true, ...group } as In<'createGroup'>);
  for (const u of ['gil', 'rui', 'eva']) db.members.put({ id: `${g}:${u}`, group: g, user: u, state: 'membro', role: u === 'gil' ? 'moderador' : 'membro', at: now });
  const post = async (me: string, text: string, more: object = {}) => (await as(me, 'publish', { ...open, text, group: g, ...more } as In<'publish'>)).id;
  return { db, g, as, pass, post, sent, ctx, now: () => now };
}
const REAL = /rui|Ruibarbo/;
const J = (v: unknown) => JSON.stringify(v ?? null);

describe('publicar sem nome', () => {
  it('nada do que outro membro recebe diz quem foi', async () => {
    const w = await world(), id = await w.post('rui', 'Como é que se pede um aumento sem #medo?', { nameless: true }), c = await w.as('eva', 'comment', { post: id, text: 'Prepara números, conta-me mais' });
    const r = await w.as('rui', 'comment', { post: id, text: 'Obrigado, vou tentar', parent: c.id }); expect(J(r)).not.toMatch(REAL);
    await w.as('rui', 'react', { id: c.id, kind: 'gosto' } as In<'react'>); await w.as('rui', 'setComment', { id: c.id, best: true });
    // As reações são de uma pessoa qualquer da comunidade e têm nome; tudo o resto não pode denunciar.
    w.db.reactions.all().forEach((k) => w.db.reactions.del(k.id)); w.db.notices.by('user', 'eva').filter((n) => n.kind === 'gostoComentario').forEach((n) => w.db.notices.del(n.id));
    const asks: [OpName, unknown][] = [['getPost', { id }], ['getMany', { ids: [id] }], ['getPosts', { group: w.g }], ['getFeed', { scope: 'grupos' }], ['getFeed', { scope: 'para-ti' }], ['getComments', { post: id }], ['getEdits', { id }], ['getWhy', { id }], ['getGroup', { id: w.g }], ['getGroups', undefined], ['getNotices', undefined], ['search', { q: 'aumento' }], ['getFound', { q: 'aumento' }], ['getOutside', {}], ['getRelated', { id }], ['getReposts', { id }], ['getTag', { tag: 'medo' }], ['getShots', undefined], ['getDaily', undefined]];
    for (const [op, input] of asks) { if (!(op in ops)) throw new Error(op); let out: unknown; try { out = await w.as('eva', op, input as never); } catch (e) { out = (e as Error).message; } expect([op, REAL.test(J(out))]).toEqual([op, false]); }
    expect((await w.as('eva', 'getPost', { id })).author).toMatchObject({ id: 'anonimo', name: 'Alguém sem nome' });
    for (const m of w.sent) if (m.to.includes('eva') && !/reagiu|gosto/.test(m.what)) expect(m.what).not.toMatch(REAL);
  });
  it('quem modera vê quem foi, e quem publicou sabe que é sua', async () => {
    const w = await world(), id = await w.post('rui', 'Segredo', { nameless: true });
    expect((await w.as('gil', 'getPost', { id })).veiled?.who?.id).toBe('rui'); expect((await w.as('eva', 'getPost', { id })).veiled).toEqual({}); expect((await w.as('rui', 'getPost', { id })).veiled).toEqual({ mine: true });
  });
  it('responde sem nome na sua publicação e com nome nas dos outros', async () => {
    const w = await world(), id = await w.post('rui', 'Segredo', { nameless: true, alias: 'Nabo Roxo' }), b = await w.post('eva', 'Bom dia'); await w.as('rui', 'comment', { post: id, text: 'Sou eu' }); await w.as('rui', 'comment', { post: b, text: 'Olá' });
    const [mine] = await w.as('eva', 'getComments', { post: id }), [other] = await w.as('eva', 'getComments', { post: b }); expect([mine!.author.name, mine!.own, other!.author.id]).toEqual(['Nabo Roxo', undefined, 'rui']);
    expect((await w.as('rui', 'getComments', { post: id }))[0]).toMatchObject({ own: true, canDelete: true });
  });
  it('bloquear pessoas uma a uma não serve para descobrir', async () => {
    const w = await world(), id = await w.post('rui', 'Segredo', { nameless: true }); await w.as('eva', 'block', { who: 'rui', on: true }); expect((await w.as('eva', 'getPost', { id })).text).toBe('Segredo');
  });
  it('fica na comunidade: quem está de fora não a vê, não se republica nem cita', async () => {
    const w = await world(), id = await w.post('rui', 'Segredo', { nameless: true }); await expect(w.as('zoe', 'getPost', { id })).rejects.toThrow(); expect((await w.as('zoe', 'getPosts', { group: w.g })).items).toHaveLength(0);
    await expect(w.as('eva', 'repost', { id, on: true })).rejects.toThrow(/fica na comunidade/); await expect(w.post('eva', 'olha', { quote: id })).rejects.toThrow(/fica na comunidade/);
    expect((await w.as('rui', 'getPosts', { author: 'rui' })).items).toHaveLength(0);
  });
  it('só onde a comunidade deixa, e só com o que não denuncia', async () => {
    const shut = await world({ nameless: false }); await expect(shut.post('rui', 'Olá', { nameless: true })).rejects.toThrow(/não aceita/);
    const page = await world({ topic: 'Página de clube' }); await expect(page.post('ana', 'Olá', { nameless: true })).rejects.toThrow(/não aceita/);
    const w = await world(); for (const more of [{ place: 'Porto' }, { tagged: ['eva'] }, { co: ['eva'] }, { more: [{ text: 'dois', media: [] }] }, { draft: true }, { at: w.now() + D }]) await expect(w.post('rui', 'Olá', { nameless: true, ...more })).rejects.toThrow();
    await expect(w.as('rui', 'publish', { ...open, text: 'Olá', nameless: true } as In<'publish'>)).rejects.toThrow();
  });
  it('uma alcunha não passa por ninguém nem pela equipa', async () => {
    const w = await world(); for (const alias of ['Eva Esteves', 'eva esteves', '@eva', 'Moderação', 'Equipa Lusorae', '···']) await expect(w.post('rui', 'Olá ' + alias, { nameless: true, alias })).rejects.toThrow();
    const id = await w.post('rui', 'Olá', { nameless: true, alias: 'Nabo Roxo' }); expect((await w.as('eva', 'getPost', { id })).author.name).toBe('Nabo Roxo');
  });
  it('quem publicou edita e apaga; os outros não', async () => {
    const w = await world(), id = await w.post('rui', 'Segredo', { nameless: true }); await expect(w.as('eva', 'editPost', { id, text: 'x' })).rejects.toThrow(); await expect(w.as('eva', 'deletePost', { id })).rejects.toThrow();
    await w.as('rui', 'editPost', { id, text: 'Segredo maior' }); expect((await w.as('eva', 'getPost', { id })).text).toBe('Segredo maior'); await expect(w.as('rui', 'setPost', { id, do: 'fixar' })).rejects.toThrow(); await w.as('rui', 'deletePost', { id }); expect(w.db.posts.has(id)).toBe(false);
  });
  it('uma denúncia chega à equipa com a pessoa certa, e quem denunciou não a fica a saber', async () => {
    const w = await world(), id = await w.post('rui', 'Coisa feia', { nameless: true }); const out = await w.as('eva', 'report', { what: 'publicacao', target: id, reason: 'assedio', note: '' } as In<'report'>); expect(J(out)).not.toMatch(REAL);
    expect(w.db.reports.all()[0]).toMatchObject({ owner: 'rui', target: id }); expect(J(await w.as('eva', 'getMyCases', undefined))).not.toMatch(REAL);
  });
  it('apagar a conta leva também o que saiu sem nome, e os dados exportados trazem-no', async () => {
    const w = await world(), id = await w.post('rui', 'Segredo', { nameless: true }); await w.as('rui', 'comment', { post: id, text: 'Sou eu' }); expect(J(await w.as('rui', 'exportData', {}))).toContain('Segredo');
    eraseUser(w.ctx('rui'), 'rui'); expect(w.db.posts.has(id)).toBe(false); expect(w.db.comments.all()).toHaveLength(0);
  });
  it('a equipa aprova sem a denunciar aos membros', async () => {
    const w = await world({ askPost: true }), id = await w.post('rui', 'Segredo', { nameless: true }); expect(w.db.posts.get(id)!.status).toBe('pendente'); await w.as('gil', 'setPost', { id, do: 'aprovar' });
    expect(J(await w.as('eva', 'getPost', { id }))).not.toMatch(REAL); expect((await w.as('rui', 'getNotices', undefined)).some((n) => n.kind === 'grupoAceite')).toBe(true);
  });
});
