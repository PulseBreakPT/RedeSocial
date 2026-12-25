// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { copies, type Shelf } from '../copias';
import type { Copy, Ctx, Env } from '../ctx';
import { call, office, ops, type In, type OpName, type Out } from '../index';
import { createUser, eraseUser } from '../people';
import { createDb } from '../store';
import { OFFICE } from '../escritorio';
import { ronda } from './index';

const D = 864e5, H = 36e5, T0 = Date.UTC(2026, 11, 10, 12), nil = undefined as never;
function world() {
  const db = createDb(); let now = T0; const closed: string[] = [], lost: string[] = [], kept: { list: Copy[]; body: Map<string, Uint8Array<ArrayBuffer>> } = { list: [], body: new Map() };
  const shelf: Shelf = { list: async () => [...kept.list], async put(c, b) { kept.list.push(c); kept.body.set(c.id, b); }, get: async (i) => kept.body.get(i), async note(c) { kept.list = kept.list.map((k) => (k.id === c.id ? c : k)); }, async drop(i) { kept.list = kept.list.filter((k) => k.id !== i); kept.body.delete(i); } };
  const minutes = Array.from({ length: 60 }, () => ({ n: 0, bad: 0, ms: 0 }));
  const env: Env = { online: (u) => u === 'rui', emit: () => {}, push: () => {}, dropMedia: (i) => { lost.push(...i); }, limits: false, after: () => {}, signOut: (u) => { closed.push(u); return 1; }, access: () => ({ sessions: 1, two: false }), status: () => ({ kind: 'servidor', since: T0, store: 'SQLite', services: [], minutes }), copies: copies(db, {}, shelf, () => ctx('sistema')), watch: (team) => ({ sessions: team.map((u) => ({ id: `s-${u}`, user: u, at: T0, seen: T0, device: 'Linux, Firefox' })), tries: [{ user: 'gil', failed: 0, locked: T0 + 9 * H }] }), signOutOne: () => true };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  for (const h of ['ana', 'rui', 'eva', 'gil', 'zex', 'ivo']) createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h });
  db.users.patch('ana', { role: 'admin' }); db.users.patch('eva', { role: 'moderador' });
  return { db, env, as, ctx, closed, lost, kept, minutes, pass: (ms: number) => { now += ms; }, ronda: () => ronda(ctx('sistema')), now: () => now };
}
type W = ReturnType<typeof world>; const NO = { code: 'proibido' };
const post = (w: W, who: string, text = 'Bom dia a todos', more: object = {}) => w.as(who, 'publish', { text, audience: 'publico', media: [], ...more } as never).then((p) => (p as unknown as { id: string }).id ?? w.db.posts.by('author', who).at(-1)!.id);
const look = { q: '', show: 'todos' as const, take: 50 }, work = { show: 'abertos' as const, q: '', take: 50 };
const cargo = async (w: W, who: string, can: string[]) => { const c = await w.as('ana', 'saveCargo', { name: `Cargo ${can.join(' ')}`.slice(0, 40), about: '', can: can as never }); w.db.users.patch(who, { role: 'moderador' }); await w.as('ana', 'setCargo', { who, cargo: c.id }); return c.id; };

