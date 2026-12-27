import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
import { tick } from './tick';

const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5, D = 24 * H;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(), pushed: string[] = []; let now = T0;
  const env: Env = { online: () => true, emit: () => {}, push: (to) => { pushed.push(to); }, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  const add = (h: string) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }); people.forEach(add);
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id;
  const media = (who: string, id: string) => { db.media.put({ id, owner: who, kind: 'foto', mime: 'image/webp', name: '', size: 10, at: now }); return { id, kind: 'foto' as const, w: 10, h: 10 }; };
  const group = async (who: string, more: Partial<In<'createGroup'>> = {}) => (await as(who, 'createGroup', { name: 'Horta de Faro', about: 'Quem cultiva em Faro', topic: 'natureza', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 1, ...more } as In<'createGroup'>)).id;
  return { db, as, ctx, add, befriend, post, media, group, pushed, tick: () => tick(ctx('')), told: (u: string, kind: string) => db.notices.by('user', u).filter((n) => n.kind === kind).length, pass: (ms: number) => { now += ms; } };
}

describe('primeiras ligações', () => {
  it('dá um passo de cada vez, deixa saltar e cala-se quando a pessoa dispensa', async () => {
    const w = world(); expect((await w.as('ana', 'getStart', {}))!.next).toBe('interesses');
    expect((await w.as('ana', 'getStart', { skip: ['interesses'] }))!.next).toBe('terra');
    await w.as('ana', 'setInterests', { topics: ['natureza', 'musica', 'livros'] }); await w.as('ana', 'updateProfile', { city: 'Faro' }); expect((await w.as('ana', 'getStart', {}))!.next).toBe('pessoas');
    await w.as('ana', 'settle', undefined as never); expect(await w.as('ana', 'getStart', {})).toBeNull();
  });
  it('mostra conversas por responder de quem tem algo em comum, e nunca as minhas', async () => {
    const w = world(); await w.as('ana', 'setInterests', { topics: ['livros'] }); const q = await w.post('rui', 'Que livro me aconselham para o inverno?'); await w.post('ana', 'E a mim, que livro?');
    const s = (await w.as('ana', 'getStart', { skip: ['interesses', 'terra', 'pessoas', 'comunidade'] }))!; expect(s.next).toBe('conversa'); expect(s.talks.map((k) => k.id)).toEqual([q]); expect(s.talks[0]!.why).toBe('interesses');
    await w.as('ana', 'comment', { post: q, text: 'A Ilustre Casa.' }); expect((await w.as('ana', 'getStart', {}))!.done.conversa).toBe(true);
  });
  it('sugere primeiro a comunidade da terra e dos interesses, e diz porquê', async () => {
    const w = world(); await w.group('rui', { name: 'Xadrez do Norte', about: 'Partidas', topic: 'xadrez' }); const faro = await w.group('rui'); await w.as('ana', 'updateProfile', { city: 'Faro' });
    const [first] = await w.as('ana', 'getGroups', undefined as never); expect(first!.id).toBe(faro); expect(first!.why).toBe('cidade');
  });
  it('a primeira publicação sem resposta sobe com uma razão, até alguém responder', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const p = await w.post('rui', 'Olá a todos'); const why = async () => JSON.stringify(await w.as('ana', 'getWhy', { id: p })); expect(await why()).toContain('ainda ninguém respondeu');
    await w.as('eva', 'comment', { post: p, text: 'Bem-vindo!' }); expect(await why()).not.toContain('ainda ninguém respondeu');
  });
});

