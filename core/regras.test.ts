import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser, eraseUser } from './people';
import { rate } from './posts';
import { createDb } from './store';
import { tick } from './tick';
import type { Settings } from './types';

// Terça-feira, ao meio-dia.
const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5, D = 24 * H;
function world(people = ['ana', 'rui', 'eva', 'gil'], limits = false) {
  const db = createDb(), pushed: { to: string; title: string }[] = []; let now = T0;
  const env: Env = { online: () => true, emit: () => {}, push: (to, m) => { pushed.push({ to, title: m.title }); }, dropMedia: () => {}, limits, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  const add = (h: string, birth = '1990-05-05', name = h[0]!.toUpperCase() + h.slice(1)) => createUser(ctx(''), { name, handle: h, birth, id: h }); people.forEach((h) => add(h));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id;
  const set = (u: string, s: Partial<Settings>) => db.users.patch(u, { settings: { ...db.users.get(u)!.settings, ...s } });
  const texts = (u: string, kind?: string) => db.notices.by('user', u).filter((n) => !kind || n.kind === kind).map((n) => n.text ?? '');
  const feed = async (u: string) => (await as(u, 'getFeed', { scope: 'paraTi' })).items;
  return { db, as, ctx, add, befriend, post, set, texts, feed, pushed, now: () => now, pass: (ms: number) => { now += ms; }, tick: () => tick(ctx('')) };
}
const group = { name: 'Vizinhos', about: '', rules: ['Respeito'], topic: 'bairro', privacy: 'publico' as const, askJoin: false, askPost: false, tone: 1 }, event = { name: 'Jantar', about: '', at: T0 + 2 * D, place: 'Rua do Anjo, Braga', audience: 'publico' as const, tone: 0 };

describe('publicar e comentar', () => {
  it('marcar alguém com menos de 16 fecha a publicação entre amigos, também ao editar', async () => {
    const w = world(); w.add('mia', '2012-06-01'); for (const [from, to] of [['ana', 'mia'], ['mia', 'ana']] as const) w.db.edges.put({ id: `amigo:${from}>${to}`, kind: 'amigo', from, to, at: T0 });
    const r = await w.as('ana', 'publish', { text: 'Com a Mia', audience: 'publico', media: [], tagged: ['mia'] }); expect(r).toMatchObject({ closer: true }); expect(w.db.posts.get(r.id)!.audience).toBe('amigos');
    expect(await w.as('ana', 'publish', { text: 'Com o Rui', audience: 'publico', media: [], tagged: ['rui'] })).not.toHaveProperty('closer');
    const id = await w.post('ana', 'Sem ninguém'); await w.as('ana', 'editPost', { id, tagged: ['mia'] }); expect(w.db.posts.get(id)!.audience).toBe('amigos');
  });
  it('um empate numa sondagem ganha uma hora, e só uma vez', async () => {
    const w = world(), id = await w.post('ana', 'Onde?', { poll: { options: ['Praia', 'Serra'], hours: 1 } }), [a, b] = w.db.posts.get(id)!.poll!.options; await w.as('rui', 'vote', { id, options: [a!.id] }); await w.as('eva', 'vote', { id, options: [b!.id] });
    w.pass(H); w.tick(); expect(w.db.posts.get(id)!.poll).toMatchObject({ extra: true }); expect(w.db.posts.get(id)!.poll!.told).toBeFalsy(); expect((await w.as('gil', 'getPost', { id })).poll).toMatchObject({ closed: false, extra: true }); expect(w.texts('ana', 'sondagem')).toEqual([]);
    w.pass(H + 5000); w.tick(); expect(w.db.posts.get(id)!.poll!.told).toBe(true); expect(w.db.notices.by('user', 'ana').find((n) => n.kind === 'sondagem')!.name).toMatch(/Empate/);
  });
  it('diz que mudou depois de eu reagir, até eu voltar a reagir', async () => {
    const w = world(), id = await w.post('ana', 'Gosto de cães'); await w.as('rui', 'react', { id, kind: 'gosto' }); expect(await w.as('rui', 'getPost', { id })).not.toHaveProperty('turned');
    await w.as('ana', 'editPost', { id, text: 'Não gosto de cães' }); expect(await w.as('rui', 'getPost', { id })).toMatchObject({ turned: true }); expect(await w.as('eva', 'getPost', { id })).not.toHaveProperty('turned'); await w.as('rui', 'react', { id, kind: 'uau' }); expect(await w.as('rui', 'getPost', { id })).not.toHaveProperty('turned');
  });
  it('só quem publicou sabe que é a primeira vez que alguém lhe comenta', async () => {
    const w = world(), a = await w.post('ana', 'um'), b = await w.post('ana', 'dois'); await w.as('rui', 'comment', { post: a, text: 'Olá' }); await w.as('rui', 'comment', { post: b, text: 'Outra vez' });
    expect((await w.as('ana', 'getComments', { post: a, sort: 'melhores' }))[0]).toMatchObject({ first: true }); expect((await w.as('ana', 'getComments', { post: b, sort: 'melhores' }))[0]).not.toHaveProperty('first'); expect((await w.as('eva', 'getComments', { post: a, sort: 'melhores' }))[0]).not.toHaveProperty('first');
  });
  it('sobe a conversa a que quem publicou respondeu e junta o texto copiado', async () => {
    const w = world(['ana', 'rui', 'eva', 'gil', 'zeca', 'lia']), post = await w.post('ana', 'E esta?'), copy = 'Copia isto e cola no teu mural!'; for (const u of ['rui', 'eva', 'gil']) await w.as(u, 'comment', { post, text: u === 'eva' ? copy.toUpperCase() : copy });
    await w.as('zeca', 'comment', { post, text: 'Sem resposta' }); const c = await w.as('lia', 'comment', { post, text: 'Conta mais' }); await w.as('ana', 'comment', { post, text: 'Conto já', parent: c.id });
    const l = await w.as('rui', 'getComments', { post, sort: 'melhores' }); expect(l[0]!.text).toBe('Conta mais'); expect(l.filter((k) => k.same)).toHaveLength(1); expect(l.find((k) => k.same)).toMatchObject({ same: 2, author: { id: 'rui' } }); expect(l.slice(-2).map((k) => k.author.id).sort()).toEqual(['eva', 'gil']);
  });
  it('uma perda não recebe gargalhadas nem se sugere a quem não conhece', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const id = await w.post('ana', 'O meu avô faleceu ontem.'); expect(await w.as('rui', 'getPost', { id })).toMatchObject({ tender: true }); await expect(w.as('rui', 'react', { id, kind: 'riso' })).rejects.toThrow(/perda/); await w.as('rui', 'react', { id, kind: 'triste' });
    expect((await w.feed('rui')).some((p) => p.id === id)).toBe(true); expect((await w.feed('gil')).some((p) => p.id === id)).toBe(false);
  });
});