describe('quem entra', () => {
  it('nenhuma operação do escritório responde a quem não é da equipa', async () => {
    const w = world(), open = new Set(['askHelp', 'getMyHelp', 'replyHelp', 'answerInvite']), all = Object.entries(await office()); expect(new Set(all.map(([k]) => k))).toEqual(OFFICE); for (const k of OFFICE) expect(Object.hasOwn(ops, k), k).toBe(false);
    for (const [name] of all) if (!open.has(name)) await expect(call(w.ctx('rui'), name, {}), name).rejects.toMatchObject(NO);
    expect(w.db.audit.size).toBe(0);
  });
  it('o cargo à medida dá só o que diz, e o acesso suspenso não dá nada', async () => {
    const w = world(); await cargo(w, 'eva', ['apoio']); expect((await w.as('eva', 'getMe', nil)).can).toEqual(['apoio']);
    await expect(w.as('eva', 'getReports', { state: 'aberta' })).rejects.toMatchObject(NO); await expect(w.as('eva', 'getAccounts', { q: '', show: 'todas', sort: 'novas', take: 5 })).rejects.toMatchObject(NO); await expect(w.as('eva', 'getContent', { kind: 'publicacoes', ...look })).rejects.toMatchObject(NO); await expect(w.as('eva', 'getSystem', nil)).rejects.toMatchObject(NO); await w.as('eva', 'getWork', { kind: 'apoio', ...work });
    await expect(w.as('eva', 'saveCargo', { name: 'Tudo', about: '', can: ['copias'] })).rejects.toMatchObject(NO); await expect(w.as('ana', 'pauseStaff', { who: 'ana', on: true, why: 'porque sim' })).rejects.toMatchObject(NO);
    await w.as('ana', 'pauseStaff', { who: 'eva', on: true, why: 'Conta comprometida' }); expect(w.closed).toEqual(['eva']); expect(await w.as('eva', 'getMe', nil)).toMatchObject({ role: 'pessoa' }); await expect(w.as('eva', 'getWork', work)).rejects.toMatchObject(NO); await expect(w.as('eva', 'getPanel', { days: 7 })).rejects.toMatchObject(NO);
  });
  it('entra-se na equipa por convite aceite, e quem sai larga o que tinha', async () => {
    const w = world(); await w.as('ana', 'inviteStaff', { who: 'rui' }); expect(w.db.users.get('rui')!.role).toBe('pessoa'); await expect(w.as('gil', 'answerInvite', { yes: true })).rejects.toBeTruthy(); await w.as('rui', 'answerInvite', { yes: true }); expect(w.db.users.get('rui')!.role).toBe('moderador');
    const t = await w.as('ana', 'openWork', { kind: 'tarefa', title: 'Ver as regras', text: '', level: 1, on: 'rui' }); await w.as('ana', 'moveWork', { from: 'rui', to: 'eva' }); expect(w.db.work.get(t.id)!.on).toBe('eva'); await w.as('ana', 'setRole', { who: 'eva', role: 'pessoa' }); expect(w.db.work.get(t.id)!.on).toBeUndefined();
  });
});

