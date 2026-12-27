// Segurança e bem-estar: afastar por uns dias, sossego, mais tempo, notas, a carta e o que se leva.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const T0 = Date.UTC(2026, 5, 10, 12), DAY = 864e5, HOUR = 36e5;
function world(people = ['ana', 'rui', 'eva', 'gil'], births: Record<string, string> = {}) {
  const db = createDb(), sent: { to: string; title: string }[] = []; let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: (to, n) => { sent.push({ to, title: n.title }); }, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: births[h] ?? '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string) => { now += 1000; return (await as(who, 'publish', { text, audience: 'publico', media: [], comments: 'todos', tagged: [] })).id; };
  return { db, as, ctx, befriend, post, sent, now: () => now, pass: (ms: number) => { now += ms; tick(ctx('')); } };
}

describe('afastar alguém', () => {
  it('silencia só por uns dias e volta tudo ao normal sozinho', async () => {
    const w = world(); await w.as('ana', 'setLink', { who: 'rui', kind: 'silencia', on: true, days: 7 }); await w.as('ana', 'setLink', { who: 'eva', kind: 'silencia', on: true });
    expect((await w.as('ana', 'getProfile', { who: 'rui' }))).toMatchObject({ muted: true, mutedUntil: T0 + 7 * DAY }); expect((await w.as('ana', 'getBlocked', { kind: 'silencia' })).map((p) => p.until)).toEqual([T0 + 7 * DAY, undefined]);
    w.pass(6 * DAY); expect((await w.as('ana', 'getProfile', { who: 'rui' })).muted).toBe(true); w.pass(DAY); expect((await w.as('ana', 'getProfile', { who: 'rui' })).muted).toBe(false); expect((await w.as('ana', 'getProfile', { who: 'eva' })).muted).toBe(true);
  });
  it('prolongar para sempre tira o prazo', async () => { const w = world(); await w.as('ana', 'setLink', { who: 'rui', kind: 'restringe', on: true, days: 1 }); await w.as('ana', 'setLink', { who: 'rui', kind: 'restringe', on: true }); w.pass(3 * DAY); expect(await w.as('ana', 'getProfile', { who: 'rui' })).toMatchObject({ restricted: true }); });
});

describe('sossego', () => {
  it('nada toca até à hora marcada, mas tudo fica à espera', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('rui', 'openChat', { who: 'ana' }); await w.as('ana', 'updateSettings', { sossego: T0 + HOUR }); w.sent.length = 0;
    await w.as('rui', 'sendMessage', { chat: id, text: 'Estás aí?' }); await w.as('rui', 'wave', { who: 'ana' } as In<'wave'>); expect(w.sent.filter((s) => s.to === 'ana')).toEqual([]); expect((await w.as('ana', 'getChat', { id })).unread).toBe(1); expect((await w.as('ana', 'getNotices', undefined)).some((n) => n.kind === 'aceno')).toBe(true);
    w.pass(HOUR + 1000); await w.as('rui', 'sendMessage', { chat: id, text: 'E agora?' }); expect(w.sent.filter((s) => s.to === 'ana')).toHaveLength(1);
  });
  it('não passa de uma semana e desliga-se quando se quiser', async () => { const w = world(); expect((await w.as('ana', 'updateSettings', { sossego: T0 + 90 * DAY })).settings.sossego).toBe(T0 + 7 * DAY); expect((await w.as('ana', 'updateSettings', { sossego: 0 })).settings.sossego).toBeUndefined(); });
  it('compara o tempo com os sete dias anteriores', async () => { const w = world(); await w.as('ana', 'usage', { secs: 120 }); w.pass(7 * DAY); await w.as('ana', 'usage', { secs: 60 }); const u = await w.as('ana', 'getUsage', undefined); expect([u.before, u.week.reduce((t, d) => t + d.secs, 0)]).toEqual([120, 60]); });
});