describe('Início', () => {
  it('um encontro cancelado ou passado deixa de se sugerir', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', event), p = await w.post('ana', 'Venham daí', { event: id }); expect((await w.feed('gil')).some((k) => k.id === p)).toBe(true); await w.as('ana', 'cancelEvent', { id }); expect((await w.feed('gil')).some((k) => k.id === p)).toBe(false);
  });
  it('a mesma ligação de várias pessoas aparece uma vez, com a conta', async () => {
    const w = world(), link = 'https://exemplo.pt/ver?v=1'; for (const u of ['ana', 'rui', 'eva']) { await w.befriend('gil', u); await w.post(u, 'Vejam', { link: `${link}&utm_source=${u}` }); }
    const seen = (await w.feed('gil')).filter((p) => p.link); expect(seen).toHaveLength(1); expect(seen[0]!.same).toBe(2);
    await w.post('eva', 'Li isto tudo e discordo de quase tudo o que lá vem escrito.', { link }); expect((await w.feed('gil')).filter((p) => p.link)).toHaveLength(2);
    await w.post('rui', 'E esta', { link: 'https://exemplo.pt/ver?v=2' }); expect((await w.feed('gil')).filter((p) => p.link)).toHaveLength(3);
  });
  it('quem faz anos sobe, e diz-se porquê', async () => {
    const w = world(); w.add('lia', '1991-12-01'); await w.befriend('gil', 'lia'); w.set('lia', { aniversario: 'amigos' }); const id = await w.post('lia', 'Mais um ano'); expect((await w.as('gil', 'getWhy', { id })).reasons.map((r) => r.text)).toContain('Lia faz anos hoje');
  });
  it('quem se passa sempre à frente aparece menos, com a razão à vista, menos se for dos próximos', async () => {
    const w = world(); await w.befriend('gil', 'ana'); for (let k = 0; k < 8; k++) await w.as('gil', 'seen', { list: [{ id: await w.post('ana', `Coisa ${k}`), ms: 400 }] }); const id = await w.post('ana', 'Mais uma'), why = async () => (await w.as('gil', 'getWhy', { id })).reasons.map((r) => r.text);
    expect(await why()).toContain('Tens passado à frente do que Ana publica'); await w.as('gil', 'setLink', { who: 'ana', kind: 'proximo', on: true }); expect(await why()).not.toContain('Tens passado à frente do que Ana publica');
  });
  it('um assunto visto muitas vezes no dia pesa metade, a não ser que se tenha pedido para o ver', async () => {
    // As mesmas cinco vistas, da mesma pessoa: num caso sobre desporto, no outro sobre nada em especial. Só muda o assunto.
    const after = async (text: string, temas = {}) => {
      const w = world(), ids: string[] = []; for (let k = 0; k < 5; k++) ids.push(await w.post('ana', `${text} ${k}`)); const last = await w.post('ana', 'Que jogo de futebol'); await w.as('gil', 'seen', { list: ids.map((id) => ({ id, ms: 2000 })) });
      w.db.signals.put({ id: 'gil', authors: {}, topics: { desporto: 12 } } as never); w.set('gil', { temas }); w.pass(6e4); const r = rate(w.ctx('gil'), w.db.posts.get(last)!); return { score: r.score, why: r.why.join() };
    };
    const tired = await after('Outro jogo de futebol'), fresh = await after('Uma frase qualquer'); expect(fresh.why).toMatch(/Interessas-te por desporto/); expect(tired.score).toBeLessThan(fresh.score - 0.2);
    const asked = await after('Outro jogo de futebol', { desporto: 1 }); expect(asked.why).toMatch(/Pediste para ver mais sobre desporto/); expect(asked.score).toBeGreaterThan(tired.score);
  });
});

