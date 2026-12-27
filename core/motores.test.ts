import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser, handleFree } from './people';
import { WEIGHTS } from './posts';
import { createDb } from './store';

const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(), sent: { to: string[]; t: string }[] = []; let now = T0;
  const env: Env = { online: () => true, emit: (to, e) => { sent.push({ to, t: e.t }); }, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => { now += 1000; return call(ctx(me), name, input) as Promise<Out<K>>; };
  const add = (h: string, birth = '1990-05-05') => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth, id: h }); people.forEach((h) => add(h));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => (await as(who, 'publish', { text, audience: 'publico', media: [], ...more })).id;
  return { db, as, ctx, add, befriend, post, sent, told: (u: string, kind: string) => db.notices.by('user', u).filter((n) => n.kind === kind).length, pass: (ms: number) => { now += ms; } };
}

describe('identidade e relações', () => {
  it('reserva a identidade pública e histórica nas novas contas e mudanças de @, sem bloquear nomes relacionados', async()=>{
    const w=world();
    for(const h of ['lusorae','LUSORAE',' Lusorae.PT ','LARGO']){
      expect(()=>w.add(h)).toThrow(/já está em uso/);
      await expect(w.as('ana','updateProfile',{handle:h})).rejects.toThrow(/já está em uso/);
    }
    expect(w.db.users.get('ana')?.handle).toBe('ana');
    for(const h of ['lusorae_fan','largo_faro','lusorae2']) expect(()=>w.add(h)).not.toThrow();
    await w.as('ana','updateProfile',{name:'Lusorae admiradora',handle:'ANA.LUSORAE'});
    expect(w.db.users.get('ana')).toMatchObject({name:'Lusorae admiradora',handle:'ana.lusorae',verified:false,role:'pessoa'});
  });
  it('mantém uma conta antiga sem a promover e não volta a atribuir a identidade depois de mudança voluntária',async()=>{
    const w=world(); w.db.users.patch('ana',{handle:'lusorae'});
    await w.as('ana','updateProfile',{handle:'LUSORAE',bio:'Perfil antigo'});
    expect(w.db.users.get('ana')).toMatchObject({id:'ana',handle:'lusorae',bio:'Perfil antigo',verified:false,role:'pessoa'});
    await expect(w.as('rui','updateProfile',{handle:'lusorae'})).rejects.toThrow(/já está em uso/);
    await w.as('ana','updateProfile',{handle:'ana_novo'});
    await expect(w.as('ana','updateProfile',{handle:'lusorae'})).rejects.toThrow(/já está em uso/);
    w.pass(31*24*H);
    expect(()=>w.add('lusorae')).toThrow(/já está em uso/);
    expect(w.db.users.get('ana')?.handle).toBe('ana_novo');
  });
  it('um nome que se lê como o de uma conta verificada não se pode usar', () => {
    const w = world(['ana', 'rui.costa']); expect(() => handleFree(w.ctx('ana'), 'ruicosta')).not.toThrow(); w.db.users.patch('rui.costa', { verified: true });
    for (const h of ['ruicosta', 'ru1.c0sta', 'rui_costa']) expect(() => handleFree(w.ctx('ana'), h)).toThrow(/confunde-se/); expect(() => handleFree(w.ctx('rui.costa'), 'ruicosta', 'rui.costa')).not.toThrow(); expect(() => handleFree(w.ctx('ana'), 'suporte')).toThrow();
  });
  it('repetir um pedido, um seguir ou um gosto não volta a avisar', async () => {
    const w = world(), id = await w.post('rui', 'olá'); for (let k = 0; k < 3; k++) { await w.as('ana', 'setFriend', { who: 'rui', on: true }); await w.as('ana', 'follow', { who: 'rui', on: true }); await w.as('ana', 'react', { id, kind: 'gosto' }); await w.as('rui', 'readNotices', {}); await w.as('ana', 'react', { id }); await w.as('ana', 'follow', { who: 'rui', on: false }); }
    expect([w.told('rui', 'amizade'), w.told('rui', 'seguidor'), w.told('rui', 'gosto')]).toEqual([1, 1, 1]); expect(w.db.signals.get('ana')!.authors.rui).toBe(0);
  });
  it('sugere por interesses públicos e não usa quem esconde os amigos', async () => {
    const w = world(['ana', 'rui', 'eva', 'gil']); await w.befriend('ana', 'rui'); await w.befriend('rui', 'eva'); await w.as('ana', 'tune', { topic: 'livros', choice: 1 }); await w.post('gil', 'Que livro andam a ler?');
    const of = async (u: string) => (await w.as('ana', 'suggestPeople', undefined)).find((p) => p.id === u)!; expect((await of('gil')).all).toContain('interesses'); expect(await of('eva')).toMatchObject({ mutual: 1 });
    await w.as('rui', 'updateSettings', { verAmigos: 'ninguem' }); const eva = await of('eva'); expect(eva.mutual).toBe(0); expect(eva.all).not.toContain('amigos');
  });
});
describe('Início', () => {
  it('os pesos somam cem', () => expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100));
  it('quem se comenta a si próprio não fica popular', async () => {
    const w = world(), a = await w.post('eva', 'uma coisa'), b = await w.post('gil', 'outra coisa'); for (let k = 0; k < 9; k++) await w.as('eva', 'comment', { post: a, text: `eu ${k}` }); expect((await w.as('ana', 'getWhy', { id: a })).reasons.map((r) => r.text)).not.toContain('Está a gerar conversa');
    for (const u of ['rui', 'eva']) { await w.as(u, 'comment', { post: b, text: 'boa' }); await w.as(u, 'react', { id: b, kind: 'gosto' }); } expect((await w.as('ana', 'getWhy', { id: b })).reasons.map((r) => r.text)).toContain('Está a gerar conversa');
  });
  it('o bloqueio e a audiência mandam, por muito alta que fosse a pontuação', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('ana', 'setLink', { who: 'rui', kind: 'favorito', on: true }); await w.post('rui', 'só próximos', { audience: 'proximos' }); await w.post('rui', 'olá'); const feed = async () => (await w.as('ana', 'getFeed', { scope: 'paraTi' })).items.map((p) => p.text);
    expect(await feed()).toEqual(['olá']); await w.as('rui', 'block', { who: 'ana', on: true }); expect(await feed()).toEqual([]); expect((await w.as('ana', 'search', { q: 'rui' })).people).toEqual([]);
  });
  it('os vídeos não saltam nenhum enquanto se veem', async () => {
    const w = world(); for (let k = 0; k < 15; k++) await w.post(['rui', 'eva', 'gil'][k % 3]!, '', { words: { lines: [`frase ${k}`], tone: 1, style: 'corte' } });
    const all: string[] = []; let after: string | undefined; do { const r = await w.as('ana', 'getShorts', { ...(after && { after }) }); all.push(...r.items.map((p) => p.id)); await w.as('ana', 'seen', { list: r.items.map((p) => ({ id: p.id, ms: 9000 })) }); after = r.next; } while (after); expect(new Set(all).size).toBe(15); expect(all).toHaveLength(15);
  });
});
describe('publicar e conversar', () => {
  it('dois toques não publicam nem comentam duas vezes; mais tarde, sim', async () => {
    const w = world(), a = await w.post('ana', 'Bom dia'), b = await w.post('ana', 'Bom dia'); expect(b).toBe(a); expect(await w.post('ana', 'Bom dia', { audience: 'amigos' })).not.toBe(a); w.pass(H); expect(await w.post('ana', 'Bom dia')).not.toBe(a);
    const c = await w.as('rui', 'comment', { post: a, text: 'Olá' }), d = await w.as('rui', 'comment', { post: a, text: 'Olá' }); expect(d.id).toBe(c.id); expect(w.db.comments.count('post', a)).toBe(1);
  });
  it('a mesma mensagem a muitos desconhecidos é travada, a amigos não', async () => {
    const names = ['b1', 'b2', 'b3', 'b4', 'b5'].map((k) => `${k}x`), w = world(['ana', ...names]), to = async (u: string, text: string) => w.as('ana', 'sendMessage', { chat: (await w.as('ana', 'openChat', { who: u })).id, text }); for (const u of names.slice(0, 4)) await to(u, 'Clica nesta ligação já hoje');
    await expect(to(names[4]!, 'Clica nesta ligação já HOJE')).rejects.toThrow(/várias pessoas/); await to(names[4]!, 'Olá, és a prima da Rita?'); await w.befriend('ana', names[4]!); await to(names[4]!, 'Clica nesta ligação já hoje');
  });
  it('quem não mostra a presença também não mostra que escreve', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }), n = () => w.sent.filter((e) => e.t === 'escreve').length; await w.as('ana', 'typing', { id }); expect(n()).toBe(1); await w.as('ana', 'updateSettings', { online: false }); await w.as('ana', 'typing', { id }); expect(n()).toBe(1);
  });
});
describe('proteção e pesquisa', () => {
  it('até aos 16 anos não se sugere conteúdo sensível, nem se é encontrado pela terra', async () => {
    const w = world(); w.add('lia', '2012-03-03'); w.db.users.patch('lia', { city: 'Évora' }); await w.post('eva', 'Imagem forte', { sensitive: true }); expect((await w.as('lia', 'search', { q: 'imagem' })).posts).toEqual([]); expect((await w.as('ana', 'search', { q: 'imagem' })).posts).toHaveLength(1);
    expect((await w.as('ana', 'search', { q: 'évora' })).people).toEqual([]); expect((await w.as('ana', 'search', { q: 'lia' })).people).toHaveLength(1);
  });
  it('percebe enganos e intenção, mas só no que se pode ver', async () => {
    const w = world(); await w.post('rui', 'Conhecem um bom restaurante em Aveiro?'); await w.post('rui', 'Restaurante secreto', { audience: 'amigos' }); const find = async (q: string) => (await w.as('ana', 'search', { q })).posts.map((p) => p.text);
    for (const q of ['restaurnte', 'jantar aveiro']) expect(await find(q)).toEqual(['Conhecem um bom restaurante em Aveiro?']); expect(await find('bicicleta')).toEqual([]);
  });
  it('a qualidade do Início só se vê na equipa e não tira conclusões de poucos dados', async () => {
    const w = world(); w.db.users.patch('ana', { role: 'admin' }); await expect(w.as('rui', 'getFeedHealth', undefined)).rejects.toThrow(); const id = await w.post('eva', 'olá'); await w.as('rui', 'seen', { list: [{ id, ms: 900 }] }); await w.as('rui', 'react', { id, kind: 'gosto' }); expect(await w.as('ana', 'getFeedHealth', undefined)).toMatchObject({ enough: false, seen: null, people: null, acted: null, fresh: null, hidden: null, top: null });
  });
  it('suprime 54 vistas de nove pessoas e não conta demonstrações nem ocultações sem vista',async()=>{
    const users=Array.from({length:10},(_,i)=>'p'+i+'abc'),w=world(['ana','eva',...users]);w.db.users.patch('ana',{role:'admin'});
    const posts=await Promise.all(Array.from({length:7},(_,i)=>w.post('eva','Publicação '+i)));
    for(const u of users.slice(0,9)) for(const p of posts.slice(0,6)) w.db.views.put({id:p+':'+u,post:p,user:u,at:w.ctx('').now,ms:1000});
    const get=()=>w.as('ana','getFeedHealth',undefined);expect(await get()).toMatchObject({enough:false,seen:null,people:null,top:null});
    w.db.views.put({id:posts[0]+':'+users[9],post:posts[0]!,user:users[9]!,at:w.ctx('').now,ms:1000});
    w.db.hides.put({id:users[0]+':'+posts[6],user:users[0]!,target:posts[6]!,at:w.ctx('').now});
    expect(await get()).toMatchObject({enough:true,seen:55,people:10,hidden:0,top:null});
    w.db.users.patch(users[9]!,{demo:true});expect(await get()).toMatchObject({enough:false,seen:null,people:null});
  });
});