describe('menores', () => {
  it('no servidor sem verificação parental, um adulto não consegue ativar supervisão nem ler dados', async () => {
    const w = world(['ana', 'tia', 'rui'], { ana: '2012-05-05' });
    w.ctx('ana').env.requireGuardianVerification = true;
    await w.as('ana', 'usage', { secs: 120 });
    await w.as('ana', 'askGuard', { parent: 'tia' });
    const family = await w.as('tia', 'getFamily', undefined);
    expect(family.verificationRequired).toBe(true);
    expect(family.children[0]).toMatchObject({ state: 'pedido', usedToday: 0, week: [], friends: [], pending: [] });
    await expect(w.as('tia', 'setGuard', { child: 'ana', on: true })).rejects.toThrow(/validação/);
    await expect(w.post('ana', 'Olá')).rejects.toThrow(/responsabilidade parental/);
    // Mesmo um estado ativo legado não é prova de legitimidade.
    w.db.guards.patch('ana:tia', { state: 'ativa', limit: 1 });
    expect((await w.as('tia', 'getFamily', undefined)).children).toEqual([]);
    expect((await w.as('ana', 'getMe', undefined)).guard).toBe('falta');
    await expect(w.as('tia', 'giveTime', { child: 'ana', mins: 30 })).rejects.toThrow();
    await expect(w.as('tia', 'childFriend', { child: 'ana', who: 'rui', on: true })).rejects.toThrow();
    await expect(w.post('ana', 'Olá')).rejects.toThrow(/responsabilidade parental/);
    await w.as('tia', 'setGuard', { child: 'ana', on: false });
    expect(w.db.guards.has('ana:tia')).toBe(false);
  });

  it('repetir, substituir e retirar pedidos não deixa avisos nem permite autorização antiga', async () => {
    const w=world(['ana','tia','rui'], {ana:'2012-05-05'});
    await w.as('ana','askGuard',{parent:'tia'});
    const original=w.db.guards.get('ana:tia')!.at, pushes=w.sent.length;
    w.pass(1000); await w.as('ana','askGuard',{parent:'tia'});
    expect(w.db.guards.get('ana:tia')!.at).toBe(original);
    expect(w.sent).toHaveLength(pushes);
    await w.as('ana','askGuard',{parent:'rui'});
    expect(w.db.guards.has('ana:tia')).toBe(false);
    expect(w.db.notices.by('key','tia:tutela:ana')).toEqual([]);
    await expect(w.as('tia','setGuard',{child:'ana',on:true})).rejects.toThrow();
    await w.as('tia','cancelGuard',{parent:'rui'});
    expect(w.db.guards.has('ana:rui')).toBe(true);
    await w.as('ana','cancelGuard',{parent:'rui'});
    await w.as('ana','cancelGuard',{parent:'rui'});
    expect(w.db.guards.has('ana:rui')).toBe(false);
    expect(w.db.notices.by('key','rui:tutela:ana')).toEqual([]);
    await expect(w.as('rui','setGuard',{child:'ana',on:true})).rejects.toThrow();
  });
  it('limita novos pedidos de supervisão sem consumir quota por repetição idempotente', async () => {
    const w=world(['ana','tia','rui'], {ana:'2012-05-05'}); w.ctx('ana').env.limits=true;
    for(const parent of ['tia','rui','tia']) await w.as('ana','askGuard',{parent});
    await w.as('ana','askGuard',{parent:'tia'});
    await expect(w.as('ana','askGuard',{parent:'rui'})).rejects.toMatchObject({code:'limite'});
    expect(w.db.guards.has('ana:tia')).toBe(true);
    await w.as('ana','cancelGuard',{parent:'tia'});
    w.pass(HOUR+1); await w.as('ana','askGuard',{parent:'rui'});
    expect(w.db.guards.has('ana:rui')).toBe(true);
  });
  it('um novo pedido não substitui nem revoga supervisão ativa legítima em demonstração', async () => {
    const w=world(['ana','tia','rui'], {ana:'2012-05-05'});
    await w.as('ana','askGuard',{parent:'tia'}); await w.as('tia','setGuard',{child:'ana',on:true});
    await expect(w.as('ana','askGuard',{parent:'tia'})).rejects.toThrow(/ativa/);
    await expect(w.as('ana','askGuard',{parent:'rui'})).rejects.toThrow(/ativa/);
    await expect(w.as('ana','cancelGuard',{parent:'tia'})).rejects.toThrow(/pendente/);
    expect(w.db.guards.get('ana:tia')!.state).toBe('ativa');
  });
  it('um pedido pendente não revela o histórico de utilização nem permite dirigir a conta', async () => {
    const w = world(['ana', 'tia'], { ana: '2012-05-05' });
    await w.as('ana', 'usage', { secs: 120 }); await w.as('ana', 'askGuard', { parent: 'tia' });
    const [g] = (await w.as('tia', 'getFamily', undefined)).children;
    expect(g).toMatchObject({ state: 'pedido', usedToday: 0, week: [], friends: [], pending: [] });
    await expect(w.as('tia', 'giveTime', { child: 'ana', mins: 30 })).rejects.toThrow();
    await w.as('tia', 'setGuard', { child: 'ana', on: true });
    expect((await w.as('tia', 'getFamily', undefined)).children[0]!.usedToday).toBe(120);
  });
  it('chegar aos 18 anos termina imediatamente o acesso à família e os poderes anteriores', async () => {
    const w = world(['ana', 'tia', 'rui'], { ana: '2008-06-11' });
    await w.as('ana', 'askGuard', { parent: 'tia' }); await w.as('tia', 'setGuard', { child: 'ana', on: true, limit: 1 });
    w.pass(DAY); expect((await w.as('ana', 'getMe', undefined)).minor).toBe(false);
    expect((await w.as('tia', 'getFamily', undefined)).children).toEqual([]);
    await expect(w.as('tia', 'setGuard', { child: 'ana', on: true })).rejects.toThrow();
    await expect(w.as('tia', 'giveTime', { child: 'ana', mins: 30 })).rejects.toThrow();
    await expect(w.as('tia', 'childFriend', { child: 'ana', who: 'rui', on: true })).rejects.toThrow();
  });
  it('um responsável inativo deixa de ter acesso, mesmo com uma ligação antiga', async () => {
    const w = world(['ana', 'tia'], { ana: '2012-05-05' });
    await w.as('ana', 'askGuard', { parent: 'tia' }); await w.as('tia', 'setGuard', { child: 'ana', on: true });
    w.db.users.patch('tia', { status: 'desativada' });
    expect((await w.as('ana', 'getFamily', undefined)).parents).toEqual([]);
    expect((await w.as('ana', 'getMe', undefined)).guard).toBe('falta');
  });
  it('pede mais tempo e só continua se quem supervisiona deixar', async () => {
    const w = world(['ana', 'tia'], { ana: '2012-05-05' }); await w.as('ana', 'askGuard', { parent: 'tia' }); await w.as('tia', 'setGuard', { child: 'ana', on: true, limit: 1, from: -1, to: -1 }); await w.as('ana', 'usage', { secs: 60 }); await expect(w.post('ana', 'Olá')).rejects.toThrow(/tempo/);
    await w.as('ana', 'askTime', { mins: 15 }); expect((await w.as('ana', 'getMe', undefined)).asked).toBe(true); expect((await w.as('tia', 'getNotices', undefined))[0]).toMatchObject({ kind: 'tutela', text: 'Ana pede mais 15 minutos.' }); expect((await w.as('tia', 'getFamily', undefined)).children[0]!.ask).toMatchObject({ mins: 15 });
    await w.as('tia', 'giveTime', { child: 'ana', mins: 15 }); await w.post('ana', 'Obrigada'); expect((await w.as('ana', 'getMe', undefined))).not.toHaveProperty('blockedNow'); w.pass(16 * 6e4); await expect(w.post('ana', 'Mais uma')).rejects.toThrow(/tempo/);
    await expect(w.as('ana', 'giveTime', { child: 'ana', mins: 60 })).rejects.toThrow();
  });
});