describe('conversas, chamadas e diretos', () => {
  const chat = async (w: ReturnType<typeof world>) => { await w.befriend('ana', 'rui'); return (await w.as('ana', 'openChat', { who: 'rui' })).id; };
  it('assinala a pergunta que ficou por responder e o sossego de um amigo', async () => {
    const w = world(), id = await chat(w), mine = async () => (await w.as('rui', 'getChats', undefined)).find((c) => c.id === id)!; await w.as('ana', 'sendMessage', { chat: id, text: 'Vens ao jantar?' }); expect(await mine()).not.toHaveProperty('owed'); w.pass(D + H); expect((await mine()).owed).toBeGreaterThan(0); await w.as('rui', 'sendMessage', { chat: id, text: 'Vou' }); expect(await mine()).not.toHaveProperty('owed');
    w.set('ana', { sossego: w.now() + 2 * H }); expect(await mine()).toMatchObject({ calm: true }); w.set('ana', { online: false }); expect(await mine()).not.toHaveProperty('calm');
  });
  it('uma corrente diz que o é e só segue para uma conversa de cada vez', async () => {
    const w = world(); await chat(w); await w.befriend('ana', 'eva'); const a = (await w.as('ana', 'openChat', { who: 'rui' })).id, b = (await w.as('ana', 'openChat', { who: 'eva' })).id; await w.as('ana', 'sendMessage', { chat: a, text: 'Passa a dez pessoas' }); const last = () => w.db.messages.all().filter((m) => m.kind === 'texto').sort((p, q) => q.at - p.at)[0]!;
    for (let k = 0; k < 5; k++) await w.as('ana', 'forward', { id: last().id, to: [k % 2 ? a : b] }); expect(last().hops).toBe(5); expect((await w.as('ana', 'getMessages', { chat: last().chat })).items.at(-1)).toMatchObject({ forwarded: true, far: true });
    await expect(w.as('ana', 'forward', { id: last().id, to: [a, b] })).rejects.toThrow(/uma de cada vez/); await w.as('ana', 'forward', { id: last().id, to: [a] });
  });
  it('a conversa de um encontro arruma-se duas semanas depois e volta com uma mensagem', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', event); await w.as('rui', 'rsvp', { id, state: 'vou' }); const c = (await w.as('rui', 'eventChat', { id })).id, put = () => w.db.chatMembers.get(`${c}:rui`)!.archived; w.pass(10 * D); w.tick(); expect(put()).toBeFalsy(); w.pass(8 * D); w.tick(); expect(put()).toBe(true); await w.as('ana', 'eventChat', { id }); await w.as('ana', 'sendMessage', { chat: c, text: 'Repetimos?' }); expect(put()).toBeFalsy();
  });
  it('quem é próximo passa o sossego à segunda chamada', async () => {
    const w = world(), id = await chat(w), ring = async () => { const n = w.pushed.length; await w.as('ana', 'startRoom', { kind: 'chamada', chat: id, video: false, peer: 'pa' }); w.pass(46_000); w.tick(); return w.pushed.slice(n).some((p) => /está a ligar-te/.test(p.title)); };
    w.set('rui', { sossego: T0 + 9 * H }); expect(await ring()).toBe(false); expect(await ring()).toBe(false); w.pass(H); await w.as('rui', 'setLink', { who: 'ana', kind: 'proximo', on: true }); expect(await ring()).toBe(false); expect(await ring()).toBe(true);
  });
  it('um direto sem ninguém fecha-se ao fim de meia hora', async () => {
    const w = world(), r = await w.as('ana', 'startRoom', { kind: 'direto', video: false, audience: 'publico', peer: 'p1' }), shut = () => !!w.db.rooms.get(r.id)!.ended; w.tick(); w.pass(20 * 6e4); await w.as('rui', 'joinRoom', { id: r.id, peer: 'p2' }); w.tick(); w.pass(20 * 6e4); w.tick(); expect(shut()).toBe(false); await w.as('rui', 'leaveRoom', { id: r.id }); w.tick(); w.pass(31 * 6e4); w.tick(); expect(shut()).toBe(true); expect(w.texts('ana', 'lembrete')[0]).toMatch(/meia hora/);
  });
  it('fala primeiro quem ainda não falou, e a mesma frase não se repete', async () => {
    const w = world(), { id } = await w.as('ana', 'startRoom', { kind: 'sala', title: 'Serão', video: false, audience: 'publico', peer: 'pa' }); for (const u of ['rui', 'eva']) await w.as(u, 'joinRoom', { id, peer: `p${u}` }); await w.as('ana', 'setRoomRole', { id, who: 'rui', do: 'orador' }); await w.as('ana', 'setRoomRole', { id, who: 'rui', do: 'ouvinte' }); await w.as('rui', 'setMyRoom', { id, hand: true }); await w.as('eva', 'setMyRoom', { id, hand: true });
    const turn = Object.fromEntries((await w.as('ana', 'getRoom', { id })).members.map((m) => [m.person.id, m.turn])); expect(turn).toMatchObject({ eva: 1, rui: 2 });
    await w.as('rui', 'sayInRoom', { id, text: 'Olá a todos' }); await expect(w.as('rui', 'sayInRoom', { id, text: 'olá a todos ' })).rejects.toThrow(/agora mesmo/); w.pass(30_000); await w.as('rui', 'sayInRoom', { id, text: 'Olá a todos' });
  });
});

