import { ops } from './index';
import { topicOf } from './topics';
import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { credit, balance } from './money';
import { party, seedWorld, welcome } from './demo/seed';
import { tick } from './tick';
import type { Live } from './types';

const T0 = Date.UTC(2026, 11, 1, 12);
function world() {
  const db = createDb(), sent: { to: string[]; e: Live }[] = [], pushes: { to: string; title: string }[] = [], dropped: string[] = []; let now = T0; const online = new Set<string>();
  const env: Env = { online: (u) => online.has(u), emit: (to, e) => { sent.push({ to, e }); }, push: (to, n) => { pushes.push({ to, title: n.title }); }, dropMedia: (ids) => { dropped.push(...ids); }, testMoney: true, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  const add = (handle: string, birth = '1990-05-05') => createUser(ctx(''), { name: handle[0]!.toUpperCase() + handle.slice(1), handle, birth, id: handle }), pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const file = (owner: string, kind: 'foto' | 'video' | 'audio' | 'ficheiro' = 'foto', id = `${owner}-${kind}-${db.media.size}`) => { db.media.put({ id, owner, kind, mime: '', name: 'f', size: 1, at: now }); return { id, kind }; };
  ['ana', 'rui', 'eva', 'zé'.normalize('NFD').replace(/\p{M}/gu, '') + 'x'].forEach((h) => add(h)); return { db, as, add, pass, befriend, file, sent, pushes, dropped, online, ctx };
}
const text = { audience: 'publico' as const, media: [] };
const feed = async (w: ReturnType<typeof world>, me: string, scope = 'recente') => (await w.as(me, 'getFeed', { scope })).items.map((p) => p.text);

it('o mapa de assuntos está igual às operações', () => { for (const [k, o] of Object.entries(ops)) expect([k, topicOf(k)]).toEqual([k, (o as { topic: string }).topic]); });

describe('contas e ligações', () => {
  it('uma nota só se mostra aos amigos, sai ao fim de um dia e a resposta leva o texto dela', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('ana', 'setNote', { text: '  a ler ' }); const see = async (me: string) => (await w.as(me, 'getProfile', { who: 'ana' })).note?.text;
    expect([await see('ana'), await see('rui'), await see('eva')]).toEqual(['a ler', 'a ler', undefined]); await expect(w.as('ana', 'setNote', { text: 'x'.repeat(61) })).rejects.toThrow(/60/);
    const c = await w.as('rui', 'openChat', { who: 'ana' }); expect((await w.as('rui', 'sendMessage', { chat: c.id, text: 'o quê?', note: true })).note).toBe('a ler'); expect((await w.as('ana', 'sendMessage', { chat: c.id, text: 'um romance', note: true })).note).toBeUndefined();
    await w.as('ana', 'setNote', { text: '' }); expect(await see('rui')).toBeUndefined(); await w.as('ana', 'setNote', { text: 'outra' }); w.pass(25 * 36e5); expect(await see('ana')).toBeUndefined(); w.pass(864e5); expect(w.db.users.get('ana')?.note).toBeUndefined();
    await w.as('ana', 'setNote', { text: 'fim' }); await w.as('ana', 'setFriend', { who: 'rui', on: false }); expect(await see('rui')).toBeUndefined();
  });
  it('recusa menores de 13, nomes repetidos e dados fora do formato', async () => {
    const w = world(); expect(() => w.add('puto', '2015-01-01')).toThrow(/13 anos/); expect(() => w.add('ana')).toThrow(/já está em uso/);
    await expect(w.as('ana', 'publish', { ...text, text: 5 } as never)).rejects.toThrow(/text/); await expect(call(w.ctx('ninguem'), 'getMe', {})).rejects.toThrow(/Entra/); await expect(call(w.ctx('ana'), 'constructor', {})).rejects.toThrow(/desconhecido/);
  });
  it('pedido, aceitação e fim da amizade valem para os dois lados', async () => {
    const w = world(); await w.as('ana', 'setFriend', { who: 'rui', on: true }); expect((await w.as('rui', 'getProfile', { who: 'ana' })).friendship).toBe('recebido'); expect((await w.as('rui', 'getNotices', undefined))[0]?.kind).toBe('amizade');
    await w.as('rui', 'setFriend', { who: 'ana', on: true }); expect((await w.as('ana', 'getProfile', { who: 'rui' })).friendship).toBe('amigo'); await w.as('ana', 'setFriend', { who: 'rui', on: false }); expect((await w.as('rui', 'getProfile', { who: 'ana' })).friendship).toBe('nenhum');
  });
  it('bloquear esconde tudo e corta mensagens', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('rui', 'publish', { ...text, text: 'olá' }); const { id } = await w.as('rui', 'openChat', { who: 'ana' }); await w.as('ana', 'block', { who: 'rui', on: true });
    await expect(w.as('rui', 'getProfile', { who: 'ana' })).rejects.toThrow(); expect(await feed(w, 'ana')).toEqual([]); await expect(w.as('rui', 'sendMessage', { chat: id, text: 'então?' })).rejects.toThrow();
  });
  it('conta de menor fica parada até o responsável autorizar e respeita o limite de tempo', async () => {
    const w = world(); w.add('mia', '2011-06-01'); await expect(w.as('mia', 'publish', { ...text, text: 'oi' })).rejects.toThrow(/responsável/); await w.as('mia', 'askGuard', { parent: 'ana' }); await w.as('ana', 'setGuard', { child: 'mia', on: true, limit: 1, from: -1, to: -1 });
    await w.as('mia', 'publish', { ...text, text: 'oi' }); expect(await feed(w, 'rui', 'paraTi')).toEqual([]); await expect(w.as('mia', 'updateSettings', { privado: false })).rejects.toThrow(/16 anos/); await expect(w.as('rui', 'openChat', { who: 'mia' })).rejects.toThrow(/amigos/); await w.as('mia', 'usage', { secs: 90 }); await expect(w.as('mia', 'publish', { ...text, text: 'mais' })).rejects.toThrow(/tempo/); await expect(w.as('mia', 'topUp', { cents: 500 })).rejects.toThrow();
  });
  it('apagar a conta leva as publicações e não deixa grupos sem dono', async () => {
    const w = world(), { eraseUser } = await import('./people'); await w.befriend('ana', 'rui'); const g = await w.as('ana', 'createGroup', { name: 'Horta', about: '', topic: '', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 1 }); await w.as('rui', 'joinGroup', { id: g.id }); await w.as('ana', 'publish', { ...text, text: 'adeus', media: [w.file('ana')] });
    eraseUser(w.ctx('ana'), 'ana'); expect(await feed(w, 'rui')).toEqual([]); expect((await w.as('rui', 'getGroup', { id: g.id })).role).toBe('dono'); expect(w.dropped).toHaveLength(1); expect(w.db.edges.all()).toEqual([]);
  });
});