describe('notas da comunidade', () => {
  it('mostra as que esperam opinião e deixa retirar a própria', async () => {
    const w = world(), post = await w.post('rui', 'A ponte abriu em 1970'); await w.as('ana', 'addNote', { post, text: 'A ponte abriu em 1966, em agosto.', source: 'https://exemplo.pt/ponte' });
    expect(await w.as('ana', 'getOpenNotes', undefined)).toEqual([]); expect(await w.as('rui', 'getOpenNotes', undefined)).toEqual([]); const [n] = await w.as('eva', 'getOpenNotes', undefined); expect(n).toMatchObject({ post: { id: post, who: { id: 'rui' } } });
    await w.as('eva', 'rateNote', { id: n!.id, on: true }); expect(await w.as('eva', 'getOpenNotes', undefined)).toEqual([]); await expect(w.as('eva', 'deleteNote', { id: n!.id })).rejects.toThrow(/não é tua/); await w.as('ana', 'deleteNote', { id: n!.id }); expect(await w.as('eva', 'getNotes', { post })).toEqual([]); expect(w.db.votes.by('target', n!.id)).toEqual([]);
  });
});

it('notas respeitam bloqueios, audiência atual, autoria e votação independente',async()=>{
 const w=world(),post=await w.post('rui','A ponte abriu em 1970');
 await w.as('ana','addNote',{post,text:'A ponte abriu em 1966, em agosto.',source:'https://example.test/ponte'});
 const n=w.db.notes.all()[0]!.id;
 expect((await w.as('rui','getNotes',{post}))[0]?.canVote).toBe(false);
 await expect(w.as('rui','rateNote',{id:n,on:true})).rejects.toThrow(/disponível/);
 await expect(w.as('ana','rateNote',{id:n,on:true})).rejects.toThrow(/disponível/);
 w.db.users.patch('eva',{role:'moderador',staffRoles:[]});await expect(w.as('eva','deleteNote',{id:n})).rejects.toThrow(/não é tua/);w.db.users.patch('eva',{role:'pessoa',staffRoles:undefined});
 await w.as('eva','block',{who:'ana',on:true});
 expect(await w.as('eva','getNotes',{post})).toEqual([]);
 expect(await w.as('eva','getOpenNotes',undefined)).toEqual([]);
 await expect(w.as('eva','rateNote',{id:n,on:true})).rejects.toThrow(/disponível/);
 await w.as('eva','block',{who:'ana',on:false});
 await w.as('eva','rateNote',{id:n,on:true});
 expect(w.db.votes.by('target',n)).toHaveLength(1);
 w.db.posts.patch(post,{audience:'amigos'});
 await w.as('rui','setFriend',{who:'eva',on:true});await w.as('eva','setFriend',{who:'rui',on:true});
 expect(await w.as('eva','getNotes',{post})).toEqual([]);
 await expect(w.as('eva','rateNote',{id:n,on:false})).rejects.toThrow(/disponível/);
 expect(w.db.votes.by('target',n)[0]?.options).toEqual(['util']);
 w.db.posts.patch(post,{audience:'publico',status:'rascunho'});
 await expect(w.as('rui','addNote',{post,text:'Uma nota que nunca pode aparecer.',source:'https://example.test'})).rejects.toThrow(/públicas/);
});
describe('a carta', () => {
  const setup = async (then: 'memoria' | 'apagar') => { const w = world(['ana', 'rui', 'eva', 'mod']); w.db.users.patch('mod', { role: 'moderador' }); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); await w.as('ana', 'setLegacy', { who: 'rui', then, letter: 'Rega as plantas.' }); return w; };
  it('só chega depois de a conta ficar em memória, e a mais ninguém', async () => {
    const w = await setup('memoria'); expect((await w.as('rui', 'getLegacy', undefined)).letters).toEqual([]); expect(JSON.stringify([await w.as('rui', 'getProfile', { who: 'ana' }), await w.as('rui', 'getLegacy', undefined)])).not.toContain('Rega');
    await w.as('rui', 'askMemorial', { who: 'ana', note: 'A Ana morreu em maio.' }); expect(JSON.stringify(await w.as('mod', 'getMemorials', undefined))).not.toContain('Rega'); const [m] = await w.as('mod', 'getMemorials', undefined); await w.as('mod', 'decideMemorial', { id: m!.id, on: true, answer: 'Os nossos sentimentos.' });
    expect((await w.as('rui', 'getLegacy', undefined)).letters).toMatchObject([{ name: 'Ana', text: 'Rega as plantas.' }]); expect((await w.as('eva', 'getLegacy', undefined)).letters).toEqual([]);
  });
  it('chega mesmo quando a pessoa quis a conta apagada', async () => { const w = await setup('apagar'); await w.as('rui', 'askMemorial', { who: 'ana', note: 'A Ana morreu em maio.' }); const [m] = await w.as('mod', 'getMemorials', undefined); await w.as('mod', 'decideMemorial', { id: m!.id, on: true, answer: 'Os nossos sentimentos.' }); expect(w.db.users.has('ana')).toBe(false); expect((await w.as('rui', 'getLegacy', undefined)).letters).toMatchObject([{ name: 'Ana' }]); });
  it('não passa para outra pessoa sem se dizer, e desaparece se foi engano', async () => {
    const w = await setup('memoria'); await w.as('ana', 'setLegacy', { who: 'rui', then: 'apagar' }); expect((await w.as('ana', 'getLegacy', undefined)).mine).toMatchObject({ letter: 'Rega as plantas.' }); await w.as('ana', 'setLegacy', { who: 'eva', then: 'memoria' }); expect((await w.as('ana', 'getLegacy', undefined)).mine).toMatchObject({ letter: '' });
    const v = await setup('memoria'); await v.as('rui', 'askMemorial', { who: 'ana', note: 'A Ana morreu em maio.' }); await v.as('mod', 'decideMemorial', { id: (await v.as('mod', 'getMemorials', undefined))[0]!.id, on: true, answer: 'Os nossos sentimentos.' }); await v.as('ana', 'contestMemorial', { note: 'Estou cá, foi engano.' }); await v.as('mod', 'decideMemorial', { id: (await v.as('mod', 'getMemorials', undefined))[0]!.id, on: true, answer: 'Pedimos desculpa.' }); expect((await v.as('rui', 'getLegacy', undefined)).letters).toEqual([]);
  });
});

it('leva só as partes que se escolhem', async () => { const w = world(); await w.post('ana', 'Minha'); expect(Object.keys(await w.as('ana', 'exportData', { parts: ['publicacoes'] })).sort()).toEqual(['albuns', 'capsulas', 'comentarios', 'feitoEm', 'historias', 'notasDeContexto', 'publicacoes']); expect(Object.keys(await w.as('ana', 'exportData', {}))).toContain('mensagens'); });