describe('encontros', () => {
  it('quando a data muda, quem ia confirma outra vez', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', event); await w.as('rui', 'rsvp', { id, state: 'vou' }); await w.as('ana', 'saveEvent', { ...event, id, at: event.at + D }); expect(await w.as('rui', 'getEvent', { id })).toMatchObject({ mine: 'vou', confirm: true }); expect(await w.as('ana', 'getEvent', { id })).toMatchObject({ unsure: 1, going: 2 }); await w.as('rui', 'rsvp', { id, state: 'vou' }); expect(await w.as('rui', 'getEvent', { id })).not.toHaveProperty('confirm'); expect(await w.as('ana', 'getEvent', { id })).not.toHaveProperty('unsure');
  });
  it('o que muda em cima da hora diz-se como tal', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', { ...event, at: T0 + 2 * H }); await w.as('rui', 'rsvp', { id, state: 'vou' }); await w.as('ana', 'saveEvent', { ...event, id, at: T0 + 2 * H, place: 'Largo do Carmo' }); expect(w.texts('rui', 'eventoMudou')).toEqual(['Mudou em cima da hora: o sítio.']); await w.as('ana', 'cancelEvent', { id }); expect(w.texts('rui', 'eventoMudou')).toEqual(['Foi cancelado em cima da hora. Já não vás.']);
  });
  it('quem hesita sabe que restam poucos lugares, e quem vai sabe que há fila', async () => {
    const w = world(['ana', 'rui', 'eva', 'gil']), a = (await w.as('ana', 'saveEvent', { ...event, seats: 3 })).id, b = (await w.as('ana', 'saveEvent', { ...event, seats: 2 })).id; await w.as('rui', 'rsvp', { id: a, state: 'talvez' }); await w.as('eva', 'rsvp', { id: b, state: 'vou' }); await w.as('gil', 'rsvp', { id: b, state: 'vou' });
    w.pass(D); w.tick(); w.pass(H); w.tick(); expect(w.texts('rui', 'eventoMudou')).toEqual(['Restam 2 lugares. Diz se vais.']); expect(w.texts('eva', 'eventoMudou')).toEqual(['Há gente à espera de lugar. Se já não puderes ir, avisa.']);
  });
  it('quem é responsável fica a saber quando um menor vai ter com quem não conhece', async () => {
    const w = world(['ana', 'rui', 'tia']); w.add('mia', '2011-06-01'); await w.as('mia', 'askGuard', { parent: 'tia' }); await w.as('tia', 'setGuard', { child: 'mia', on: true, limit: 0, from: -1, to: -1 }); await w.befriend('mia', 'rui'); const far = (await w.as('ana', 'saveEvent', event)).id, near = (await w.as('rui', 'saveEvent', { ...event, name: 'Lanche' })).id; await w.as('mia', 'rsvp', { id: near, state: 'vou' }); await w.as('mia', 'rsvp', { id: far, state: 'vou' });
    const got = w.texts('tia', 'tutela').filter((t) => t.includes('encontro')); expect(got).toHaveLength(1); expect(got[0]).toMatch(/Mia vai a um encontro de Ana.*Jantar, dia 3\/12, em Rua do Anjo/);
  });
  it('sem quem o marcou, o encontro passa a quem ajudava ou fica sem efeito', async () => {
    const w = world(), a = (await w.as('ana', 'saveEvent', event)).id, b = (await w.as('ana', 'saveEvent', { ...event, name: 'Almoço' })).id; for (const id of [a, b]) await w.as('rui', 'rsvp', { id, state: 'vou' }); await w.as('ana', 'setGuest', { id: a, who: 'rui', do: 'coorganizar' }); w.db.users.patch('ana', { status: 'suspensa', until: T0 + H }); w.tick(); expect(w.db.events.get(a)!.host).toBe('ana'); w.db.users.patch('ana', { status: 'suspensa', until: undefined }); w.tick();
    expect(w.db.events.get(a)).toMatchObject({ host: 'rui' }); expect(w.db.events.get(b)).toMatchObject({ cancelled: true }); expect(w.texts('rui', 'lembrete').sort()).toEqual(['Quem marcou este encontro já não está por cá. Agora és tu quem organiza.', 'Quem o marcou já não está por cá. O encontro ficou sem efeito.']);
  });
  it('avisa quem organiza se ninguém confirmou, e mostra o feriado', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', { ...event, at: T0 + D }); w.pass(19 * H); w.tick(); w.tick(); expect(w.texts('ana', 'lembrete')).toEqual(['Ainda ninguém confirmou. Chama mais gente ou muda o dia, enquanto há tempo.']);
    const d = (await w.as('ana', 'saveEvent', { ...event, at: new Date(2026, 11, 8, 13).getTime() })).id; expect(await w.as('rui', 'getEvent', { id: d })).toMatchObject({ holiday: 'Imaculada Conceição' }); expect(await w.as('rui', 'getEvent', { id })).not.toHaveProperty('holiday');
  });
});