describe('voltar', () => {
  it('uma resposta fica por continuar até eu responder, reagir ou a dispensar', async () => {
    const w = world(); const p = await w.post('ana', 'Fiz pão'); await w.as('rui', 'comment', { post: p, text: 'Com que farinha?' }); const open = async () => (await w.as('ana', 'getReturn', undefined as never)).open;
    const [k] = await open(); expect(k!.ask).toBe(true); expect(k!.person.id).toBe('rui'); await w.as('ana', 'leaveTalk', { id: k!.id }); expect(await open()).toEqual([]);
    await w.as('eva', 'comment', { post: p, text: 'Que bom' }); expect(await open()).toHaveLength(1); await w.as('ana', 'block' as never, { who: 'eva', on: true } as never); expect(await open()).toEqual([]);
  });
  it('o resumo da ausência traz a minha gente e nada do que já era visível antes', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.post('rui', 'Antes'); w.db.users.patch('ana', { seen: w.ctx('').now }); w.pass(20 * H); const p = await w.post('rui', 'Depois'); await w.post('gil', 'Não sou amigo');
    const r = await w.as('ana', 'getReturn', undefined as never); expect(r.missed.map((m) => m.id)).toEqual([p]); expect(r.from).toBeTruthy();
  });
  it('a amizade faz anos ao fim de um ano', async () => {
    const w = world(); await w.befriend('ana', 'rui'); expect(await w.as('ana', 'getBonds', { days: 30 })).toEqual([]); w.pass(364 * D); const [b] = await w.as('ana', 'getBonds', { days: 30 }); expect(b).toMatchObject({ days: 1, years: 1 });
  });
  it('não há sequências nem níveis em lado nenhum', async () => {
    const w = world(), g = await w.group('ana'); expect(JSON.stringify([await w.as('ana', 'getMe', undefined as never), await w.as('ana', 'getUsage', undefined as never), await w.as('ana', 'getDaily', undefined as never), await w.as('ana', 'getGroup', { id: g }), await w.as('ana', 'getMembers', { id: g } as never)])).not.toMatch(/"(streak|points|level|row)"/);
  });
  it('os avisos leves deixam de interromper ao quinto do dia, mas ficam na lista', async () => {
    const people = ['ana', ...Array.from({ length: 9 }, (_, i) => `p${i}aa`)], w = world(people), posts = await Promise.all(people.slice(1).map((_, i) => w.post('ana', `Texto ${i}`)));
    for (const [i, p] of people.slice(1).entries()) await w.as(p, 'react', { id: posts[i]!, kind: 'gosto' } as never); expect(w.told('ana', 'gosto')).toBe(9); expect(w.pushed.filter((u) => u === 'ana')).toHaveLength(5);
    await w.as('p0aa', 'comment', { post: posts[0]!, text: 'E então?' }); expect(w.pushed.filter((u) => u === 'ana')).toHaveLength(6);
  });
});