describe('conteúdos', () => {
  it('só mostra o que é público, ou o que foi denunciado', async () => {
    const w = world(); const a = await post(w, 'rui', 'À vista de todos'), b = await post(w, 'rui', 'Só para os amigos', { audience: 'amigos' }), ids = async () => (await w.as('eva', 'getContent', { kind: 'publicacoes', ...look })).items.map((k) => k.id);
    expect(await ids()).toEqual([a]); await expect(w.as('eva', 'getContentItem', { what: 'publicacao', id: b })).rejects.toMatchObject(NO); w.db.reports.put({ id: 'r1', by: 'gil', target: b, what: 'publicacao', owner: 'rui', reason: 'odio', note: '', proof: 'x', at: w.now(), state: 'aberta', weight: 40 }); expect(await ids()).toContain(b); await w.as('eva', 'getContentItem', { what: 'publicacao', id: b });
  });
  it('as mensagens só se leem com denúncia, com motivo, à volta dela, e fica registado', async () => {
    const w = world(); const chat = (await w.as('rui', 'openChat', { who: 'gil' } as never)) as unknown as { id: string }, cid = typeof chat === 'string' ? chat : chat.id; for (let k = 0; k < 12; k++) w.db.messages.put({ id: `m${k}`, chat: cid, from: k % 2 ? 'gil' : 'rui', at: w.now() + k, kind: 'texto', text: `frase ${k}`, media: [], opened: [], hiddenFor: [], starred: [] });
    expect((await w.as('eva', 'getContent', { kind: 'mensagens', ...look })).total).toBe(0); await expect(w.as('eva', 'openContext', { id: 'nao', why: 'quero ver' })).rejects.toBeTruthy(); await expect(w.as('eva', 'saveProof', { what: 'mensagem', target: 'm1', why: 'quero ver' })).rejects.toMatchObject(NO);
    await w.as('gil', 'report', { what: 'mensagem', target: 'm6', reason: 'assedio', note: '' }); const r = w.db.reports.all()[0]!, got = await w.as('eva', 'openContext', { id: r.id, why: 'Perceber a conversa' }); expect(got.map((m) => m.text)).toEqual([3, 4, 5, 6, 7, 8, 9].map((k) => `frase ${k}`)); expect(w.db.audit.all().at(-1)!.what).toContain('Perceber a conversa');
    w.db.chats.patch(cid, { secret: true }); await expect(w.as('eva', 'openContext', { id: r.id, why: 'Perceber a conversa' })).rejects.toThrow(/cifrada/);
  });
  it('limita, fecha, remove e repõe', async () => {
    const w = world(), p = await post(w, 'rui');
    const go = (d: string) => w.as('eva', 'moderate', { what: 'publicacao', target: p, do: d as never, reason: 'spam', why: 'Fora das regras' });
    await go('esconder'); await expect(w.as('gil', 'getPost', { id: p })).rejects.toBeTruthy(); await w.as('eva', 'putBack', { what: 'publicacao', target: p, why: 'Afinal está bem' }); await w.as('gil', 'getPost', { id: p });
    await go('fechar'); await expect(w.as('gil', 'comment', { post: p, text: 'Olá' })).rejects.toThrow(/fechadas/); await go('remover'); expect(w.db.posts.get(p)!.status).toBe('removido'); await w.as('eva', 'putBack', { what: 'publicacao', target: p, why: 'Afinal está bem' }); expect(w.db.posts.get(p)!.status).toBe('publicado');
    await expect(w.as('eva', 'moderate', { what: 'pessoa', target: 'ana', do: 'avisar', reason: 'spam', why: 'Fora das regras' })).rejects.toMatchObject(NO);
  });
  it('a prova aguenta o ficheiro depois de a pessoa o apagar, e sai no prazo', async () => {
    const w = world(); w.db.media.put({ id: 'md1', owner: 'rui', kind: 'foto', mime: 'image/png', name: 'a', size: 10, at: w.now() }); const p = await post(w, 'rui', 'Com fotografia', { media: [{ id: 'md1', kind: 'foto' }] });
    await w.as('eva', 'saveProof', { what: 'publicacao', target: p, why: 'Pode ser apagada' }); await w.as('rui', 'deletePost', { id: p }); expect(w.db.posts.has(p)).toBe(false); expect(w.lost).not.toContain('md1'); expect(w.db.media.has('md1')).toBe(true); w.pass(181 * D); await w.ronda(); expect(w.lost).toContain('md1'); expect(w.db.proofs.size).toBe(0);
  });
  it('tira etiquetas das tendências e devolve-as', async () => { const w = world(); for (const u of ['rui', 'gil', 'zex']) await post(w, u, 'Vamos ao #arraial'); const on = async () => JSON.stringify(await w.as('ivo', 'getTrends', nil)).includes('arraial'); expect(await on()).toBe(true); await w.as('eva', 'setTag', { tag: 'arraial', on: true, why: 'Está a ser manipulada' }); expect(await on()).toBe(false); await w.as('eva', 'setTag', { tag: 'arraial', on: false, why: 'Já passou' }); expect(await on()).toBe(true); });
});