describe('comunidades', () => {
  it('leem-se as regras antes da primeira publicação, que fica assinalada', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', group); await w.as('rui', 'joinGroup', { id }); expect(await w.as('rui', 'getGroup', { id })).toMatchObject({ agree: true }); expect(await w.as('ana', 'getGroup', { id })).not.toHaveProperty('agree'); await expect(w.post('rui', 'Olá', { group: id })).rejects.toThrow(/regras/); await w.as('rui', 'agreeRules', { id });
    const a = await w.post('rui', 'Olá', { group: id }), b = await w.post('rui', 'Outra', { group: id }); expect(await w.as('ana', 'getPost', { id: a })).toMatchObject({ debut: true }); expect(await w.as('ana', 'getPost', { id: b })).not.toHaveProperty('debut'); expect(await w.as('rui', 'getGroup', { id })).not.toHaveProperty('agree');
  });
  it('quem modera afasta até uma semana; para sempre, só quem administra', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', group); for (const u of ['rui', 'eva']) await w.as(u, 'joinGroup', { id }); await w.as('ana', 'setMember', { id, who: 'rui', do: 'moderador' }); await expect(w.as('rui', 'setMember', { id, who: 'eva', do: 'banir' })).rejects.toThrow(/7 dias/); await expect(w.as('rui', 'setMember', { id, who: 'eva', do: 'banir', days: 30 })).rejects.toThrow(/7 dias/); await w.as('rui', 'setMember', { id, who: 'eva', do: 'banir', days: 7 }); await w.as('ana', 'setMember', { id, who: 'eva', do: 'banir' }); expect(w.db.members.get(`${id}:eva`)).toMatchObject({ state: 'banido', until: undefined });
  });
  it('afastamento comunitário deixa aviso privado sem revelar o decisor nem enviar push',async()=>{
    const w=world(),{id}=await w.as('ana','createGroup',group);await w.as('eva','joinGroup',{id});
    const u=w.db.users.get('eva')!;w.set('eva',{avisos:{...u.settings.avisos,sistema:false}});
    await w.as('eva','block',{who:'ana',on:true});w.pushed.length=0;
    await w.as('ana','setMember',{id,who:'eva',do:'banir',reason:'Razão de teste'});
    expect((await w.as('eva','getNotices',undefined)).find(n=>n.kind==='moderacao')).toMatchObject({who:[],text:expect.stringContaining('Razão de teste')});
    expect(w.pushed).toEqual([]);
    await w.as('ana','setMember',{id,who:'eva',do:'perdoar'});expect((await w.as('eva','getNotices',undefined)).some(n=>n.kind==='moderacao'&&n.text?.includes('foi levantado'))).toBe(true);expect(w.pushed).toEqual([]);
  });
  it('estados de membros impedem contornar banimento, aceitar convites por terceiros e promover não membros',async()=>{
    const w=world(),{id}=await w.as('ana','createGroup',group);
    for(const who of ['rui','eva'])await w.as(who,'joinGroup',{id});
    await w.as('ana','setMember',{id,who:'rui',do:'moderador'});
    await w.as('ana','setMember',{id,who:'eva',do:'banir'});
    const banned=w.db.members.get(id+':eva');
    for(const action of ['aceitar','recusar','remover','perdoar','banir','cargo'] as const) {
      await expect(w.as('rui','setMember',{id,who:'eva',do:action,...(action==='banir'&&{days:1})})).rejects.toThrow();
      expect(w.db.members.get(id+':eva')).toEqual(banned);
    }
    await expect(w.as('eva','joinGroup',{id})).rejects.toThrow();
    await expect(w.as('ana','setMember',{id,who:'eva',do:'dono'})).rejects.toThrow();
    expect(w.db.members.get(id+':ana')?.role).toBe('dono');
    await w.as('ana','setMember',{id,who:'eva',do:'perdoar'});
    expect(w.db.members.has(id+':eva')).toBe(false);
    await w.as('ana','inviteToGroup',{id,who:['eva']});
    await expect(w.as('ana','setMember',{id,who:'eva',do:'aceitar'})).rejects.toThrow();
    await expect(w.as('ana','setMember',{id,who:'eva',do:'admin'})).rejects.toThrow();
    expect(w.db.members.get(id+':eva')?.state).toBe('convidado');
    await w.as('eva','joinGroup',{id});
    expect(w.db.members.get(id+':eva')?.state).toBe('membro');
    await expect(w.as('rui','setMember',{id,who:'eva',do:'recusar'})).rejects.toThrow();
    await w.as('rui','setMember',{id,who:'eva',do:'banir',days:7});
    await w.as('ana','setMember',{id,who:'eva',do:'banir'});
    expect(w.db.members.get(id+':eva')?.until).toBeUndefined();
  });
  it('três meses sem aparecer passam a comunidade a quem ajuda', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', group); for (const u of ['rui', 'eva']) await w.as(u, 'joinGroup', { id }); await w.as('ana', 'setMember', { id, who: 'rui', do: 'moderador' }); w.pass(89 * D); w.db.users.patch('rui', { seen: w.now() }); w.tick(); expect(w.db.members.get(`${id}:ana`)!.role).toBe('dono'); w.pass(2 * D); w.tick(); expect([w.db.members.get(`${id}:ana`)!.role, w.db.members.get(`${id}:rui`)!.role]).toEqual(['admin', 'dono']); expect(w.texts('rui', 'grupoAceite').at(-1)).toMatch(/Agora és tu/);
  });
  it('pedidos e convites esquecidos caem ao fim de um mês', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', { ...group, askJoin: true }); await w.as('rui', 'joinGroup', { id }); await w.as('ana', 'inviteToGroup', { id, who: ['eva'] }); w.pass(29 * D); w.tick(); expect([w.db.members.has(`${id}:rui`), w.db.members.has(`${id}:eva`)]).toEqual([true, true]); w.pass(2 * D); w.tick(); expect([w.db.members.has(`${id}:rui`), w.db.members.has(`${id}:eva`), w.db.members.has(`${id}:ana`)]).toEqual([false, false, true]);
  });
});