describe('publicações', () => {
  it('cada público só vê o que lhe toca', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); await w.as('ana', 'setLink', { who: 'eva', kind: 'proximo', on: true }); await w.as('zex', 'follow', { who: 'ana', on: true });
    for (const audience of ['publico', 'amigos', 'proximos', 'eu'] as const) { w.pass(1000); await w.as('ana', 'publish', { media: [], audience, text: audience }); }
    expect(await feed(w, 'zex')).toEqual(['publico']); expect(await feed(w, 'rui')).toEqual(['amigos', 'publico']); expect(await feed(w, 'eva')).toEqual(['proximos', 'amigos', 'publico']); const only = w.db.posts.all().find((p) => p.audience === 'eu')!; await expect(w.as('rui', 'getPost', { id: only.id })).rejects.toThrow(/disponível/); await expect(w.as('rui', 'react', { id: only.id, kind: 'gosto' })).rejects.toThrow();
  });
  it('editar guarda o histórico; agendar só aparece na hora', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'publish', { ...text, text: 'primeira' }); await w.as('ana', 'editPost', { id, text: 'segunda' }); expect(await w.as('rui', 'getEdits', { id })).toMatchObject([{ text: 'primeira' }]); await expect(w.as('rui', 'editPost', { id, text: 'x' })).rejects.toThrow(); const s = await w.as('ana', 'publish', { ...text, text: 'depois', at: T0 + 36e5 }); expect(s.status).toBe('agendado'); expect(await feed(w, 'rui')).toEqual(['segunda']); w.pass(37e5); expect(await feed(w, 'rui')).toEqual(['depois', 'segunda']);
  });
  it('reações, republicar, citar e coautoria', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'publish', { ...text, text: 'boa', co: ['rui'] }); await w.as('rui', 'react', { id, kind: 'adoro' }); await w.as('rui', 'react', { id, kind: 'riso' }); let p = await w.as('ana', 'getPost', { id }); expect(p.counts).toEqual({ riso: 1 }); expect(p.friendsWho.map((f) => f.name)).toEqual(['Rui']); await w.as('rui', 'answerCo', { id, on: true }); await w.as('rui', 'repost', { id, on: true }); await w.as('rui', 'repost', { id, on: true }); await w.as('eva', 'publish', { ...text, text: 'vejam', quote: id }); p = await w.as('ana', 'getPost', { id }); expect(p.co[0]?.name).toBe('Rui'); expect(p.reposts).toBe(2);
    const priv = await w.as('ana', 'publish', { media: [], audience: 'amigos', text: 'cá entre nós' }); await expect(w.as('rui', 'repost', { id: priv.id, on: true })).rejects.toThrow(/públicas/);
  });
  it('comentários em árvore, limitados, fixados e escondidos', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'publish', { ...text, text: 'olá', comments: 'amigos' }); await expect(w.as('eva', 'comment', { post: id, text: 'eu' })).rejects.toThrow(/limitou/); const c = await w.as('rui', 'comment', { post: id, text: 'primeiro' }), r = await w.as('ana', 'comment', { post: id, text: 'resposta', parent: c.id }); await w.as('rui', 'comment', { post: id, text: 'outra', parent: r.id }); const [t] = await w.as('ana', 'getComments', { post: id }); expect(t!.replies.map((k) => k.text)).toEqual(['resposta', 'outra']); await w.as('ana', 'setComment', { id: c.id, hidden: true }); expect(await w.as('eva', 'getComments', { post: id })).toEqual([]); await w.as('ana', 'deleteComment', { id: c.id }); expect(w.db.comments.size).toBe(0);
  });
  it('recusa conteúdo pago, subscrições e contas comerciais sem alterar o histórico', async () => {
    const w = world(); credit(w.ctx('ana'), 'rui', 1000, 'r1'); expect(credit(w.ctx('ana'), 'rui', 1000, 'r1')).toBe(false);
    await expect(w.as('ana', 'publish', { ...text, text: 'Legado', price: 200 })).rejects.toThrow(/gratuitas/);
    await expect(w.as('ana', 'publish', { ...text, text: 'Legado', audience: 'subscritores' })).rejects.toThrow(/gratuitas/);
    await expect(w.as('ana', 'publish', { ...text, text: 'Legado', partner: 'Empresa' })).rejects.toThrow(/gratuitas/);
    await expect(w.as('rui', 'updateProfile', { kind: 'empresa' })).rejects.toThrow(/pessoais/);
    await expect(w.as('rui', 'updateProfile', { kind: 'criador' })).rejects.toThrow(/pessoais/);
    await expect(w.as('rui', 'unlock', { post: 'legado' })).rejects.toThrow(/não está disponível/);
    expect(w.db.posts.size).toBe(0); expect(balance(w.ctx('ana'), 'rui')).toBe(1000);
  });
  it('não deixa usar ficheiros de outra pessoa', async () => { const w = world(); await expect(w.as('ana', 'publish', { ...text, text: '', media: [w.file('rui')] })).rejects.toThrow(/não é teu/); });
  it('o feed explica-se, aprende e pode ser reiniciado', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const a = await w.as('rui', 'publish', { ...text, text: 'Novo treino de #corrida' }); const [p] = (await w.as('ana', 'getFeed', { scope: 'paraTi' })).items; expect(p!.why).toContain('És amigo de Rui'); await w.as('ana', 'notInterested', { id: a.id }); expect(await feed(w, 'ana', 'paraTi')).toEqual([]); await w.as('ana', 'resetFeed', undefined); expect(await feed(w, 'ana', 'paraTi')).toHaveLength(1); await w.as('ana', 'updateSettings', { palavras: ['Tréino'] }); expect(await feed(w, 'ana', 'paraTi')).toEqual([]);
  });
});