describe('medidas e recursos', () => {
  it('limita só o que se escolheu, durante o tempo certo, e a pessoa sabe porquê', async () => {
    const w = world(), p = await post(w, 'gil'); await expect(w.as('eva', 'moderate', { what: 'pessoa', target: 'rui', do: 'limitar', reason: 'assedio', why: 'Insultou' })).rejects.toBeTruthy(); expect(w.db.reports.size).toBe(0);
    await w.as('eva', 'moderate', { what: 'pessoa', target: 'rui', do: 'limitar', scope: ['comentar'], days: 3, reason: 'assedio', why: 'Insultou várias pessoas' }); await expect(w.as('rui', 'comment', { post: p, text: 'Olá' })).rejects.toMatchObject(NO); await post(w, 'rui', 'Isto ainda posso');
    expect((await w.as('rui', 'getMyCases', nil)).received[0]).toMatchObject({ scope: ['comentar'], why: 'Insultou várias pessoas' }); const m = await w.as('eva', 'getMeasures', { show: 'ativas', q: '' }); expect(m).toHaveLength(1); await w.as('eva', 'liftMeasure', { id: m[0]!.id, why: 'Pediu desculpa' }); await w.as('rui', 'comment', { post: p, text: 'Olá' }); expect(await w.as('eva', 'getMeasures', { show: 'ativas', q: '' })).toHaveLength(0);
    await w.as('eva', 'moderate', { what: 'pessoa', target: 'rui', do: 'limitar', scope: ['comentar'], days: 3, reason: 'assedio', why: 'Voltou a insultar' }); w.pass(3 * D + H); await w.as('rui', 'comment', { post: p, text: 'Olá de novo' });
  });
  it('o recurso pode trocar a medida por outra mais leve', async () => {
    const w = world(); await w.as('eva', 'moderate', { what: 'pessoa', target: 'rui', do: 'suspender30', reason: 'odio', why: 'Discurso de ódio' }); const c = w.db.reports.all()[0]!; await expect(w.as('rui', 'getFeed', { tab: 'paraTi' } as never)).rejects.toMatchObject(NO); await w.as('rui', 'appeal', { report: c.id, text: 'Não foi essa a intenção' }); const a = w.db.appeals.all()[0]!;
    await expect(w.as('eva', 'answerAppeal', { id: a.id, on: true, answer: 'Fica avisado' })).rejects.toMatchObject(NO); await w.as('ana', 'setAppeal', { id: a.id, take: true, ask: 'O que querias dizer?' }); await w.as('rui', 'addToAppeal', { id: a.id, text: 'Era uma piada má' }); await w.as('ana', 'answerAppeal', { id: a.id, on: true, answer: 'Trocamos por um aviso', instead: 'avisar' }); expect(w.db.users.get('rui')!.status).toBe('ativa'); expect(w.db.reports.get(c.id)!.decision).toBe('avisar');
  });
  it('os casos com menores são só para quem tem esse cargo', async () => {
    const w = world(), p = await post(w, 'rui'); await w.as('gil', 'report', { what: 'publicacao', target: p, reason: 'menores', note: '' }); expect(await w.as('eva', 'getReports', { state: 'aberta' })).toHaveLength(0); await expect(w.as('eva', 'decide', { id: w.db.reports.all()[0]!.id, do: 'nada', why: '' })).rejects.toMatchObject(NO); await expect(w.as('eva', 'getKids', nil)).rejects.toMatchObject(NO); expect((await w.as('eva', 'getWork', { kind: 'alerta', ...work })).total).toBe(0);
    await cargo(w, 'eva', ['conteudo', 'menores']); expect(await w.as('eva', 'getReports', { state: 'aberta' })).toHaveLength(1); expect((await w.as('eva', 'getKids', nil)).cases).toBe(1); expect((await w.as('eva', 'getWork', { kind: 'alerta', ...work })).items[0]).toMatchObject({ level: 3 });
  });
  it('casos juntos levam a mesma decisão', async () => { const w = world(), a = await post(w, 'rui', 'um'), b = await post(w, 'rui', 'dois'); for (const t of [a, b]) await w.as('gil', 'report', { what: 'publicacao', target: t, reason: 'spam', note: '' }); const [r, k] = w.db.reports.all(); await w.as('eva', 'setCase', { id: k!.id, join: r!.id }); await w.as('eva', 'decide', { id: r!.id, do: 'remover', why: 'É spam, sem dúvida' }); expect([a, b].map((t) => w.db.posts.get(t)!.status)).toEqual(['removido', 'removido']); });
  it('a triagem sugere com motivos e nunca decide nem encerra contas', async () => {
    const w = world(); for (let k = 0; k < 8; k++) w.db.reports.put({ id: `v${k}`, by: 'gil', target: 'rui', what: 'pessoa', owner: 'rui', reason: 'odio', note: '', proof: 'x', at: w.now(), state: 'fechada', decision: 'suspender7', mod: 'ana', closed: w.now(), weight: 40 }); for (const u of ['gil', 'zex', 'ivo']) await w.as(u, 'report', { what: 'pessoa', target: 'rui', reason: 'violencia', note: '' });
    const t = await w.as('eva', 'getTriage', nil); expect(t.items.length).toBeGreaterThan(0); for (const k of t.items) { expect(k.say).not.toBe('encerrar'); expect(k.why.length).toBeGreaterThan(0); } await w.as('eva', 'answerHint', { id: t.items[0]!.id, ok: true }); expect(w.db.reports.get(t.items[0]!.id)!.state).toBe('aberta'); expect(w.db.users.get('rui')!.status).toBe('ativa');
  });
  it('a amostra não mostra o que eu decidi nem quem decidiu', async () => { const w = world(), p = await post(w, 'rui'); await w.as('eva', 'moderate', { what: 'publicacao', target: p, do: 'avisar', reason: 'spam', why: 'Fora das regras' }); expect(await w.as('eva', 'getSample', nil)).toHaveLength(0); const s = await w.as('ana', 'getSample', nil); expect(s).toHaveLength(1); expect(JSON.stringify(s)).not.toContain('eva'); await w.as('ana', 'checkCase', { id: s[0]!.id, ok: false, note: 'Bastava falar com a pessoa' }); expect((await w.as('ana', 'getQuality', { days: '30' })).notes).toHaveLength(1); });
});