describe('pessoas', () => {
  it('o @ antigo continua a levar ao perfil e ninguém o apanha durante um mês', async () => {
    const w = world(); await w.as('ana', 'updateProfile', { handle: 'aninhas' }); expect((await w.as('rui', 'getProfile', { who: 'ana' })).handle).toBe('aninhas'); w.db.users.del('rui'); w.add('rui'); await expect(w.as('eva', 'updateProfile', { handle: 'rui' })).rejects.toThrow(); await w.as('gil', 'updateProfile', { handle: 'gilberto' }); await expect(w.as('eva', 'updateProfile', { handle: 'gil' })).rejects.toThrow(/esteve em uso/); w.pass(31 * D); await w.as('eva', 'updateProfile', { handle: 'gil' }); expect((await w.as('rui', 'getProfile', { who: 'gil' })).id).toBe('gil');
  });
  it('muda-se de @ duas vezes em duas semanas, e o nome novo assinala-se sem dizer o antigo', async () => {
    const w = world(); await w.as('ana', 'updateProfile', { handle: 'ana1' }); await w.as('ana', 'updateProfile', { handle: 'ana2' }); await expect(w.as('ana', 'updateProfile', { handle: 'ana3' })).rejects.toThrow(/duas vezes/); await w.as('ana', 'updateProfile', { handle: 'ana2', bio: 'olá' }); w.pass(15 * D); await w.as('ana', 'updateProfile', { handle: 'ana3', name: 'Anita Lopes' });
    const p = await w.as('rui', 'getProfile', { who: 'ana' }); expect(p.renamed).toBeGreaterThan(0); expect(JSON.stringify(p)).not.toContain('"Ana"'); expect(await w.as('ana', 'getProfile', { who: 'ana' })).not.toHaveProperty('renamed'); w.pass(15 * D); expect(await w.as('rui', 'getProfile', { who: 'ana' })).not.toHaveProperty('renamed');
  });
  it('um pedido recusado só se repete passado um mês, e um esquecido desaparece ao fim de dois', async () => {
    const w = world(); await w.as('ana', 'setFriend', { who: 'rui', on: true }); await w.as('rui', 'setFriend', { who: 'ana', on: false }); await expect(w.as('ana', 'setFriend', { who: 'rui', on: true })).rejects.toThrow(/Dá tempo/); w.pass(31 * D); w.tick(); await w.as('ana', 'setFriend', { who: 'rui', on: true }); expect(w.db.edges.has('pedido:ana>rui')).toBe(true); w.pass(61 * D); w.tick(); expect(w.db.edges.has('pedido:ana>rui')).toBe(false);
    await w.as('eva', 'setFriend', { who: 'gil', on: true }); await w.as('gil', 'setFriend', { who: 'eva', on: false }); await w.as('gil', 'setFriend', { who: 'eva', on: true }); await w.as('eva', 'setFriend', { who: 'gil', on: true }); expect(w.db.edges.has('amigo:eva>gil')).toBe(true);
  });
  it('apagar a conta leva também os pedidos recusados e os acenos', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('ana', 'wave', { who: 'rui' }); await w.as('eva', 'setFriend', { who: 'ana', on: true }); await w.as('ana', 'setFriend', { who: 'eva', on: false });
    const mine = () => w.db.edges.all().filter((e) => e.from === 'ana' || e.to === 'ana'); expect(mine().map((e) => e.kind)).toEqual(expect.arrayContaining(['recusou', 'aceno'])); eraseUser(w.ctx('ana'), 'ana'); expect(mine()).toEqual([]);
  });
  it('avisa quando alguém usa o nome de um amigo meu', async () => {
    const w = world(['ana', 'rui']); w.add('falsa', '1990-01-01', ' áNA'.trim()); await w.befriend('ana', 'rui'); expect(await w.as('rui', 'getProfile', { who: 'falsa' })).toMatchObject({ twin: 'ana' }); expect(await w.as('rui', 'getProfile', { who: 'ana' })).not.toHaveProperty('twin');
  });
  it('no primeiro dia, chegar a muita gente leva mais tempo', async () => {
    const w = world(['ana', ...Array.from({ length: 12 }, (_, k) => `p${k}pessoa`)], true), ask = async () => { let n = 0; for (let k = 0; k < 12; k++) try { await w.as('ana', 'setFriend', { who: `p${k}pessoa`, on: true }); n++; } catch { /* já chega */ } return n; }; expect(await ask()).toBe(10); w.pass(D + H); expect(await ask()).toBe(12);
  });
});

