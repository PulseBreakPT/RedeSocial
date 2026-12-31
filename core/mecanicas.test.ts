import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';
import type { Live } from './types';

const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5, D = 864e5;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(), sent: { to: string[]; e: Live }[] = []; let now = T0;
  const env: Env = { online: () => true, emit: (to, e) => { sent.push({ to, e }); }, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  const add = (h: string, birth = '1990-05-05') => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth, id: h }); people.forEach((h) => add(h));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id;
  const told = (who: string) => db.notices.by('user', who).filter((n) => !['aceite', 'amizade', 'nivel'].includes(n.kind));
  return { db, as, add, befriend, post, told, sent, now: () => now, pass: (ms: number) => { now += ms; tick(ctx('sistema')); } };
}
const none = undefined as never;

describe('pergunta do dia: dar para ver', () => {
  it('mostra quantas pessoas responderam, mas só abre as respostas a quem também responde', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const id = await w.post('rui', 'Rabanadas', { daily: true });
    const shut = await w.as('ana', 'getDaily', none); expect(shut).toMatchObject({ count: 1, mine: false, said: [] }); expect(shut.people.map((p) => p.id)).toEqual(['rui']); expect(JSON.stringify(shut)).not.toContain('Rabanadas');
    expect((await w.as('ana', 'getPosts', { show: 'pergunta' })).items).toEqual([]); for (const scope of ['paraTi', 'amigos', 'recente', 'com:rui']) expect((await w.as('ana', 'getFeed', { scope })).items).toEqual([]);
    // A quem respondeu nada se esconde, nem a própria resposta.
    expect((await w.as('rui', 'getPosts', { show: 'pergunta' })).items.map((p) => p.id)).toEqual([id]);
    await w.post('ana', 'Filhoses', { daily: true }); expect((await w.as('ana', 'getDaily', none)).said.map((k) => k.text)).toEqual(['Rabanadas']); expect((await w.as('ana', 'getPosts', { show: 'pergunta' })).items).toHaveLength(2);
  });
  it('no dia seguinte fica aberta a toda a gente', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.post('rui', 'Rabanadas', { daily: true }); w.pass(D);
    expect((await w.as('ana', 'getPosts', { show: 'pergunta', back: 1 })).items).toHaveLength(1); expect((await w.as('ana', 'getFeed', { scope: 'amigos' })).items).toHaveLength(1);
  });
  it('«Hoje passo» só vale para hoje e não se nota', async () => {
    const w = world(); await w.as('ana', 'passDaily', { on: true }); expect((await w.as('ana', 'getDaily', none)).pass).toBe(true); expect((await w.as('rui', 'getDaily', none)).pass).toBe(false); expect(await w.as('ana', 'getHidden', none)).toEqual({ posts: [], people: [] });
    await w.as('ana', 'passDaily', { on: false }); expect((await w.as('ana', 'getDaily', none)).pass).toBe(false); await w.as('ana', 'passDaily', { on: true }); w.pass(D); expect((await w.as('ana', 'getDaily', none)).pass).toBe(false);
    await w.as('ana', 'passDaily', { on: true }); expect(w.db.hides.by('user', 'ana')).toHaveLength(1);
  });
});