describe('mensagens', () => {
  it('desconhecidos passam por pedido e ficam limitados', async () => {
    const w = world(), { id } = await w.as('ana', 'openChat', { who: 'rui' }); for (const t of ['a', 'b', 'c']) await w.as('ana', 'sendMessage', { chat: id, text: t }); await expect(w.as('ana', 'sendMessage', { chat: id, text: 'd' })).rejects.toThrow(/aceite/); expect((await w.as('rui', 'getChats', undefined))[0]).toMatchObject({ request: true, unread: 0 }); await w.as('rui', 'answerRequest', { id, on: true }); await w.as('ana', 'sendMessage', { chat: id, text: 'd' }); expect((await w.as('rui', 'getChats', undefined))[0]!.unread).toBe(1);
  });
  it('enviada, entregue, lida; editar, apagar, reagir e responder', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }), m = await w.as('ana', 'sendMessage', { chat: id, text: 'olá' }), last = async (me = 'ana') => (await w.as(me, 'getMessages', { chat: id })).items.at(-1)!; expect(m.status).toBe('enviada'); await w.as('rui', 'getChats', undefined); expect((await last()).status).toBe('entregue'); await w.as('rui', 'markRead', { id }); expect((await last()).status).toBe('lida'); await w.as('ana', 'editMessage', { id: m.id, text: 'olá!' }); expect(await last()).toMatchObject({ text: 'olá!', edited: true }); await expect(w.as('rui', 'editMessage', { id: m.id, text: 'x' })).rejects.toThrow();
    await w.as('rui', 'reactMessage', { id: m.id, kind: 'riso' }); expect((await last()).reactions).toEqual([{ kind: 'riso', n: 1, mine: false }]); const r = await w.as('rui', 'sendMessage', { chat: id, text: 'tudo?', reply: m.id }); expect(r.reply?.text).toBe('olá!'); await w.as('ana', 'deleteMessage', { id: m.id, all: true }); expect((await w.as('rui', 'getMessages', { chat: id })).items[0]).toMatchObject({ deleted: true, text: '' }); await expect(w.as('eva', 'getMessages', { chat: id })).rejects.toThrow(/parte/);
  });
  it('quem desliga o «lida» não o mostra', async () => { const w = world(); await w.befriend('ana', 'rui'); await w.as('rui', 'updateSettings', { lidas: false }); const { id } = await w.as('ana', 'openChat', { who: 'rui' }); await w.as('ana', 'sendMessage', { chat: id, text: 'olá' }); await w.as('rui', 'markRead', { id }); expect((await w.as('ana', 'getMessages', { chat: id })).items[0]!.status).toBe('entregue'); });
  it('temporárias desaparecem, agendadas chegam, ver uma vez só dá uma vez', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }), once = await w.as('ana', 'sendMessage', { chat: id, text: '', media: [w.file('ana')], once: true }); expect((await w.as('rui', 'getMessages', { chat: id })).items[0]).toMatchObject({ once: 'fechada', media: [] }); await expect(w.as('ana', 'openOnce', { id: once.id })).rejects.toThrow(); expect((await w.as('rui', 'openOnce', { id: once.id })).kind).toBe('foto'); await expect(w.as('rui', 'openOnce', { id: once.id })).rejects.toThrow(/já foi vista/); expect(w.dropped).toHaveLength(1); await w.as('ana', 'sendMessage', { chat: id, text: 'mais logo', at: T0 + 36e5 }); expect((await w.as('rui', 'getMessages', { chat: id })).items).toHaveLength(1); w.pass(37e5); expect((await w.as('rui', 'getMessages', { chat: id })).items.at(-1)!.text).toBe('mais logo'); await w.as('rui', 'updateChat', { id, vanish: 24 }); await w.as('ana', 'sendMessage', { chat: id, text: 'puf' }); w.pass(25 * 36e5); expect((await w.as('rui', 'getMessages', { chat: id })).items.map((m) => m.text)).not.toContain('puf');
  });
  it('conversa secreta só aceita texto cifrado e não serve para ajudas', async () => { const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui', secret: true }); await expect(w.as('ana', 'sendMessage', { chat: id, text: 'às claras' })).rejects.toThrow(/cifradas/); await w.as('ana', 'sendMessage', { chat: id, text: '', cipher: 'AAAA' }); expect((await w.as('rui', 'getChats', undefined))[0]!.last).toMatchObject({ kind: 'cifrada' }); await expect(w.as('rui', 'assist', { do: 'resumir', chat: id })).rejects.toThrow(/secretas/); });
  it('conversa de grupo: criar, administrar, sair e convite', async () => { const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'createChat', { name: 'Jantar', people: ['rui', 'eva'] }); expect((await w.as('ana', 'getChat', { id })).members).toBe(2); await expect(w.as('rui', 'updateChat', { id, name: 'Outro' })).rejects.toThrow(); const { invite } = await w.as('ana', 'inviteLink', { id, on: true }); await w.as('eva', 'joinInvite', { invite: invite! }); await w.as('ana', 'leaveChat', { id }); expect((await w.as('rui', 'getChat', { id })).admin).toBe(true); await w.as('ana', 'getChats', undefined); await expect(w.as('ana', 'getChat', { id })).rejects.toThrow(); });
});