describe('pedidos, alertas e incidentes', () => {
  it('quem pede ajuda acompanha a conversa sem ver as notas da equipa', async () => {
    const w = world(), { id } = await w.as('rui', 'askHelp', { kind: 'apoio', topic: 'falha', text: 'Não consigo pôr fotografias' }); await w.as('eva', 'actWork', { id, do: 'nota', text: 'Deve ser do telemóvel' }); await w.as('eva', 'actWork', { id, do: 'perguntar', text: 'Que telemóvel usas?' }); const mine = (await w.as('rui', 'getMyHelp', nil)).items[0]!; expect(mine).toMatchObject({ state: 'espera' }); expect(mine.talk.map((l) => l.text)).toEqual(['Que telemóvel usas?']); expect(JSON.stringify(mine)).not.toContain('Eva');
    await w.as('rui', 'replyHelp', { id, text: 'Um antigo' }); expect(w.db.work.get(id)!.state).toBe('aberto'); await expect(w.as('gil', 'replyHelp', { id, text: 'olá' })).rejects.toMatchObject(NO); await w.as('eva', 'actWork', { id, do: 'resolver', text: 'Já está arranjado' }); await w.as('rui', 'replyHelp', { id, text: 'Voltou a falhar' }); expect(w.db.work.get(id)!.state).toBe('aberto');
  });
  it('apagar dados pede confirmação, aprovação e outra pessoa a executar', async () => {
    const w = world(); w.db.users.patch('zex', { role: 'admin' }); const { id } = await w.as('rui', 'askHelp', { kind: 'privacidade', topic: 'eliminacao', text: 'Quero que apaguem tudo' }); expect(w.db.work.get(id)!.due! - w.now()).toBeGreaterThan(29 * D); await expect(w.as('eva', 'getWorkItem', { id })).rejects.toMatchObject(NO); const go = (who: string, d: string) => w.as(who, 'actWork', { id, do: d as never, text: 'Está tudo certo' });
    await expect(go('ana', 'executar')).rejects.toMatchObject(NO); await expect(go('ana', 'aprovar')).rejects.toMatchObject(NO); await go('ana', 'confirmar'); await go('ana', 'aprovar'); await expect(go('ana', 'executar')).rejects.toThrow(/duas pessoas/); await go('zex', 'executar'); expect(w.db.users.has('rui')).toBe(false); expect(w.db.work.get(id)).toMatchObject({ state: 'resolvido' }); expect(JSON.stringify(w.db.work.get(id))).not.toContain('Quero que apaguem');
  });
  it('alertas iguais juntam-se, e silenciados não voltam enquanto durar', async () => {
    const w = world(); for (const u of ['rui', 'gil', 'zex']) await post(w, u, 'Ganhem prémios incríveis nesta página maravilhosa'); await w.ronda(); w.pass(6 * 6e4); await w.ronda(); const l = (await w.as('eva', 'getWork', { kind: 'alerta', ...work })).items.filter((k) => /mesmo texto/.test(k.title)); expect(l).toHaveLength(1); expect(l[0]!.n).toBe(2); await w.as('eva', 'actWork', { id: l[0]!.id, do: 'silenciar', hours: 24 }); await w.ronda(); expect((await w.as('eva', 'getWork', { kind: 'alerta', ...work })).items.filter((k) => /mesmo texto/.test(k.title))).toHaveLength(0); for (const u of ['rui', 'gil', 'zex']) expect(w.db.users.get(u)!.status).toBe('ativa'); expect((await w.as('ana', 'getWork', { kind: 'alerta', ...work })).items.some((k) => /entrar numa conta/.test(k.title))).toBe(true);
  });
  it('um incidente tem fases, cronologia e relatório só no fim', async () => { const w = world(), { id } = await w.as('ana', 'openWork', { kind: 'incidente', title: 'Fotografias não abrem', text: '', level: 3, service: 'Ficheiros' }), go = (d: string, more = {}) => w.as('ana', 'actWork', { id, do: d as never, ...more }); await go('fase', { phase: 'identificado' }); await expect(go('relatorio', { text: 'O disco estava cheio e limpou-se.' })).rejects.toMatchObject(NO); await go('avisar', { text: 'As fotografias podem falhar.' }); expect((await w.as('gil', 'getMe', nil)).site?.[0]?.text).toBe('As fotografias podem falhar.'); await go('resolver', { text: 'Limpou-se o disco' }); await go('relatorio', { text: 'O disco estava cheio e limpou-se.' }); expect((await w.as('ana', 'getWorkItem', { id })).log.length).toBe(4); });
});