describe('avisos com cara e feed que se retoma', () => {
  it('o aviso traz a reação de quem reagiu por último, e muda com ela', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const id = await w.post('ana', 'Bolo-rei para todos');
    await w.as('rui', 'react', { id, kind: 'riso' }); expect((await w.as('ana', 'getNotices', undefined)).find((n) => n.kind === 'gosto')).toMatchObject({ face: 'riso', text: 'Bolo-rei para todos' });
    await w.as('rui', 'react', { id, kind: 'uau' }); expect((await w.as('ana', 'getNotices', undefined)).find((n) => n.kind === 'gosto')?.face).toBe('uau');
    await w.as('rui', 'react', { id }); expect((await w.as('ana', 'getNotices', undefined)).find((n) => n.kind === 'gosto')?.face).toBeUndefined();
  });
  it('reabrir o «Para ti» com a hora de antes dá a mesma ordem, mesmo depois de ler', async () => {
    const w = world(); await w.befriend('ana', 'rui'); for (let i = 0; i < 14; i++) await w.post('rui', `Publicação ${i}`);
    const one = await w.as('ana', 'getFeed', { scope: 'paraTi' }), since = one.next!.split('~')[0]!, ids = one.items.map((p) => p.id);
    w.db.views.put({ id: `${ids[0]}:ana`, post: ids[0]!, user: 'ana', at: Number(since) + 5, ms: 2000 } as never);
    expect((await w.as('ana', 'getFeed', { scope: 'paraTi', after: `${since}~` })).items.map((p) => p.id)).toEqual(ids);
  });
});