describe('como acabou?', () => {
  const fim = async (w: ReturnType<typeof world>, who: string, id: string) => (await w.as(who, 'getPost', { id })).fim;
  it('conta quem espera sem dizer quem é, avisa só quem pediu e cola o final à história', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const id = await w.post('ana', 'Amanhã é a entrevista. Desejem-me sorte!');
    expect(await fim(w, 'gil', id)).toEqual({ n: 0, mine: false, state: 'aberto' }); await w.as('rui', 'askEnding', { id, on: true }); await w.as('rui', 'askEnding', { id, on: true });
    expect(await fim(w, 'rui', id)).toEqual({ n: 1, mine: true, state: 'aberto' }); const seen = await w.as('ana', 'getPost', { id }); expect(seen.fim).toEqual({ n: 1, mine: false, state: 'aberto' }); expect(JSON.stringify(seen)).not.toContain('"rui"');
    const end = await w.post('ana', 'Fiquei com o lugar!', { after: id, fim: true }); expect(await fim(w, 'gil', id)).toEqual({ n: 0, mine: false, state: 'contado', end });
    expect(w.told('rui').filter((n) => n.href.includes('fim=1')).map((n) => [n.kind, n.href, n.text])).toEqual([['publicou', `/p/${id}?fim=1`, 'Fiquei com o lugar!']]); expect(w.told('eva').some((n) => n.href.includes('fim=1'))).toBe(false);
    expect((await w.as('gil', 'getThread', { id })).items.map((p) => p.id)).toEqual([end]); expect(w.db.votes.all().map((v) => v.user)).toEqual(['ana']);
    await expect(w.as('eva', 'askEnding', { id, on: true })).rejects.toThrow(/já foi contado/); await w.as('ana', 'deletePost', { id: end }); expect((await fim(w, 'eva', id))?.state).toBe('aberto');
  });
  it('pergunta uma única vez a quem publicou, e só se houver quem espere', async () => {
    const w = world(), a = await w.post('ana', 'Levei o gato ao veterinário'), b = await w.post('ana', 'Bom dia'); expect(await fim(w, 'rui', a)).toBeUndefined(); await w.as('rui', 'askEnding', { id: a, on: true });
    w.pass(D); expect(w.told('ana')).toEqual([]); w.pass(3 * D); const asked = () => w.told('ana').filter((n) => n.href.includes('fim=1')); expect(asked().map((n) => n.href)).toEqual([`/p/${a}?fim=1`]); w.pass(5 * D); expect(asked()).toHaveLength(1); expect(await fim(w, 'ana', b)).toBeUndefined();
  });
  it('prefiro não contar fecha os pedidos sem avisar ninguém, e apagar leva tudo atrás', async () => {
    const w = world(), id = await w.post('ana', 'Fui ao médico'); await w.as('rui', 'askEnding', { id, on: true }); await expect(w.as('rui', 'closeEnding', { id, on: true })).rejects.toThrow(/Só quem publicou/); await expect(w.as('ana', 'askEnding', { id, on: true })).rejects.toThrow(/é tua/);
    await w.as('ana', 'closeEnding', { id, on: true }); expect(await fim(w, 'rui', id)).toBeUndefined(); expect(w.told('rui')).toEqual([]); await expect(w.as('rui', 'askEnding', { id, on: true })).rejects.toThrow(/prefere não contar/);
    await w.as('ana', 'closeEnding', { id, on: false }); await w.as('rui', 'askEnding', { id, on: true }); await w.as('ana', 'deletePost', { id }); expect(w.db.votes.all()).toEqual([]);
  });
  it('quem não pode ver a história não a segue, nem fica a saber do final', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const id = await w.post('ana', 'Só para amigos', { audience: 'amigos' }); await expect(w.as('eva', 'askEnding', { id, on: true })).rejects.toThrow(/já não está cá/);
    await w.as('rui', 'askEnding', { id, on: true }); await w.as('ana', 'setFriend', { who: 'rui', on: false }); await w.post('ana', 'Correu bem', { after: id, fim: true }); expect(w.told('rui').filter((n) => n.href.includes('fim=1'))).toEqual([]);
  });
});

describe('feed a dois', () => {
  it('junta o que interessa aos dois e deixa de fora o que só um pode ver', async () => {
    const w = world(['ana', 'rui', 'eva', 'gil']); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const open = await w.post('eva', 'Receita de arroz de pato'), shut = await w.post('eva', 'Só amigos: arroz', { audience: 'amigos' }); await w.post('gil', 'Nada a ver');
    await w.as('rui', 'react', { id: open, kind: 'gosto' }); await w.as('ana', 'react', { id: open, kind: 'gosto' }); await w.as('ana', 'react', { id: shut, kind: 'gosto' });
    const feed = (await w.as('ana', 'getFeed', { scope: 'com:rui' })).items; expect(feed.map((p) => p.id)).toEqual([open]); expect(feed[0]!.why).toContain('Os dois gostaram');
    await expect(w.as('ana', 'getFeed', { scope: 'com:gil' })).rejects.toThrow(/entre amigos/);
  });
});

describe('café?', () => {
  const start = async (w: ReturnType<typeof world>) => { await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); return (await w.as('ana', 'askCafe', { at: w.now(), who: ['rui', 'eva', 'gil'] })); };
  it('o primeiro bora fecha o combinado, abre a conversa e tira o convite aos outros', async () => {
    const w = world(), { id, n } = await start(w); expect(n).toBe(2); expect((await w.as('rui', 'getCafes', none)).asked.map((k) => [k.id, k.who.id, k.now])).toEqual([[id, 'ana', true]]); expect((await w.as('gil', 'getCafes', none)).asked).toEqual([]);
    expect((await w.as('rui', 'getEvent', { id })).guests.map((g) => g.person.id)).toEqual(['ana']);
    const { chat } = await w.as('rui', 'answerCafe', { id, on: true }); expect(w.db.chats.get(chat)?.kind).toBe('privada'); expect((await w.as('ana', 'getCafes', none)).mine?.with?.id).toBe('rui'); expect(w.told('ana').map((k) => [k.kind, k.href])).toEqual([['alinhou', `/mensagens/${chat}`]]);
    expect(w.told('eva')).toEqual([]); expect((await w.as('eva', 'getCafes', none)).asked).toEqual([]); await expect(w.as('eva', 'answerCafe', { id, on: true })).rejects.toThrow(/já não está de pé/); await expect(w.as('ana', 'dropCafe', { id })).rejects.toThrow(/já tem companhia/);
  });
  it('se ninguém puder desaparece, e quem convidou nunca sabe quem disse que não', async () => {
    const w = world(), { id } = await start(w); await w.as('rui', 'answerCafe', { id, on: false }); expect(w.told('rui')).toEqual([]); expect(w.told('ana')).toEqual([]); expect((await w.as('ana', 'getEvent', { id })).guests.map((g) => g.person.id)).toEqual(['ana']);
    w.pass(2 * H); expect(w.db.events.has(id)).toBe(false); expect(w.db.rsvps.by('event', id)).toEqual([]); expect(w.told('ana')).toEqual([]); expect(w.told('eva')).toEqual([]);
  });
  it('só hoje, só amigos e um de cada vez; a página do encontro obedece às mesmas regras', async () => {
    const w = world(), { id } = await start(w); await expect(w.as('ana', 'askCafe', { at: w.now(), who: ['gil'] })).rejects.toThrow(/pelo menos um amigo/); await expect(w.as('ana', 'askCafe', { at: w.now() + 2 * D, who: ['rui'] })).rejects.toThrow(/hoje/);
    await expect(w.as('gil', 'answerCafe', { id, on: true })).rejects.toThrow(/já não está de pé/); const two = await w.as('ana', 'askCafe', { at: w.now() + 3 * H, who: ['rui'] }); expect(w.db.events.has(id)).toBe(false);
    await w.as('rui', 'rsvp', { id: two.id, state: 'vou' }); expect((await w.as('rui', 'getCafes', none)).going).toHaveLength(1); await w.as('rui', 'answerCafe', { id: two.id, on: false }); expect(w.told('ana').at(-1)?.text).toContain('já não dá');
  });
});