describe('documentos e configuração', () => {
  const save = (w: W, kind: string, data: object, title = 'Título') => w.as('ana', 'saveDoc', { kind: kind as never, title, text: 'Texto', data: JSON.stringify(data) });
  it('a configuração publicada vale logo, guarda versões e volta atrás', async () => {
    const w = world(); await save(w, 'config', { textMax: 200, off: ['capsulas', 'inventada'], hourPosts: 99999 }); await post(w, 'rui', 'a'.repeat(300)); await w.as('ana', 'actDoc', { id: 'config', do: 'publicar' }); expect((await w.as('ana', 'getConfig', nil)).now).toMatchObject({ off: ['capsulas'], hourPosts: 200 }); await expect(post(w, 'rui', 'b'.repeat(300))).rejects.toThrow(/200 letras/); await expect(w.as('rui', 'saveCapsule', { title: 'Verão', text: 'Olá', media: [], open: w.now() + 40 * D, with: [] } as never)).rejects.toThrow(/desligada/);
    await save(w, 'config', { textMax: 4000 }); await w.as('ana', 'actDoc', { id: 'config', do: 'publicar' }); await post(w, 'rui', 'c'.repeat(300)); await w.as('ana', 'actDoc', { id: 'config', do: 'repor', v: 1 }); await expect(post(w, 'rui', 'd'.repeat(300))).rejects.toThrow(/200 letras/); await save(w, 'config', { staffTwo: true }); await expect(w.as('ana', 'actDoc', { id: 'config', do: 'publicar' })).rejects.toThrow(/dois passos/);
  });
  it('uma experiência abre a função desligada só a quem entra nela', async () => { const w = world(); await save(w, 'config', { off: ['jogos'] }); await w.as('ana', 'actDoc', { id: 'config', do: 'publicar' }); const e = await save(w, 'experiencia', { feature: 'jogos', pct: 0, only: true }); await w.as('ana', 'actDoc', { id: e.id, do: 'publicar' }); w.db.users.patch('rui', { settings: { ...w.db.users.get('rui')!.settings, testes: true } }); const go = (u: string) => w.as(u, 'startGame', { chat: 'nao', kind: 'galo' } as never); await expect(go('gil')).rejects.toThrow(/desligada/); await expect(go('rui')).rejects.not.toThrow(/desligada/); await w.as('ana', 'actDoc', { id: e.id, do: 'pausar' }); await expect(go('rui')).rejects.toThrow(/desligada/); });
  it('o comunicado marcado sai à hora, uma vez, e só a quem é para ir', async () => { const w = world(), c = await save(w, 'comunicado', { audience: 'equipa', tone: 'manutencao', href: 'https://fora.pt' }); expect(w.db.docs.get(c.id)!.data.href).toBe(''); await w.as('ana', 'actDoc', { id: c.id, do: 'agendar', when: w.now() + H }); await w.ronda(); expect(w.db.notices.all().filter((n) => n.kind === 'oficial')).toHaveLength(0); w.pass(2 * H); await w.ronda(); await w.ronda(); expect(w.db.notices.all().filter((n) => n.kind === 'oficial').map((n) => n.user).sort()).toEqual(['ana', 'eva']); await expect(w.as('ana', 'actDoc', { id: c.id, do: 'publicar' })).rejects.toMatchObject(NO); });
  it('os rascunhos só os vê quem os pode escrever', async () => { const w = world(), r = await save(w, 'regra', { level: 3, reason: 'odio', examples: ['Insultar'], measures: ['remover'] }, 'Sem ódio'); expect((await w.as('eva', 'getDocs', { kind: 'regra', q: '' })).items).toHaveLength(0); await w.as('ana', 'actDoc', { id: r.id, do: 'publicar' }); await save(w, 'artigo', {}); await w.as('eva', 'readDoc', { id: r.id }); expect((await w.as('eva', 'getDocs', { kind: 'regra', q: '' })).items[0]).toMatchObject({ mine: true }); await expect(w.as('eva', 'saveDoc', { kind: 'regra', title: 'Minha', text: '', data: '{}' })).rejects.toMatchObject(NO); });
});