describe('a várias mãos', () => {
  it('uma cápsula fechada não mostra nada, nem a quem a fez, e avisa uma vez quando abre', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'saveCapsule', { title: 'Nós', open: T0 + 30 * D, with: ['rui', 'eva'], text: 'segredo', media: [] }); await w.as('rui', 'addToCapsule', { id, text: 'outro', media: [] });
    for (const u of ['ana', 'rui']) { const s = JSON.stringify(await w.as(u, 'getCapsules', undefined as never)); expect(s).toContain('Nós'); expect(s).not.toMatch(/segredo|outro/); } expect(await w.as('eva', 'getCapsules', undefined as never)).toEqual([]);
    await expect(w.as('eva', 'addToCapsule', { id, text: 'x', media: [] })).rejects.toThrow(); await expect(w.as('ana', 'saveCapsule', { title: 'Já', open: T0, with: [], text: 'x', media: [] })).rejects.toThrow();
    w.pass(31 * D); w.tick(); w.tick(); expect(w.told('rui', 'capsula')).toBe(1); expect((await w.as('rui', 'getCapsules', undefined as never))[0]!.parts).toHaveLength(2); await expect(w.as('rui', 'addToCapsule', { id, text: 'tarde', media: [] })).rejects.toThrow();
  });
  it('o ficheiro de exportação respeita abertura e bloqueios das cápsulas, preservando o contributo próprio', async () => {
    const w=world(); await w.befriend('ana','rui'); await w.befriend('ana','eva');
    const {id}=await w.as('ana','saveCapsule',{title:'Três vozes',open:T0+2*D,with:['rui','eva'],text:'contributo próprio',media:[]});
    await w.as('rui','addToCapsule',{id,text:'texto que ficará bloqueado',media:[]});
    await w.as('eva','addToCapsule',{id,text:'texto autorizado',media:[]});
    const exported=async()=>JSON.stringify((await w.as('ana','exportData',{parts:['publicacoes']})).capsulas);
    expect(await exported()).toContain('contributo próprio'); expect(await exported()).not.toContain('texto autorizado');
    w.pass(3*D); w.tick(); expect(await exported()).toContain('texto que ficará bloqueado');
    await w.as('rui','block',{who:'ana',on:true});
    const view=JSON.stringify(await w.as('ana','getCapsules',undefined as never));
    expect(view).not.toContain('texto que ficará bloqueado'); expect(await exported()).not.toContain('texto que ficará bloqueado');
    expect(await exported()).toContain('contributo próprio'); expect(await exported()).toContain('texto autorizado');
    await w.as('ana','block',{who:'eva',on:true}); expect(await exported()).not.toContain('texto autorizado');
  });
  it('no álbum só entram amigos, cada um só apaga o que é seu e quem sai leva as suas', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'saveAlbum', { name: 'Praia', with: ['rui', 'eva'] }); await expect(w.as('eva', 'getAlbum', { id })).rejects.toThrow();
    await w.as('ana', 'addToAlbum', { id, media: [w.media('ana', 'f1')] }); await w.as('rui', 'addToAlbum', { id, media: [w.media('rui', 'f2')] }); await expect(w.as('rui', 'dropFromAlbum', { id, media: 'f1' })).rejects.toThrow(); await expect(w.as('ana', 'addToAlbum', { id, media: [w.media('rui', 'f3')] })).rejects.toThrow();
    await w.as('rui', 'leaveAlbum', { id }); expect((await w.as('ana', 'getAlbum', { id })).photos.map((p) => p.media.id)).toEqual(['f1']); expect(w.db.media.has('f2')).toBe(false);
  });
  it('apagar a conta passa o álbum a outra pessoa e leva o que era seu', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'saveAlbum', { name: 'Praia', with: ['rui'] }); await w.as('ana', 'addToAlbum', { id, media: [w.media('ana', 'f1')] }); await w.as('rui', 'addToAlbum', { id, media: [w.media('rui', 'f2')] }); await w.as('ana', 'saveCapsule', { title: 'Só eu', open: T0 + 30 * D, with: ['rui'], text: 'a', media: [] });
    eraseUser(w.ctx('ana'), 'ana'); const a = w.db.albums.get(id)!; expect(a.user).toBe('rui'); expect(a.photos.map((p) => p.by)).toEqual(['rui']); expect(w.db.capsules.size).toBe(0);
  });
  it('um desafio aceita publicações da sua comunidade até acabar, sem pontos', async () => {
    const w = world(), g = await w.group('rui'); await w.as('ana', 'joinGroup', { id: g }); await expect(w.as('eva', 'saveChallenge', { group: g, title: 'Couves', about: '', kind: 'fotografia', days: 7 })).rejects.toThrow();
    const { id } = await w.as('ana', 'saveChallenge', { group: g, title: 'Couves', about: '', kind: 'fotografia', days: 7 }), p = await w.post('rui', 'A minha', { group: g, challenge: id } as never); await w.post('rui', 'Outra coisa', { group: g }); await expect(w.post('ana', 'Fora do grupo', { challenge: id } as never)).rejects.toThrow();
    const [c] = await w.as('ana', 'getChallenges', { group: g }); expect(c!.n).toBe(1); const list = await w.as('ana', 'getPosts', { group: g, challenge: id }); expect(list.items.map((k) => k.id)).toEqual([p]); expect(list.items[0]!.challenge?.title).toBe('Couves');
    w.pass(8 * D); await expect(w.post('rui', 'Tarde', { group: g, challenge: id } as never)).rejects.toThrow(/acabou/);
  });
  it('um círculo é secreto, fica secreto e só quem o criou convida', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('rui', 'eva'); const { id } = await w.as('ana', 'createCircle', { name: 'Os do café', people: ['rui', 'gil'] }); expect(w.db.members.get(`${id}:gil`)).toBeUndefined(); await w.as('rui', 'joinGroup', { id });
    await expect(w.as('rui', 'inviteToGroup', { id, who: ['eva'] })).rejects.toThrow(/círculo/); expect((await w.as('eva', 'getGroups', undefined as never)).some((g) => g.id === id)).toBe(false); const g = await w.as('ana', 'getGroup', { id }); expect(g).toMatchObject({ circle: true, privacy: 'secreto' });
  });
});

describe('medir sem vigiar', () => {
  it('só a equipa vê, só somas, e nada com menos de dez pessoas', async () => {
    const people = Array.from({ length: 12 }, (_, i) => `u${i}aa`), w = world(people); await expect(w.as('u0aa', 'getRetention', undefined as never)).rejects.toThrow(); 
    const at = w.db.users.get('u0aa')!.at; for (const u of people.slice(0, 6)) { const day = new Date(at + D).toISOString().slice(0, 10); w.db.usage.put({ id: `${u}:${day}`, user: u, day, secs: 60 }); } w.pass(10 * D); w.db.users.patch('u0aa', { role: 'admin' });
    const r = await w.as('u0aa', 'getRetention', undefined as never); expect(r.back[0]).toMatchObject({ days: 1, of: 12, pc: 50 }); expect(r.back[2]).toMatchObject({ of: null, pc: null }); expect(r.chats).toEqual({n:null,of:null}); expect(r.groups).toEqual({n:null,of:null});expect(r.bonds).toEqual({n:null,of:null});expect(JSON.stringify(r)).not.toMatch(/u\d+aa/);
  });
});