describe('comunidades, eventos e salas', () => {
  const G = { name: 'Clube', about: '', topic: '', privacy: 'privado' as const, rules: [], askJoin: true, askPost: true, tone: 1 };
  it('grupo privado: pedido, aprovação, cargos e banir', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', G); expect(await w.as('rui', 'joinGroup', { id })).toEqual({ state: 'pedido' }); await expect(w.as('rui', 'publish', { ...text, text: 'x', group: id })).rejects.toThrow(/membros/); await expect(w.as('rui', 'getMembers', { id })).rejects.toThrow(); await w.as('ana', 'setMember', { id, who: 'rui', do: 'aceitar' }); const p = await w.as('rui', 'publish', { ...text, text: 'olá grupo', group: id }); expect(p.status).toBe('pendente'); expect(await feed(w, 'ana', 'grupos')).toEqual([]); await w.as('ana', 'setPost', { id: p.id, do: 'aprovar' }); expect(await feed(w, 'ana', 'grupos')).toEqual(['olá grupo']); expect(await feed(w, 'eva', 'paraTi')).toEqual([]);
    await expect(w.as('rui', 'setMember', { id, who: 'ana', do: 'banir' })).rejects.toThrow(); expect((await w.as('rui', 'getGroup', { id })).points).toBe(5); const ch = (await w.as('rui', 'getChannels', { group: id }))[0]!; await w.as('rui', 'sendMessage', { chat: ch.id, text: 'no canal' }); await w.as('ana', 'setMember', { id, who: 'rui', do: 'banir' }); await expect(w.as('rui', 'getGroup', { id })).rejects.toThrow(); await expect(w.as('rui', 'getMessages', { chat: ch.id })).rejects.toThrow();
  });
  it('evento: convite, resposta, lembrete e cancelamento', async () => { const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'saveEvent', { name: 'Concerto', about: '', at: T0 + 2 * 36e5, place: 'Braga', audience: 'amigos', tone: 1 }); await w.as('ana', 'inviteToEvent', { id, who: ['rui'] }); await w.as('rui', 'rsvp', { id, state: 'vou' }); expect((await w.as('ana', 'getEvent', { id })).going).toBe(2); await expect(w.as('eva', 'getEvent', { id })).rejects.toThrow(); w.pass(90 * 6e4); expect((await w.as('rui', 'getNotices', undefined)).map((n) => n.kind)).toContain('lembrete'); await w.as('ana', 'cancelEvent', { id }); await expect(w.as('rui', 'rsvp', { id, state: 'nao' })).rejects.toThrow(/cancelado/); });
  it('chamada toca, liga, passa sinais e deixa registo', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }), r = await w.as('ana', 'startRoom', { kind: 'chamada', chat: id, video: true, peer: 'pa' }); expect(w.sent.some((s) => s.e.t === 'toca' && s.to.includes('rui'))).toBe(true); await expect(w.as('eva', 'joinRoom', { id: r.id, peer: 'pe' })).rejects.toThrow(); await w.as('rui', 'joinRoom', { id: r.id, peer: 'pr' }); await w.as('rui', 'signal', { id: r.id, to: 'pa', data: { sdp: 1 } }); expect(w.sent.at(-1)).toEqual({ to: ['ana'], e: { t: 'sinal', room: r.id, from: 'pr', to: 'pa', data: { sdp: 1 } } }); w.pass(9000); await w.as('rui', 'leaveRoom', { id: r.id }); expect((await w.as('ana', 'getMessages', { chat: id })).items.at(-1)!.call).toMatchObject({ state: 'feita', secs: 9 }); await w.as('ana', 'startRoom', { kind: 'chamada', chat: id, video: false, peer: 'pa' }); w.pass(46_000); expect((await w.as('ana', 'getMessages', { chat: id })).items.at(-1)!.call!.state).toBe('perdida');
  });
  it('sala: só fala quem é chamado, e presentes pagos ficam bloqueados', async () => { const w = world(); await w.befriend('ana', 'rui'); const r = await w.as('ana', 'startRoom', { kind: 'sala', title: 'Som', video: false, peer: 'pa' }); await w.as('rui', 'joinRoom', { id: r.id, peer: 'pr' }); await expect(w.as('rui', 'setMyRoom', { id: r.id, mic: true })).rejects.toThrow(/palavra/); await w.as('rui', 'setMyRoom', { id: r.id, hand: true }); await w.as('ana', 'setRoomRole', { id: r.id, who: 'rui', do: 'orador' }); await w.as('rui', 'setMyRoom', { id: r.id, mic: true }); await expect(w.as('rui', 'gift', { id: r.id, cents: 100 })).rejects.toThrow(/não está disponível/); expect(balance(w.ctx('ana'), 'ana')).toBe(0); });
  it('histórias: público, autocolante e destaque', async () => { const w = world(); await w.befriend('ana', 'rui'); const s = await w.as('ana', 'addStory', { text: 'olá', tone: 1, audience: 'amigos', stickers: [{ kind: 'sondagem', text: 'Vens?', options: ['Sim', 'Não'], y: 0.5 }] }); const r = (await w.as('rui', 'getReels', undefined))[0]!; expect(r.stories[0]!.stickers[0]!.tally).toBeUndefined(); await w.as('rui', 'answerSticker', { id: s.id, sticker: r.stories[0]!.stickers[0]!.id, answer: 'Sim' }); expect((await w.as('rui', 'getReels', undefined))[0]!.stories[0]!.stickers[0]!.tally).toEqual({ Sim: 1, Não: 0 }); expect(await w.as('eva', 'getReels', undefined)).toEqual([]); await expect(w.as('rui', 'getStoryViews', { id: s.id })).rejects.toThrow(); await w.as('ana', 'saveHighlight', { name: 'Verão', stories: [s.id] }); w.pass(25 * 36e5); expect(await w.as('rui', 'getReels', undefined)).toEqual([]); expect((await w.as('rui', 'getProfile', { who: 'ana' })).highlights).toHaveLength(1); });
});