describe('avisos', () => {
  it('uma rajada de reações da mesma pessoa dá um aviso só', async () => {
    const w = world(); await w.befriend('ana', 'rui'); for (let k = 0; k < 6; k++) await w.as('rui', 'react', { id: await w.post('ana', `Coisa ${k}`), kind: 'gosto' }); const kinds = w.db.notices.by('user', 'ana').filter((n) => ['gosto', 'rajada'].includes(n.kind)); expect(kinds.map((n) => n.kind)).toEqual(['rajada']); expect(kinds[0]!.who).toEqual(['rui']);
  });
  it('o que se apagou leva os avisos consigo', async () => {
    const w = world(), id = await w.post('ana', 'Olá'), c = await w.as('rui', 'comment', { post: id, text: 'Boas' }); await w.as('eva', 'react', { id, kind: 'gosto' }); expect(w.db.notices.by('user', 'ana')).toHaveLength(2); await w.as('rui', 'deleteComment', { id: c.id }); expect(w.db.notices.by('user', 'ana').map((n) => n.kind)).toEqual(['gosto']); await w.as('ana', 'deletePost', { id }); expect(w.db.notices.by('user', 'ana')).toEqual([]);
  });
  it('propõe calar o que nunca se abre, e só depois de saber o que se abre', async () => {
    const w = world(); await w.as('rui', 'follow', { who: 'ana', on: true }); for (let k = 0; k < 16; k++) { const id = await w.post('ana', `Coisa ${k}`); await w.as(['rui', 'eva', 'gil'][k % 3]!, 'comment', { post: id, text: 'Boas' }); } expect(await w.as('ana', 'getNoisy', undefined)).toBeNull(); const seg = w.db.notices.by('user', 'ana').find((n) => n.kind === 'seguidor')!; await w.as('ana', 'readNotices', { ids: [seg.id], open: true }); expect(await w.as('ana', 'getNoisy', undefined)).toEqual({ group: 'interacoes', n: 16 });
    const one = w.db.notices.by('user', 'ana').find((n) => n.kind === 'comentario')!; await w.as('ana', 'readNotices', { ids: [one.id], open: true }); expect(await w.as('ana', 'getNoisy', undefined)).toBeNull();
  });
});

it('diretórios e sugestões comunitárias não expõem membros privados ou menores a desconhecidos',async()=>{
 const w=world();w.add('mia','2012-01-01');w.set('rui',{privado:true});w.set('eva',{privado:false});
 const {id}=await w.as('ana','createGroup',{...group,rules:[]});
 // Dados sintéticos de adesão anterior, incluindo menor que tem restrições de publicação.
 for(const who of ['rui','eva','mia'])w.db.members.put({id:id+':'+who,group:id,user:who,state:'membro',role:'membro',at:w.now()});
 const listing=await w.as('gil','getMembers',{id});expect(listing.map(m=>m.person.id)).toContain('eva');expect(listing.map(m=>m.person.id)).not.toContain('rui');expect(listing.map(m=>m.person.id)).not.toContain('mia');
 expect((await w.as('ana','getMembers',{id})).map(m=>m.person.id)).toEqual(expect.arrayContaining(['rui','mia']));
 await w.befriend('gil','rui');expect((await w.as('gil','getMembers',{id})).map(m=>m.person.id)).toContain('rui');
 await w.as('eva','joinGroup',{id});const channel=(await w.as('eva','getChannels',{group:id}))[0]!;
 expect(channel.people.map(p=>p.id)).not.toContain('rui');expect(channel.people.map(p=>p.id)).not.toContain('mia');
 expect((await w.as('ana','getChannels',{group:id}))[0]!.people.map(p=>p.id)).toEqual(expect.arrayContaining(['rui','mia']));
 w.set('rui',{online:true});await w.as('rui','typing',{id:channel.id});
 expect((await w.as('eva','getChat',{id:channel.id})).typing).toBeUndefined();
 const direct=(await w.as('rui','openChat',{who:'eva'})).id;await w.as('rui','sendMessage',{chat:direct,text:'Olá, teste de privacidade'});
 expect((await w.as('eva','getChat',{id:direct})).meet?.groups).toEqual([]);
 const suggested=await w.as('eva','suggestPeople',undefined);
 expect(suggested.find(p=>p.id==='rui')?.club).toBeUndefined();expect(suggested.some(p=>p.id==='mia')).toBe(false);
 await w.as('ana','updateGroup',{id,privacy:'privado'});expect((await w.as('gil','getGroup',{id})).friends).toEqual([]);
 expect((await w.as('gil','search',{q:'Vizinhos'})).groups.find(g=>g.id===id)?.friends).toEqual([]);
 await expect(w.as('gil','getMembers',{id})).rejects.toThrow();
});

