import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const D = 864e5, H = 36e5, T0 = Date.UTC(2026, 11, 1, 12), open = { audience: 'publico' as const, media: [] };
async function world(group: Partial<In<'createGroup'>> = {}) {
  const db = createDb(), gone: string[] = []; let now = T0; const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: (l) => { gone.push(...l); }, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; }, pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  for (const h of ['ana', 'gil', 'rui', 'eva', 'ivo']) createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h });
  for (const u of db.users.all()) db.users.patch(u.id, { at: now - 200 * D });
  const make = async (me: string, more: Partial<In<'createGroup'>> = {}) => (await as(me, 'createGroup', { name: 'Horta', about: '', topic: 'Geral', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 1, ...more } as In<'createGroup'>)).id, g = await make('ana', group);
  const join = (u: string, role: 'membro' | 'moderador' | 'admin' = 'membro', to = g) => db.members.put({ id: `${to}:${u}`, group: to, user: u, state: 'membro', role, at: now });
  const post = async (me: string, text: string, more: object = {}) => as(me, 'publish', { ...open, text, group: g, ...more } as In<'publish'>);
  const told = (u: string, kind: string) => db.notices.by('user', u).filter((n) => n.kind === kind);
  return { db, g, as, pass, post, join, make, told, gone, now: () => now };
}
const photo = (w: Awaited<ReturnType<typeof world>>, id: string, owner: string) => { w.db.media.put({ id, owner, kind: 'foto', name: 'a.jpg', mime: 'image/jpeg', size: 1, at: w.now() } as never); return { id, kind: 'foto' as const }; };