describe('cópias e registo', () => {
  it('repor pede outra pessoa, guarda o que havia, não toca no registo nem traz de volta quem saiu', async () => {
    const w = world(), a = await post(w, 'rui', 'Antes'), c = await w.as('ana', 'makeCopy', nil); await expect(w.as('ana', 'askRestore', { id: c.id, why: 'Apagaram-se publicações' })).rejects.toThrow(/Valida/); await w.as('ana', 'checkCopy', { id: c.id }); const b = await post(w, 'gil', 'Depois'); w.db.posts.del(a); eraseUser(w.ctx('sistema'), 'ivo'); expect((await w.as('ana', 'rehearseCopy', { id: c.id })).find((r) => r.table === 'users')).toMatchObject({ now: 5, then: 6 });
    await w.as('ana', 'askRestore', { id: c.id, why: 'Apagaram-se publicações' }); const ask = w.db.work.all().find((k) => k.copy)!; await expect(w.as('ana', 'answerRestore', { id: ask.id, yes: true, why: 'Pode ser' })).rejects.toThrow(/outra pessoa/); await expect(w.as('eva', 'answerRestore', { id: ask.id, yes: true, why: 'Pode ser' })).rejects.toMatchObject(NO); w.db.users.patch('zex', { role: 'admin' }); const n = w.db.audit.size;
    await w.as('zex', 'answerRestore', { id: ask.id, yes: true, why: 'Confirmo que é preciso' }); expect(w.db.posts.has(a)).toBe(true); expect(w.db.posts.has(b)).toBe(false); expect(w.db.users.has('ivo')).toBe(false); expect(w.db.audit.size).toBeGreaterThan(n); expect(w.kept.list).toHaveLength(2); expect(w.db.work.get(ask.id)!.state).toBe('resolvido');
  });
  it('dá por estragada uma cópia mexida', async () => { const w = world(), c = await w.as('ana', 'makeCopy', nil), b = w.kept.body.get(c.id)!; b[Math.floor(b.length / 2)]! ^= 255; expect((await w.as('ana', 'checkCopy', { id: c.id })).ok).toBe(false); });
  it('ninguém consegue apagar nem mudar o registo', async () => { const w = world(); await w.as('ana', 'setNotice', { text: 'Olá a todos' }); const one = structuredClone(w.db.audit.all()[0]!); for (const f of [...Object.keys(ops), ...OFFICE]) expect(f).not.toMatch(/(drop|delete|edit|clear|purge)(Audit|Log)/i); await w.as('ana', 'makeCopy', nil); eraseUser(w.ctx('sistema'), 'ana'); expect(w.db.audit.get(one.id)).toEqual(one); });
});

describe('números', () => {
  it('a vida do Largo cobre tudo sem mostrar ninguém', async () => { const w = world(); await post(w, 'rui', 'Olá'); const l = await w.as('eva', 'getLife', { days: '30' }), s = JSON.stringify(l); for (const k of ['Cápsulas do tempo', 'Álbuns', 'Famílias ligadas', 'Contas em memória', 'Notas de contexto', 'Vão à terra', 'Desafios', 'Ligações de chamada', 'Jogos', 'Parabéns deixados', 'Destaques no perfil', 'Diretos marcados', 'Círculos de amigos', 'Acenos']) expect(s).toContain(k); for (const u of ['rui', 'Rui']) expect(s).not.toContain(`"${u}"`); expect(l.cities).toEqual([]); expect((await w.as('eva', 'getSocial', { days: '30' })).segments.every((k) => k.n === null)).toBe(true); });
  it('cada tipo de conteúdo abre', async () => { const w = world(); const { KINDS } = await import('./conteudo'); for (const kind of KINDS) await w.as('ana', 'getContent', { kind, ...look }); expect(await w.as('ana', 'getContentMap', nil)).toHaveLength(KINDS.length); for (const op of ['getCrew', 'getCargos', 'getProofs', 'getWatch', 'getCopies', 'getAnyWork', 'getClusters', 'getKids'] as const) await w.as('ana', op, nil); await w.as('ana', 'getSpeed', { hours: '24' }); });
});