describe('comentários ao vivo', () => {
  it('diz quem está a responder a quem tem os comentários abertos, e entrega-lhes o comentário', async () => {
    const w = world(), post = await w.post('ana', 'Olá'); await w.as('eva', 'commentPulse', { post }); w.sent.length = 0; await w.as('rui', 'commentPulse', { post, writing: true });
    expect(w.sent.filter((k) => k.e.t === 'escreve')).toEqual([{ to: ['eva'], e: { t: 'escreve', chat: `post:${post}`, who: 'rui' } }]); const see = await w.as('eva', 'commentPulse', { post }); expect(see.here).toBe(1); expect(see.writing.map((k) => k.id)).toEqual(['rui']);
    w.sent.length = 0; await w.as('rui', 'comment', { post, text: 'Olá!' }); expect(w.sent.some((k) => k.e.t === 'mudou' && k.to.includes('eva') && k.e.topics.includes('posts'))).toBe(true); expect((await w.as('eva', 'commentPulse', { post })).writing).toEqual([]);
    await w.as('rui', 'commentPulse', { post, bye: true }); expect((await w.as('eva', 'commentPulse', { post })).here).toBe(0);
  });
  it('respeita quem não mostra quando está, menores, bloqueios e o prazo', async () => {
    const w = world(); w.add('puto', '2012-01-01'); const post = await w.post('ana', 'Olá'); await w.as('rui', 'updateSettings', { online: false }); for (const u of ['rui', 'puto']) await w.as(u, 'commentPulse', { post, writing: true }).catch(() => {});
    await w.as('gil', 'commentPulse', { post, writing: true }); await w.as('eva', 'block', { who: 'gil', on: true }); expect(await w.as('eva', 'commentPulse', { post })).toEqual({ here: 0, writing: [] }); expect((await w.as('ana', 'commentPulse', { post })).writing.map((k) => k.id)).toEqual(['gil']);
    w.pass(2 * 6e4); expect((await w.as('ana', 'commentPulse', { post })).here).toBe(0); const mine = await w.post('ana', 'Só meu', { audience: 'eu' }); await expect(w.as('rui', 'commentPulse', { post: mine })).rejects.toThrow(/já não está cá/);
  });
});

describe('fios nas conversas de grupo', () => {
  it('com três respostas nasce um fio, com quem falou e a mensagem que o abriu', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const { id: chat } = await w.as('ana', 'createChat', { name: 'Malta', people: ['rui', 'eva'] }); for (const u of ['rui', 'eva']) await w.as(u, 'answerGroupChat', { id: chat, on: true }).catch(() => {});
    const say = async (who: string, text: string, reply?: string) => (await w.as(who, 'sendMessage', { chat, text, ...(reply && { reply }) })).id, root = await say('ana', 'Quem leva o pão?'), a = await say('rui', 'Eu', root); await say('eva', 'E o vinho?', a);
    const row = async (id: string) => (await w.as('ana', 'getMessages', { chat })).items.find((m) => m.id === id)!; expect((await row(root)).fio).toBeUndefined(); expect((await row(a)).em).toBeUndefined();
    const c = await say('ana', 'Levo eu', a), other = await say('rui', 'Que calor'); expect((await row(root)).fio).toMatchObject({ n: 3 }); expect((await row(root)).fio!.who.map((p) => p.id).sort()).toEqual(['ana', 'eva', 'rui']); expect((await row(c)).em).toBe(root); expect((await row(other)).em).toBeUndefined();
    const t = await w.as('eva', 'getTalkThread', { chat, id: c }); expect(t.root.id).toBe(root); expect(t.items.map((m) => m.text)).toEqual(['Eu', 'E o vinho?', 'Levo eu']); await expect(w.as('gil', 'getTalkThread', { chat, id: root })).rejects.toThrow(/Já não estás/);
  });
});