describe('boas-vindas', () => {
  it('menciona só quem chegou e o deixa, e não repete', async () => {
    const w = await world(); w.join('rui'); w.join('eva'); w.join('ivo'); w.db.users.patch('eva', { settings: { ...w.db.users.get('eva')!.settings, privado: true } }); w.db.users.patch('ivo', { birth: '2011-01-01' });
    await expect(w.as('rui', 'getArrivals', { id: w.g })).rejects.toThrow(); const a = await w.as('ana', 'getArrivals', { id: w.g }); expect([a.people.map((p) => p.person.id), a.quiet]).toEqual([['rui'], 2]);
    const { id } = await w.as('ana', 'greet', { id: w.g, text: 'Entrem, entrem.', who: ['rui', 'eva'] }); expect(w.db.posts.get(id)!.text).toBe('Entrem, entrem.\n\n@rui'); expect(w.told('rui', 'mencao')).toHaveLength(1); expect(w.told('eva', 'mencao')).toHaveLength(0);
    expect((await w.as('ana', 'getArrivals', { id: w.g })).people).toEqual([]); await expect(w.as('ana', 'greet', { id: w.g, text: 'Outra', who: ['rui'] })).rejects.toThrow(/recebidas/);
  });
});
describe('sondagens abertas a mais opções', () => {
  it('quem participa junta, sem se saber quem foi, e só se tira o que ninguém escolheu', async () => {
    const w = await world(); w.join('rui'); w.join('eva'); const poll = { options: ['Sábado', 'Domingo'] }, shut = await w.post('ana', 'Quando?', { poll }); await expect(w.as('rui', 'addOption', { id: shut.id, label: 'Sexta' })).rejects.toThrow(/só quem a fez/);
    const { id } = await w.post('ana', 'E onde?', { poll: { ...poll, grow: true, hours: 24 } }), k = await w.as('rui', 'addOption', { id, label: 'Sexta' }); await expect(w.as('eva', 'addOption', { id, label: 'sexta' })).rejects.toThrow(/já lá está/); await expect(w.as('gil', 'addOption', { id, label: 'Quinta' })).rejects.toThrow();
    const seen = (await w.as('eva', 'getPost', { id })).poll!; expect(JSON.stringify(seen)).not.toContain('rui'); expect(seen.options.map((o) => o.label)).toEqual(['Sábado', 'Domingo', 'Sexta']); expect(seen.grow).toBe(true); expect((await w.as('rui', 'getPost', { id })).poll!.options[2]!.drop).toBe(true);
    await w.as('eva', 'vote', { id, options: [k.id] }); await expect(w.as('rui', 'dropOption', { id, option: k.id })).rejects.toThrow(/escolhido/); await expect(w.as('ana', 'dropOption', { id, option: 'a' })).rejects.toThrow(/nasceu/);
    await w.as('ana', 'dropOption', { id, option: k.id }); expect(w.db.votes.by('target', id)).toHaveLength(0); for (const l of ['1', '2', '3']) await w.as('rui', 'addOption', { id, label: l }); await expect(w.as('rui', 'addOption', { id, label: '4' })).rejects.toThrow(/três/); w.pass(25 * H); await expect(w.as('eva', 'addOption', { id, label: 'Tarde' })).rejects.toThrow(/fechou/);
  });
});
describe('publicações que se repetem', () => {
  it('só a equipa; a seguinte nasce limpa, e a fotografia fica enquanto fizer falta', async () => {
    const w = await world(); w.join('rui'); await expect(w.post('rui', 'Semanal', { every: 'semana' })).rejects.toThrow(/equipa/); const m = photo(w, 'm1', 'ana');
    const at = w.now() + H, { id } = await w.post('ana', 'O que plantaram?', { at, every: 'semana', media: [m], poll: { options: ['Alface', 'Couve'], hours: 48, grow: true } }); expect(w.db.posts.get(id)!.poll!.until).toBe(at + 48 * H); w.pass(2 * H); expect(w.db.posts.get(id)!.status).toBe('publicado'); await w.as('rui', 'addOption', { id, label: 'Nabo' });
    const next = w.db.posts.by('status', 'agendado')[0]!; expect(next).toMatchObject({ at: at + 7 * D, every: 'semana', prev: id, media: [{ id: 'm1' }] }); expect(next.poll!.until! - next.at).toBe(48 * H); await w.as('ana', 'deletePost', { id }); expect(w.gone).toEqual([]); expect(w.db.media.has('m1')).toBe(true);
    w.pass(7 * D); const live = w.db.posts.get(next.id)!; expect(live.status).toBe('publicado'); expect(live.every).toBeUndefined(); const last = w.db.posts.by('status', 'agendado')[0]!; await w.as('ana', 'editPost', { id: last.id, every: 'nao' }); w.pass(8 * D); expect(w.db.posts.by('status', 'agendado')).toEqual([]); for (const p of w.db.posts.by('group', w.g)) await w.as('ana', 'deletePost', { id: p.id }); expect(w.gone).toEqual(['m1']);
  });
  it('quem sai da equipa, ou vê a anterior retirada, deixa de publicar sozinho', async () => {
    const w = await world(); w.join('rui', 'moderador'); const a = await w.post('rui', 'Bom dia', { every: 'dia' }); w.db.members.patch(`${w.g}:rui`, { role: 'membro' }); w.pass(D + H); expect(w.db.posts.by('status', 'agendado')).toEqual([]); expect(w.db.posts.by('status', 'rascunho')).toHaveLength(1);
    w.db.members.patch(`${w.g}:rui`, { role: 'moderador' }); const b = await w.post('rui', 'Boa tarde', { every: 'dia' }); await w.as('ana', 'deletePost', { id: b.id }); expect(w.db.posts.by('status', 'agendado')).toEqual([]); expect(w.db.posts.has(a.id)).toBe(true);
  });
  it('o dia 31 cai no fim dos meses mais curtos', async () => { const { nextTime } = await import('./posts'); const d = new Date(nextTime(+new Date(2027, 0, 31, 9), 'mes')); expect([d.getMonth(), d.getDate(), d.getHours()]).toEqual([1, 28, 9]); });
});
describe('várias comunidades de uma vez', () => {
  it('cada uma com as suas regras, e uma só vez no feed', async () => {
    const w = await world(), b = await w.make('gil', { name: 'Bairro', askPost: true }), c = await w.make('gil', { name: 'Couves' }); for (const k of [w.g, b, c]) { w.join('rui', 'membro', k); w.join('eva', 'membro', k); } await w.as('gil', 'pauseGroup', { id: c, on: true, why: 'Obras' });
    const r = await w.post('rui', 'Troco sementes', { also: [b, c], media: [photo(w, 'm2', 'rui')] }); expect(r.also).toMatchObject([{ group: b, status: 'pendente' }, { group: c, why: expect.stringMatching(/pausa/) }]); await w.as('gil', 'setPost', { id: r.also![0]!.id!, do: 'aprovar' });
    for (const scope of ['grupos', 'paraTi']) expect((await w.as('eva', 'getFeed', { scope })).items.filter((p) => p.text === 'Troco sementes')).toHaveLength(1); await w.as('rui', 'deletePost', { id: r.id }); expect(w.gone).toEqual([]); expect((await w.as('eva', 'getFeed', { scope: 'grupos' })).items.map((p) => p.group!.id)).toEqual([b]);
    await expect(w.post('rui', 'Fora', { also: [await w.make('ivo', { name: 'Outra' })] })).rejects.toThrow(/Só quem é da comunidade/); expect(w.db.reports.all()).toEqual([]);
  });
});
describe('regras e alertas', () => {
  it('a palavra vigiada avisa a equipa e não trava nem denuncia ninguém', async () => {
    const w = await world({ watch: 'vendo, preço', nameless: true }); w.join('rui'); w.join('gil', 'moderador'); const a = await w.post('rui', 'Vendo tomates'), b = await w.post('rui', 'Qual é o preço?', { nameless: true }), c = await w.as('rui', 'comment', { post: a.id, text: 'O PREÇO é bom' }); await w.post('ana', 'Vendo eu'); await w.post('rui', 'Vendedor de feira');
    expect(a.status).toBe('publicado'); const l = await w.as('gil', 'getAlerts', { id: w.g }); expect(l.map((k) => [k.comment, k.who.id])).toEqual([[true, 'rui'], [false, 'anonimo'], [false, 'rui']]); expect(w.told('gil', 'grupoAlerta').find((n) => n.key.includes(b.id))!.who).toEqual(['anonimo']); await expect(w.as('rui', 'getAlerts', { id: w.g })).rejects.toThrow();
    expect((await w.as('rui', 'getGroup', { id: w.g })).watch).toBeUndefined(); expect((await w.as('gil', 'getGroup', { id: w.g })).alerts).toBe(3); await w.as('gil', 'clearAlerts', { id: w.g, ids: l.map((k) => k.id) }); await w.as('rui', 'editComment', { id: c.id, text: 'O preço é mesmo bom' }); expect(await w.as('gil', 'getAlerts', { id: w.g })).toEqual([]);
  });
  it('uma regra só atua com todas as condições, e a equipa fica de fora', async () => {
    const w = await world({ combos: [{ on: 'publicacao', when: [{ k: 'membro', n: 7 }, { k: 'ligacao' }], then: 'espera' }, { on: 'tudo', when: [{ k: 'palavra', t: 'casino' }], then: 'recusa', say: 'Aqui não há apostas.' }, { on: 'comentario', when: [{ k: 'curta', n: 4 }], then: 'avisa' }] }); w.join('rui');
    expect((await w.post('rui', 'Olá')).status).toBe('publicado'); expect((await w.post('rui', 'Vê https://exemplo.pt')).status).toBe('pendente'); await expect(w.post('rui', 'Casino grátis')).rejects.toThrow('Aqui não há apostas.'); const p = await w.post('ana', 'O casino fechou'); await expect(w.as('rui', 'comment', { post: p.id, text: 'casino' })).rejects.toThrow(/apostas/);
    await w.as('rui', 'comment', { post: p.id, text: 'Ya' }); expect((await w.as('ana', 'getGroup', { id: w.g })).alerts).toBe(1); const q = await w.post('rui', 'Tudo bem'); await expect(w.as('rui', 'editPost', { id: q.id, text: 'Tudo bem https://exemplo.pt' })).rejects.toThrow(/equipa/); await expect(w.as('rui', 'editPost', { id: q.id, text: 'casino' })).rejects.toThrow(/apostas/);
    w.pass(8 * D); expect((await w.post('rui', 'Vê https://exemplo.pt/b')).status).toBe('publicado'); await expect(w.as('ana', 'updateGroup', { id: w.g, combos: [{ on: 'tudo', when: [{ k: 'palavra' }], then: 'recusa' }] })).rejects.toThrow(/expressões/);
  });
  it('comentários devagar: cada pessoa espera, a equipa não', async () => {
    const w = await world(); w.join('rui'); w.join('eva'); const { id } = await w.post('rui', 'Debate'); await expect(w.as('eva', 'slowPost', { id, secs: 600 })).rejects.toThrow(); await w.as('ana', 'slowPost', { id, secs: 600 }); await w.as('eva', 'comment', { post: id, text: 'Um' }); await expect(w.as('eva', 'comment', { post: id, text: 'Dois' })).rejects.toThrow(/daqui a 10 minutos/);
    await w.as('rui', 'comment', { post: id, text: 'A' }); await w.as('rui', 'comment', { post: id, text: 'B' }); w.pass(600e3); await w.as('eva', 'comment', { post: id, text: 'Dois' }); expect((await w.as('eva', 'getPost', { id })).slow).toBe(600);
  });
});
describe('etiquetas, avisos e anotações', () => {
  it('quem chega e quem mais participa, sem contar o que saiu sem nome', async () => {
    const w = await world({ auto: { badges: true }, nameless: true }); w.join('rui'); w.join('eva'); w.pass(20 * D); w.join('gil'); for (let k = 0; k < 3; k++) { await w.post('rui', `Dia ${k}`); await w.post('eva', `Segredo ${k}`, { nameless: true }); await w.post('eva', `Mais ${k}`, { nameless: true }); w.pass(D); }
    const tags = Object.fromEntries((await w.as('ana', 'getMembers', { id: w.g })).map((m) => [m.person.id, m.tag])); expect(tags).toEqual({ ana: undefined, rui: 'ativo', eva: undefined, gil: 'novo' }); expect((await w.as('ana', 'getPosts', { group: w.g })).items.find((p) => p.text === 'Dia 0')!.tag).toBe('ativo');
  });
  it('tudo, destaques ou nada', async () => {
    const w = await world(); for (const u of ['rui', 'eva', 'gil']) w.join(u); await w.as('rui', 'setGroupNews', { id: w.g, news: 'tudo' }); await w.as('eva', 'setGroupNews', { id: w.g, news: 'nada' }); expect((await w.as('gil', 'getGroup', { id: w.g })).news).toBe('destaques');
    const a = await w.post('ana', 'Um'), b = await w.post('ana', 'Dois'); expect(w.told('rui', 'grupoPublicou')).toHaveLength(1); expect(w.told('gil', 'grupoPublicou')).toEqual([]); await w.as('ana', 'setPost', { id: a.id, do: 'fixarNoGrupo' }); await w.as('ana', 'setPost', { id: b.id, do: 'fixarNoGrupo' });
    expect([w.told('gil', 'grupoDestaque').length, w.told('rui', 'grupoDestaque').length, w.told('eva', 'grupoDestaque').length]).toEqual([1, 1, 0]); await w.as('rui', 'leaveGroup', { id: w.g }); await w.post('ana', 'Três'); expect(w.told('rui', 'grupoPublicou')).toHaveLength(1);
  });
  it('as anotações são da equipa, a pessoa leva-as nos seus dados, e apagam-se num ano', async () => {
    const w = await world(); w.join('rui'); w.join('gil', 'moderador'); w.join('eva', 'moderador'); const { id } = await w.as('gil', 'addMemberNote', { id: w.g, who: 'rui', text: 'Avisado por causa de vendas' }); await expect(w.as('rui', 'getMemberNotes', { id: w.g, who: 'rui' })).rejects.toThrow(); await expect(w.as('gil', 'addMemberNote', { id: w.g, who: 'eva', text: 'Nada disto' })).rejects.toThrow(/cargo/);
    expect((await w.as('eva', 'getMemberNotes', { id: w.g, who: 'rui' }))[0]).toMatchObject({ text: 'Avisado por causa de vendas', by: { id: 'gil' }, drop: false }); await expect(w.as('eva', 'dropMemberNote', { note: id })).rejects.toThrow(); const mine = await w.as('rui', 'exportData', {}) as { anotacoesDasComunidades: object[] }; expect(mine.anotacoesDasComunidades).toMatchObject([{ comunidade: 'Horta', texto: 'Avisado por causa de vendas' }]); expect(JSON.stringify(mine.anotacoesDasComunidades)).not.toContain('gil');
    expect((await w.as('ana', 'getMembers', { id: w.g })).find((m) => m.person.id === 'rui')!.notes).toBe(1); w.pass(366 * D); expect(w.db.memberNotes.all()).toEqual([]);
  });
});
describe('calendário, pausa e página', () => {
  it('a equipa vê e muda o que os outros marcaram; quem é membro não', async () => {
    const w = await world(); w.join('rui'); w.join('gil', 'moderador'); const at = w.now() + 2 * D, { id } = await w.post('gil', 'Feira', { at }), mine = await w.post('rui', 'Segredo meu', { at }); await expect(w.as('rui', 'getGroupCalendar', { id: w.g })).rejects.toThrow(); const c = await w.as('ana', 'getGroupCalendar', { id: w.g }); expect(c.map((p) => p.id)).toEqual([id]);
    await expect(w.as('ana', 'planPost', { id: mine.id, drop: true })).rejects.toThrow(); await w.as('ana', 'planPost', { id, at: at + D }); expect(w.db.posts.get(id)!.at).toBe(at + D); expect(w.told('gil', 'grupoMudou')).toHaveLength(1); await w.as('ana', 'planPost', { id, drop: true }); expect(w.db.posts.get(id)!.status).toBe('rascunho');
  });
  it('a pausa da equipa não a cala, acaba no prazo e não levanta a do Lusorae', async () => {
    const w = await world(); w.join('rui'); w.join('gil', 'moderador'); await expect(w.as('gil', 'pauseGroup', { id: w.g, on: true, why: 'Férias' })).rejects.toThrow(); await w.as('ana', 'pauseGroup', { id: w.g, on: true, why: 'Férias', days: 3 }); await expect(w.post('rui', 'Olá')).rejects.toThrow(/Férias/); await w.post('gil', 'Voltamos segunda'); expect(await w.as('rui', 'getGroup', { id: w.g })).toMatchObject({ frozen: 'Férias', pause: { until: expect.any(Number) } });
    w.pass(4 * D); await w.post('rui', 'Olá'); w.db.groups.patch(w.g, { frozen: { at: w.now(), by: 'x', why: 'Moderação' } }); await expect(w.as('ana', 'pauseGroup', { id: w.g, on: false })).rejects.toThrow(/Lusorae/); await expect(w.post('ana', 'Nada')).rejects.toThrow(/Moderação/);
  });
  it('uma página só se junta por quem administra as duas', async () => {
    const w = await world(), p = await w.make('gil', { name: 'Clube', topic: 'Página de clube' }); await expect(w.as('ana', 'linkPage', { id: w.g, page: p, on: true })).rejects.toThrow(); w.join('ana', 'admin', p); expect((await w.as('ana', 'getMyPages', { id: w.g })).map((k) => k.id)).toEqual([p]); await w.as('ana', 'linkPage', { id: w.g, page: p, on: true });
    expect((await w.as('eva', 'getGroup', { id: w.g })).pages!.map((k) => k.name)).toEqual(['Clube']); expect((await w.as('eva', 'getGroup', { id: p })).pages!.map((k) => k.name)).toEqual(['Horta']); await w.as('ana', 'updateGroup', { id: w.g, privacy: 'secreto' }); expect((await w.as('eva', 'getGroup', { id: p })).pages).toBeUndefined(); await w.as('gil', 'deleteGroup', { id: p }); expect(w.db.groups.get(w.g)!.pages).toEqual([]);
  });
});
describe('de privada a pública', () => {
  it('avisa, espera três dias e o que lá estava fica para quem lá estava', async () => {
    const w = await world({ privacy: 'privado' }); w.join('rui'); w.join('gil', 'moderador'); const old = await w.post('rui', 'Só entre nós', { media: [photo(w, 'm3', 'rui')] }); w.pass(H); await w.as('ana', 'updateGroup', { id: w.g, privacy: 'publico' });
    expect(w.db.groups.get(w.g)!.privacy).toBe('privado'); expect(w.told('rui', 'grupoMudou')).toHaveLength(1); await w.as('ana', 'updateGroup', { id: w.g, privacy: 'privado' }); w.pass(4 * D); expect(w.db.groups.get(w.g)!.privacy).toBe('privado'); await w.as('ana', 'updateGroup', { id: w.g, privacy: 'publico' }); w.pass(3 * D + H); expect(w.db.groups.get(w.g)!.privacy).toBe('publico');
    const now = await w.post('rui', 'Já para todos'), see = async (u: string) => (await w.as(u, 'getPosts', { group: w.g })).items.map((p) => p.id), { canReadMedia } = await import('./mediaAccess'), look = (me: string) => canReadMedia({ db: w.db, me, now: w.now(), env: { limits: false } as never }, 'm3');
    expect(await see('eva')).toEqual([now.id]); await w.as('eva', 'joinGroup', { id: w.g }); expect(await see('eva')).toEqual([now.id]); expect(await see('rui')).toEqual([now.id, old.id]); expect([look('eva'), look('gil')]).toEqual([false, true]); await expect(w.as('eva', 'getPost', { id: old.id })).rejects.toThrow();
  });
  it('as conversas dos canais também ficam para trás', async () => {
    const w = await world({ privacy: 'privado' }); w.join('rui'); const chat = w.db.chats.by('group', w.g)[0]!.id; await w.as('rui', 'sendMessage', { chat, text: 'Antes' } as In<'sendMessage'>); await w.as('ana', 'updateGroup', { id: w.g, privacy: 'publico' }); w.pass(4 * D); await w.as('eva', 'joinGroup', { id: w.g }); await w.as('rui', 'sendMessage', { chat, text: 'Depois' } as In<'sendMessage'>);
    const said = async (u: string) => (await w.as(u, 'getMessages', { chat })).items.map((m) => m.text); expect(await said('eva')).toEqual(['Depois']); expect(await said('rui')).toContain('Antes');
  });
});