describe('moderação e dinheiro', () => {
  it('denúncia, decisão, recurso por outra pessoa e registo', async () => {
    const w = world(); w.db.users.patch('eva', { role: 'moderador' }); w.db.users.patch('zex', { role: 'moderador' }); const { id } = await w.as('ana', 'publish', { ...text, text: 'conteúdo mau' }); await w.as('rui', 'report', { what: 'publicacao', target: id, reason: 'odio', note: '' }); await expect(w.as('rui', 'getReports', { state: 'aberta' })).rejects.toThrow(); const [r] = await w.as('eva', 'getReports', { state: 'aberta' }); await w.as('eva', 'decide', { id: r!.id, do: 'remover', why: 'Ofende um grupo de pessoas' }); await expect(w.as('rui', 'getPost', { id })).rejects.toThrow(); const mine = (await w.as('ana', 'getMyCases', undefined)).received[0]!; await w.as('ana', 'appeal', { report: mine.id, text: 'Era uma citação de um livro' }); const [a] = await w.as('zex', 'getAppeals', undefined); await expect(w.as('eva', 'answerAppeal', { id: a!.id, on: false, answer: 'Mantém-se' })).rejects.toThrow(/outra pessoa/); await w.as('zex', 'answerAppeal', { id: a!.id, on: true, answer: 'Tens razão' }); expect((await w.as('rui', 'getPost', { id })).text).toBe('conteúdo mau'); expect(await w.as('eva', 'getAudit', undefined)).toHaveLength(2);
  });
  it('conta suspensa só pode ver o caso e recorrer', async () => { const w = world(); w.db.users.patch('ana', { status: 'suspensa', until: T0 + 1e9 }); await expect(w.as('ana', 'getFeed', { scope: 'paraTi' })).rejects.toThrow(/suspensa/); await w.as('ana', 'getMyCases', undefined); });
  it('deteção automática põe na fila sem apagar', async () => { const w = world(); const { id } = await w.as('ana', 'publish', { ...text, text: 'Ganha 500€ por dia sem sair de casa' }); expect(w.db.reports.all()).toMatchObject([{ auto: true, reason: 'burla', target: id }]); expect((await w.as('rui', 'getPost', { id })).text).toContain('Ganha'); });
  it('nota da comunidade precisa de pessoas sem ligação entre si', async () => { const w = world(); const { id } = await w.as('ana', 'publish', { ...text, text: 'O rio secou' }); await w.as('rui', 'addNote', { post: id, text: 'O caudal medido hoje é normal para a época.', source: 'https://exemplo.pt/rio' }); const n = w.db.notes.all()[0]!.id, votes = ['v1x', 'v2x', 'v3x', 'v4x', 'v5x']; votes.forEach((v) => w.add(v)); await w.befriend('v1x', 'v2x'); for (const v of votes.slice(0, 4)) await w.as(v, 'rateNote', { id: n, on: true }); expect((await w.as('eva', 'getPost', { id })).note).toBeUndefined(); await w.as('v5x', 'rateNote', { id: n, on: true }); expect((await w.as('eva', 'getPost', { id })).note?.source).toContain('exemplo.pt'); });
  it('bloqueia carteira, mercado, publicidade, presentes e outros pedidos diretos', async () => {
    const w = world();
    for (const op of ['getWallet','topUp','requestPayout','tip','savePlan','subscribe','cancelSub','buyNoAds','createAd','setAd','getAds','getStats','unlock','clickAd','gift','getListings','getListing','saveListing','closeListing','likeListing','buy','getOrders','setOrder','rateOrder','getPayouts','payPayout']) {
      await expect(call(w.ctx('ana'), op, {})).rejects.toThrow(/não está disponível/);
    }
    expect(w.db.ledger.size).toBe(0); expect(w.db.orders.size).toBe(0);
  });
  it('não cobra renovações históricas em segundo plano', async () => {
    const w = world(); credit(w.ctx('ana'), 'rui', 1000,'saldo-antigo');
    w.db.subs.put({ id: 'legacy', user: 'rui', creator: 'ana', cents: 200, until: T0 - 100, renew: true, at: T0 - 200 });
    w.db.plans.put({ id: 'ana', user: 'ana', name: 'Antigo', cents: 200, perks: [], on: true });
    w.pass(864e5); expect(balance(w.ctx('ana'), 'rui')).toBe(1000); expect(w.db.subs.get('legacy')?.until).toBe(T0-100);
  });
  it('feed social continua sem anúncios nem cobranças', async () => {
    const w = world(); await w.befriend('rui','ana'); const post = await w.as('ana','publish',{...text,text:'Publicação normal'});
    for (let i=0;i<6;i++) await w.as('rui','publish',{...text,text:'Post '+i});
    w.db.ads.put({id:'legacy',owner:'ana',post:post.id,budget:500,spent:0,topics:[],min:18,max:99,views:0,clicks:0,state:'ativo',at:T0});
    const result=await w.as('rui','getFeed',{scope:'paraTi'}); expect(result.items.every(p=>!p.ad)).toBe(true);
    expect(w.db.ads.get('legacy')?.spent).toBe(0);
  });
});