describe('separação entre gestão comunitária e casos da plataforma', () => {
  it('só mostra sinais locais de spam deduplicados sem provas, estado ou identidade do caso', async () => {
    const w=world(), {id}=await w.as('ana','createGroup',group);
    for(const u of ['rui','eva','gil'])await w.as(u,'joinGroup',{id});
    await w.as('rui','agreeRules',{id});
    const p=await w.post('rui','Texto inicial privado da prova',{group:id});
    await w.as('eva','report',{what:'publicacao',target:p,reason:'spam',note:'Nota confidencial'});
    await w.as('gil','report',{what:'publicacao',target:p,reason:'spam',note:''});
    await w.as('eva','report',{what:'publicacao',target:p,reason:'menores',note:''});
    await w.as('rui','editPost',{id:p,text:'Texto atual'});
    expect(await w.as('ana','getGroupReports',{id})).toEqual([{id:'publicacao:'+p,what:'publicacao',href:'/p/'+p}]);
    await expect(w.as('eva','getGroupReports',{id})).rejects.toThrow();
    await w.as('ana','block',{who:'rui',on:true});
    expect(await w.as('ana','getGroupReports',{id})).toEqual([]);
  });
  it('exclui casos sensíveis, próprios, externos, resolvidos e conteúdo retirado', async()=>{
    const w=world(), {id}=await w.as('ana','createGroup',group);
    for(const u of ['rui','eva','gil'])await w.as(u,'joinGroup',{id});
    await w.as('rui','agreeRules',{id});await w.as('ana','agreeRules',{id});
    const a=await w.post('rui','Caso sensível',{group:id}),b=await w.post('rui','Caso próprio',{group:id}),c=await w.post('rui','Caso fechado',{group:id}),d=await w.post('rui','Caso removido',{group:id}),e=await w.post('ana','Publicação própria',{group:id});
    for(const [who,target,reason] of [['eva',a,'autolesao'],['ana',b,'spam'],['eva',c,'spam'],['eva',d,'spam'],['eva',e,'spam']] as const) await w.as(who,'report',{what:'publicacao',target,reason,note:''});
    const closed=w.db.reports.all().find(r=>r.target===c)!;w.db.reports.patch(closed.id,{state:'fechada',decision:'nada'});
    w.db.posts.patch(d,{status:'removido'});
    const external=w.db.reports.all().find(r=>r.target===b)!;w.db.reports.put({...external,id:'external',by:'fora'});
    expect(await w.as('ana','getGroupReports',{id})).toEqual([]);
    expect(w.db.reports.all()).toHaveLength(6);
  });
  it('um comentário denunciado só aparece enquanto o comentário e a conversa estão visíveis', async()=>{
    const w=world(), {id}=await w.as('ana','createGroup',group);
    for(const u of ['rui','eva','gil'])await w.as(u,'joinGroup',{id});
    await w.as('rui','agreeRules',{id});
    const p=await w.post('rui','Publicação',{group:id});
    const c=await w.as('eva','comment',{post:p,text:'Comentário'});
    await w.as('gil','report',{what:'comentario',target:c.id,reason:'spam',note:''});
    expect(await w.as('ana','getGroupReports',{id})).toEqual([{id:'comentario:'+c.id,what:'comentario',href:'/p/'+p+'?c='+c.id}]);
    w.db.comments.patch(c.id,{hidden:true});
    expect(await w.as('ana','getGroupReports',{id})).toEqual([]);
  });

});

it('convites de comunidades não contactam menores ou idades desconhecidas sem amizade mútua nem substituem pedidos',async()=>{
 const w=world();w.add('mia','2012-06-01');w.db.guards.put({id:'mia:eva',child:'mia',parent:'eva',state:'ativa',limit:0,at:T0});w.db.users.patch('gil',{birth:'idade-desconhecida'});
 const {id}=await w.as('ana','createGroup',{...group,askJoin:true});
 await w.as('ana','inviteToGroup',{id,who:['mia','gil','rui']});
 expect(w.db.members.has(id+':mia')).toBe(false);expect(w.db.members.has(id+':gil')).toBe(false);expect(w.db.members.get(id+':rui')?.state).toBe('convidado');
 await w.as('mia','joinGroup',{id});await w.as('ana','inviteToGroup',{id,who:['mia']});
 expect(w.db.members.get(id+':mia')?.state).toBe('pedido');
 await w.as('ana','setMember',{id,who:'mia',do:'aceitar'});expect(w.db.members.get(id+':mia')?.state).toBe('membro');
 for(const [from,to] of [['ana','mia'],['mia','ana']] as const)w.db.edges.put({id:`amigo:${from}>${to}`,kind:'amigo',from,to,at:T0});
 const next=await w.as('ana','createGroup',{...group,name:'Outro grupo'});
 await w.as('ana','inviteToGroup',{id:next.id,who:['mia']});expect(w.db.members.get(next.id+':mia')?.state).toBe('convidado');
});

it('convite antigo deixa de divulgar comunidade secreta ou contornar a entrada quando perde autorização',async()=>{
 const w=world();w.add('mia','2012-06-01');w.db.guards.put({id:'mia:eva',child:'mia',parent:'eva',state:'ativa',limit:0,at:T0});
 for(const [from,to] of [['ana','mia'],['mia','ana']] as const)w.db.edges.put({id:`amigo:${from}>${to}`,kind:'amigo',from,to,at:T0});
 const {id}=await w.as('ana','createGroup',{...group,privacy:'secreto',askJoin:true});
 await w.as('ana','inviteToGroup',{id,who:['mia']});
 expect((await w.as('mia','getGroup',{id})).state).toBe('convidado');
 expect((await w.as('mia','getGroups',undefined)).some(g=>g.id===id)).toBe(true);
 expect((await w.as('mia','getNotices',undefined)).some(n=>n.kind==='grupoConvite')).toBe(true);
 await w.as('mia','setFriend',{who:'ana',on:false});
 await expect(w.as('mia','getGroup',{id})).rejects.toThrow();await expect(w.as('mia','joinGroup',{id})).rejects.toThrow();
 expect((await w.as('mia','getGroups',undefined)).some(g=>g.id===id)).toBe(false);
 expect((await w.as('mia','getNotices',undefined)).some(n=>n.kind==='grupoConvite')).toBe(false);
 for(const [from,to] of [['ana','mia'],['mia','ana']] as const)w.db.edges.put({id:`amigo:${from}>${to}`,kind:'amigo',from,to,at:T0});
 await w.as('ana','inviteToGroup',{id,who:['mia']});expect((await w.as('mia','joinGroup',{id})).state).toBe('membro');
 const next=await w.as('ana','createGroup',{...group,privacy:'privado',name:'Outro grupo',askJoin:true});
 await w.as('ana','inviteToGroup',{id:next.id,who:['mia']});await w.as('mia','setFriend',{who:'ana',on:false});
 expect((await w.as('mia','getGroup',{id:next.id})).state).toBe('fora');expect((await w.as('mia','joinGroup',{id:next.id})).state).toBe('pedido');
});