describe('descobrir', () => {
  it('pesquisa sem acentos, só no que se pode ver, e responde com fontes', async () => { const w = world(); await w.as('ana', 'publish', { ...text, text: 'O melhor café de Braga fica na praça velha.' }); await w.as('ana', 'publish', { media: [], audience: 'eu', text: 'café secreto' }); expect((await w.as('rui', 'search', { q: 'cafe' })).posts).toHaveLength(1); const a = await w.as('rui', 'ask', { q: 'onde há bom café em Braga?' }); expect(a).toMatchObject({ ai: false }); expect(a.text).toContain('praça velha'); expect(a.sources).toHaveLength(1); });
  it('uma conta sozinha não domina as tendências', async () => { const w = world(); for (let i = 0; i < 5; i++) await w.as('ana', 'publish', { ...text, text: `#promo ${i}` }); await w.as('rui', 'publish', { ...text, text: '#chuva' }); await w.as('eva', 'publish', { ...text, text: '#chuva forte' }); expect((await w.as('zex', 'getTrends', undefined))[0]!.tag).toBe('chuva'); });
});

describe('convívio', () => {
  it('a pergunta é a mesma para todos, conta quem respondeu e muda no dia seguinte', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const ask = await w.as('ana', 'getDaily', undefined); expect((await w.as('eva', 'getDaily', undefined)).text).toBe(ask.text); expect(ask).toMatchObject({ count: 0, mine: false });
    await w.as('eva', 'publish', { ...text, text: 'eu acho', daily: true }); await w.as('rui', 'publish', { ...text, text: 'só amigos', audience: 'amigos', daily: true }); expect((await w.as('ana', 'getDaily', undefined)).people.map((p) => p.id)).toEqual(['rui', 'eva']); expect(await w.as('eva', 'getDaily', undefined)).toMatchObject({ count: 0, mine: true });
    const list = (await w.as('ana', 'getPosts', { show: 'pergunta' })).items; expect(list.map((p) => p.daily?.text)).toEqual([ask.text, ask.text]); w.pass(864e5); const next = await w.as('ana', 'getDaily', undefined); expect(next.text).not.toBe(ask.text); expect(next.count).toBe(0); expect((await w.as('ana', 'getPosts', { show: 'pergunta' })).items).toEqual([]);
  });
  it('Perto junta quem é da mesma terra, sem ligar a acentos, e respeita bloqueios e menores', async () => {
    const w = world(); w.add('puto', '2012-01-01'); for (const [u, city] of [['ana', 'Évora'], ['rui', 'evora'], ['eva', 'Paris'], ['puto', 'Évora']]) w.db.users.patch(u!, { city: city! });
    await w.as('rui', 'publish', { ...text, text: 'na praça' }); await w.as('eva', 'publish', { ...text, text: 'em Paris' }); await w.as('rui', 'saveEvent', { name: 'Café', about: '', at: T0 + 36e5, place: 'Praça', audience: 'publico', tone: 0 });
    const near = await w.as('ana', 'getNear', {}); expect(near.people.map((p) => p.id)).toEqual(['rui']); expect(near.events.map((e) => e.name)).toEqual(['Café']); expect(near.places).toContain('Paris'); expect(await feed(w, 'ana', 'perto:EVORA')).toEqual(['na praça']); expect(await feed(w, 'ana', 'perto:')).toEqual([]);
    await w.as('rui', 'block', { who: 'ana', on: true }); expect((await w.as('ana', 'getNear', {})).people).toEqual([]);
  });
  it('a demonstração volta a ter notas e respostas em cada dia, sem repetir publicações', async () => {
    const w = world(); seedWorld(w.ctx('')); party(w.ctx('')); welcome(w.ctx('ana'), 'ana'); const notes = async () => (await w.as('ana', 'getProfile', { who: 'yara' })).note?.text, mine = () => w.db.posts.all().filter((p) => p.daily).length;
    const first = await notes(); expect(first).toBeTruthy(); expect((await w.as('ana', 'getDaily', undefined)).count).toBe(2); expect(mine()).toBe(2);
    w.pass(26 * 36e5); expect(await notes()).toBeUndefined(); party(w.ctx('')); party(w.ctx('')); expect(await notes()).toBeTruthy(); expect(await notes()).not.toBe(first); expect((await w.as('ana', 'getDaily', undefined)).count).toBe(2); expect(mine()).toBe(2);
    // Uma resposta já comentada fica no dia dela.
    await w.as('ana', 'comment', { post: w.db.posts.all().find((p) => p.daily && p.author === 'tomas')!.id, text: 'Pergunto já' }); w.pass(26 * 36e5); party(w.ctx('')); expect((await w.as('ana', 'getDaily', undefined)).count).toBe(2); expect(mine()).toBe(3);
  });
  it('só se acena a amigos, uma vez até haver resposta', async () => {
    const w = world(); await expect(w.as('ana', 'wave', { who: 'rui' })).rejects.toThrow(/amigos/); await w.befriend('ana', 'rui'); await w.as('ana', 'wave', { who: 'rui' }); expect((await w.as('rui', 'getNotices', undefined)).filter((n) => n.kind === 'aceno')).toHaveLength(1);
    await expect(w.as('ana', 'wave', { who: 'rui' })).rejects.toThrow(/Já acenaste/); w.pass(1000); await w.as('rui', 'wave', { who: 'ana' }); w.pass(1000); await w.as('ana', 'wave', { who: 'rui' });
  });
});
describe('aniversários', () => {
  it('só os amigos veem o dia, nunca o ano, e só se a pessoa quiser', async () => {
    const w = world(); await w.befriend('ana', 'rui'); w.db.users.patch('rui', { birth: '1990-12-03' });
    const [b] = await w.as('ana', 'getBirthdays', undefined); expect(b).toMatchObject({ date: '12-03', days: 2, wished: false }); expect(JSON.stringify(await w.as('ana', 'getProfile', { who: 'rui' }))).not.toContain('1990'); expect((await w.as('eva', 'getProfile', { who: 'rui' })).birthday).toBeUndefined();
    await w.as('rui', 'updateSettings', { aniversario: 'proximos' }); expect(await w.as('ana', 'getBirthdays', undefined)).toEqual([]); await w.as('rui', 'updateSettings', { aniversario: 'ninguem' }); expect(await w.as('ana', 'getBirthdays', undefined)).toEqual([]);
    const { aniversario: _, ...old } = w.db.users.get('rui')!.settings; w.db.users.patch('rui', { settings: old }); expect(await w.as('ana', 'getBirthdays', undefined)).toEqual([]);
  });
  it('mural: abre no dia, junta uma mensagem por pessoa e fecha depois', async () => {
    const w = world(); await w.befriend('ana', 'rui'); w.db.users.patch('rui', { birth: '1992-12-01' }); await w.as('ana', 'wish', { who: 'rui', text: 'Parabéns!' }); await w.as('ana', 'wish', { who: 'rui', text: 'Parabéns, Rui!' });
    const wall = await w.as('rui', 'getWall', { who: 'rui' }); expect(wall.today).toBe(true); expect(wall.wishes.map((k) => k.text)).toEqual(['Parabéns, Rui!']); expect((await w.as('rui', 'getNotices', undefined)).filter((n) => n.kind === 'parabens')).toHaveLength(1);
    await expect(w.as('eva', 'wish', { who: 'rui', text: 'olá' })).rejects.toThrow(/mural/); await expect(w.as('eva', 'deleteWish', { id: wall.wishes[0]!.id })).rejects.toThrow(/Só quem/);
    w.pass(9 * 864e5); await expect(w.as('ana', 'wish', { who: 'rui', text: 'atrasado' })).rejects.toThrow(/fechou/); await w.as('rui', 'deleteWish', { id: wall.wishes[0]!.id }); expect((await w.as('rui', 'getWall', { who: 'rui' })).wishes).toEqual([]);
  });
  it('avisa no dia uma única vez, e 29 de fevereiro festeja-se a 28', async () => {
    const w = world(); await w.befriend('ana', 'rui'); w.db.users.patch('rui', { birth: '1992-12-02' }); w.pass(864e5); w.pass(36e5); expect((await w.as('ana', 'getNotices', undefined)).filter((n) => n.kind === 'aniversario')).toHaveLength(1);
    w.db.users.patch('rui', { birth: '1992-02-29' }); expect((await w.as('ana', 'getBirthdays', undefined))[0]!.days).toBe(Math.round((Date.UTC(2027, 1, 28) - Date.UTC(2026, 11, 2)) / 864e5));
  });
});
