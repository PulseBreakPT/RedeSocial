// Pessoas, perfil, comunidades, pesquisa e avisos: o que se junta ao que já havia.
import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { apart } from './discover';
import { call, type In, type OpName, type Out } from './index';
import { createUser } from './people';
import { createDb } from './store';

const T0 = Date.UTC(2026, 5, 10, 12), DAY = 864e5;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(); let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const post = async (who: string, text: string, more: Partial<In<'publish'>> = {}) => { now += 1000; return (await as(who, 'publish', { text, audience: 'publico', media: [], comments: 'todos', tagged: [], ...more })).id; };
  return { db, as, befriend, post, pass: (ms: number) => { now += ms; } };
}
const GROUP = { name: 'Caminhadas', about: '', topic: '', privacy: 'publico' as const, rules: [], askJoin: false, askPost: false, tone: 0 };

describe('amigos', () => {
  it('o pedido de amizade leva uma frase, que só quem o recebe lê', async () => {
    const w = world(); await w.as('ana', 'setFriend', { who: 'rui', on: true, note: 'Conhecemo-nos no café.' });
    expect((await w.as('rui', 'getPeople', undefined))[0]).toMatchObject({ id: 'ana', friendship: 'recebido', ask: 'Conhecemo-nos no café.' }); expect((await w.as('ana', 'getPeople', undefined))[0]).not.toHaveProperty('ask');
    expect((await w.as('rui', 'getNotices', undefined))[0]).toMatchObject({ kind: 'amizade', text: 'Conhecemo-nos no café.' });
  });
  it('diz desde quando são amigos e há quanto tempo não falam', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }); w.pass(DAY); await w.as('ana', 'sendMessage', { chat: id, text: 'Olá' });
    const all = await w.as('ana', 'getPeople', undefined); expect(all.find((p) => p.id === 'rui')).toMatchObject({ since: T0, talked: T0 + DAY }); expect(all.find((p) => p.id === 'eva')).toMatchObject({ talked: 0 });
  });
  it('apresentar dois amigos avisa os dois, e só serve para quem ainda não se conhece', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); await w.as('ana', 'introduce', { a: 'rui', b: 'eva', text: 'Os dois gostam de remo.' });
    expect((await w.as('rui', 'getNotices', undefined)).find((n) => n.kind === 'apresentou')).toMatchObject({ who: [{ id: 'ana' }], name: 'Eva', href: '/perfil/eva', text: 'Os dois gostam de remo.' }); expect((await w.as('eva', 'getNotices', undefined)).some((n) => n.kind === 'apresentou' && n.name === 'Rui')).toBe(true);
    await expect(w.as('ana', 'introduce', { a: 'rui', b: 'gil' })).rejects.toThrow(/dois amigos teus/); await w.befriend('rui', 'eva'); await expect(w.as('ana', 'introduce', { a: 'rui', b: 'eva' })).rejects.toThrow(/Já são amigos/);
  });
  it('as sugestões trazem os amigos em comum, a comunidade e todos os motivos', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('rui', 'eva'); const { id } = await w.as('eva', 'createGroup', GROUP); await w.as('ana', 'joinGroup', { id });
    expect((await w.as('ana', 'suggestPeople', undefined)).find((p) => p.id === 'eva')).toMatchObject({ why: 'amigos', all: ['amigos', 'grupos'], by: [{ id: 'rui' }], club: 'Caminhadas' });
  });
});

describe('perfil', () => {
  it('vejo o meu perfil como os outros, sem ficar a saber o que me fizeram', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.as('ana', 'updateProfile', { hooks: [{ q: 'Ao domingo', a: 'vou ao mercado' }] }); const open = await w.post('ana', 'para todos', { audience: 'publico' }), pals = await w.post('ana', 'para amigos', { audience: 'amigos' }); await w.as('rui', 'setLink', { who: 'ana', kind: 'silencia', on: true });
    const ids = async (by?: string) => (await w.as('ana', 'getPosts', { author: 'ana', ...(by && { by }) })).items.map((p) => p.id);
    expect(await ids()).toEqual([pals, open]); expect(await ids('publico')).toEqual([open]); expect(await ids('rui')).toEqual([pals, open]); expect(await w.as('ana', 'getProfile', { who: 'ana', by: 'rui' })).toMatchObject({ muted: false, hooks: [{ q: 'Ao domingo' }] });
    await w.as('ana', 'updateSettings', { privado: true }); expect(await w.as('ana', 'getProfile', { who: 'ana', by: 'publico' })).toMatchObject({ hidden: true, hooks: [] });
    await expect(w.as('ana', 'getProfile', { who: 'rui', by: 'publico' })).rejects.toThrow(/teu perfil/); await expect(w.as('ana', 'getProfile', { who: 'ana', by: 'gil' })).rejects.toThrow(/amigo/);
  });
  it('arrumar de uma vez fecha as antigas, nunca as abre, e não mexe no que é dos outros', async () => {
    const w = world(), old = await w.post('ana', 'antiga', { audience: 'publico' }), shut = await w.post('ana', 'fechada', { audience: 'proximos' }), other = await w.post('rui', 'do rui', { audience: 'publico' }); w.pass(400 * DAY); const fresh = await w.post('ana', 'nova', { audience: 'publico' }), see = (id: string) => w.db.posts.get(id)?.audience;
    expect(await w.as('ana', 'tidyPosts', { days: 365, do: 'amigos' })).toEqual({ n: 1 }); expect([see(old), see(shut), see(fresh), see(other)]).toEqual(['amigos', 'proximos', 'publico', 'publico']);
    expect(await w.as('ana', 'tidyPosts', { ids: [fresh, other], do: 'arquivar' })).toEqual({ n: 1 }); expect(w.db.posts.get(fresh)!.status).toBe('arquivado'); await expect(w.as('ana', 'tidyPosts', { days: 1, do: 'apagar' })).rejects.toThrow(/uma a uma/);
  });
  it('a atividade procura-se e vê-se do princípio', async () => {
    const w = world(), a = await w.post('rui', 'Sopa de peixe', { audience: 'publico' }), b = await w.post('eva', 'Remo no rio', { audience: 'publico' }); await w.as('ana', 'react', { id: a, kind: 'gosto' }); w.pass(1000); await w.as('ana', 'react', { id: b, kind: 'gosto' });
    const ids = async (more: object) => (await w.as('ana', 'getActivity', { kind: 'gostos', ...more })).items.map((k) => k.post?.id); expect(await ids({})).toEqual([b, a]); expect(await ids({ old: true })).toEqual([a, b]); expect(await ids({ q: 'PEIXE' })).toEqual([a]); expect(await ids({ q: 'eva' })).toEqual([b]);
  });
});

describe('comunidades', () => {
  it('conta o que há de novo desde a última visita e dá as boas-vindas só a quem entra', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', { ...GROUP, welcome: 'Olá! Diz-nos de onde és.' }); expect((await w.as('rui', 'getGroup', { id })).welcome).toBeUndefined(); await w.as('rui', 'joinGroup', { id }); w.pass(1000);
    expect(await w.as('rui', 'getGroup', { id })).toMatchObject({ welcome: 'Olá! Diz-nos de onde és.', fresh: 0 }); await w.post('ana', 'No sábado há serra', { group: id }); expect((await w.as('rui', 'getGroup', { id })).latest).toMatchObject({ who: { id: 'ana' }, text: 'No sábado há serra' }); expect((await w.as('eva', 'getGroup', { id })).latest).toBeUndefined(); expect((await w.as('rui', 'getGroup', { id })).fresh).toBe(1); w.pass(1000); await w.as('rui', 'seeGroup', { id }); expect((await w.as('rui', 'getGroup', { id })).fresh).toBe(0);
    await w.post('ana', 'Levem água', { group: id }); expect((await w.as('rui', 'getPosts', { group: id, q: 'serra' })).items).toHaveLength(1);
  });
  it('cada um escolhe só as etiquetas abertas', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', GROUP); await w.as('rui', 'joinGroup', { id }); await w.as('ana', 'updateGroup', { id, roles: [{ name: 'Porto', tone: 1, open: true }, { name: 'Organização', tone: 2 }] }); const [free, given] = (await w.as('ana', 'getGroup', { id })).roles;
    await w.as('rui', 'pickBadge', { id, badge: free!.id }); expect((await w.as('rui', 'getGroup', { id })).badge).toBe(free!.id); await expect(w.as('rui', 'pickBadge', { id, badge: given!.id })).rejects.toThrow(/quem administra/); await w.as('rui', 'pickBadge', { id }); expect((await w.as('rui', 'getGroup', { id })).badge).toBeUndefined();
    await w.as('ana', 'setMember', { id, who: 'rui', do: 'cargo', badge: given!.id }); await expect(w.as('rui', 'pickBadge', { id })).rejects.toThrow(/quem administra/);
  });
  it('os canais ficam pela ordem escolhida e marcam-se todos como lidos', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', GROUP); await w.as('rui', 'joinGroup', { id }); const b = await w.as('ana', 'saveChannel', { group: id, name: 'fotos', kind: 'canal' }), names = async (who: string) => (await w.as(who, 'getChannels', { group: id })), first = (await names('ana')).find((c) => c.name === 'geral')!;
    await w.as('ana', 'orderChannels', { group: id, ids: [b.id, first.id] }); expect((await names('rui')).map((c) => c.name)).toEqual(['fotos', 'geral']); await expect(w.as('rui', 'orderChannels', { group: id, ids: [first.id] })).rejects.toThrow(/administra/);
    w.pass(1000); await w.as('ana', 'sendMessage', { chat: b.id, text: 'Uma' }); expect((await names('rui'))[0]!.unread).toBe(1); await w.as('rui', 'readChannels', { group: id }); expect((await names('rui'))[0]!.unread).toBe(0);
  });
});

describe('descobrir', () => {
  it.each(['publico','privado'] as const)('a sugestão de pesquisa respeita o mesmo afastamento de comunidade %s', async privacy=>{
    const w=world(), name='Comunidadeficticia', typo='Comunidadefictica';
    const {id}=await w.as('ana','createGroup',{...GROUP,name,privacy});
    await w.as('rui','joinGroup',{id});if(privacy==='privado')await w.as('ana','setMember',{id,who:'rui',do:'aceitar'});
    expect((await w.as('rui','search',{q:name})).groups.map(g=>g.id)).toContain(id);
    expect((await w.as('rui','search',{q:typo})).maybe).toBe(name);
    await w.as('ana','setMember',{id,who:'rui',do:'banir'});
    expect((await w.as('rui','search',{q:name})).groups.map(g=>g.id)).not.toContain(id);
    expect((await w.as('rui','search',{q:typo})).maybe).toBeUndefined();
    expect((await w.as('eva','search',{q:typo})).maybe).toBe(name);
    await w.as('ana','setMember',{id,who:'rui',do:'perdoar'});
    expect((await w.as('rui','search',{q:typo})).maybe).toBe(name);
  });
  it('mantém a política de não sugerir nomes de comunidades secretas, mesmo a um membro autorizado',async()=>{
    const w=world(), name='Grupoexclusivoficticio', typo='Grupoexclusivofictica';
    const {id}=await w.as('ana','createGroup',{...GROUP,name,privacy:'secreto'});
    expect((await w.as('ana','search',{q:name})).groups.map(g=>g.id)).toContain(id);
    expect((await w.as('ana','search',{q:typo})).maybe).toBeUndefined();
    expect((await w.as('rui','search',{q:name})).groups.map(g=>g.id)).not.toContain(id);
    expect((await w.as('rui','search',{q:typo})).maybe).toBeUndefined();
  });
  it('a pesquisa aproximada não sugere localidade de idade indeterminada a desconhecidos',async()=>{
    const w=world(), u=w.db.users.get('eva')!, town='Localficticioprivado';
    w.db.users.patch('eva',{birth:'',city:town,settings:{...u.settings,campos:{cidade:'todos'}}});
    expect((await w.as('ana','search',{q:town})).people.map(p=>p.id)).not.toContain('eva');
    expect((await w.as('ana','search',{q:'Localficticioprivada'})).maybe).toBeUndefined();
  });
  it('uma localidade ou trabalho ocultos não servem de chave de pesquisa, recomendação ou filtro local', async () => {
    const w=world(), town='Privaterra'; await w.as('ana','updateProfile',{city:town,work:'Oficina'});
    await w.as('rui','updateProfile',{city:town,work:'Oficina'});
    const post=await w.post('rui','Texto sem localidade');
    await w.as('rui','updateSettings',{campos:{cidade:'ninguem',trabalho:'ninguem'}});
    expect((await w.as('ana','getFeed',{scope:'perto:Privaterra'})).items.map(p=>p.id)).not.toContain(post);
    const near=await w.as('ana','getNear',{city:town}); expect(near.people.map(p=>p.id)).not.toContain('rui');
    expect((await w.as('gil','search',{q:'privaterar'})).maybe).toBe('Privaterra'); // A localidade da Ana ainda é pública.
    await w.as('ana','updateSettings',{campos:{cidade:'ninguem'}});
    expect((await w.as('gil','search',{q:'privaterar'})).maybe).toBeUndefined();
    const suggestion=(await w.as('ana','suggestPeople',undefined)).find(p=>p.id==='rui');
    expect(suggestion?.all ?? []).not.toContain('cidade'); expect(suggestion?.all ?? []).not.toContain('trabalho');
    await w.as('rui','updateSettings',{campos:{cidade:'todos',trabalho:'todos'}});
    expect((await w.as('ana','getFeed',{scope:'perto:Privaterra'})).items.map(p=>p.id)).toContain(post);
    expect((await w.as('ana','getNear',{city:town})).people.map(p=>p.id)).toContain('rui');
    expect((await w.as('gil','search',{q:'privaterar'})).maybe).toBe('Privaterra');
  });
  it('presenças históricas não divulgam associações privadas ou revogadas nas sugestões', async () => {
    const w=world(), group=(await w.as('gil','createGroup',{...GROUP,privacy:'privado'})).id;
    for(const who of ['ana','rui']) {
      // A pertença e presença já foram confirmadas; os dados históricos permanecem após revogação.
      w.db.members.put({id:group+':'+who,group,user:who,role:'membro',state:'membro',at:T0});
    }
    const e=(await w.as('gil','saveEvent',{name:'Encontro',about:'',place:'Local',at:T0+DAY,audience:'grupo',group,tone:1})).id;
    for(const who of ['ana','rui']) await w.as(who,'rsvp',{id:e,state:'vou'});
    w.pass(DAY);
    for(const who of ['ana','rui']) await w.as(who,'checkIn',{id:e,on:true});
    const reasons=async()=>(await w.as('ana','suggestPeople',undefined)).find(p=>p.id==='rui')?.all??[];
    expect(await reasons()).toContain('encontro');
    await w.as('rui','updateSettings',{privado:true}); expect(await reasons()).not.toContain('encontro');
    await w.as('rui','updateSettings',{privado:false}); expect(await reasons()).toContain('encontro');
    const member=w.db.members.get(group+':rui')!;
    w.db.members.del(member.id); expect(await reasons()).not.toContain('encontro');
    w.db.members.put(member); expect(await reasons()).toContain('encontro');
    const own=w.db.members.get(group+':ana')!;
    w.db.members.del(own.id); expect(await reasons()).not.toContain('encontro');
    w.db.members.put(own); expect(await reasons()).toContain('encontro');
    await w.as('rui','rsvp',{id:e,state:'nao'}); expect(await reasons()).not.toContain('encontro');
  });
  it('biografia, presença e ligações pessoais de menores ou idade indeterminada não chegam a desconhecidos', async () => {
    const w=world();
    for(const birth of ['2012-01-01','']) {
      const row=w.db.users.get('eva')!;
      w.db.users.patch('eva',{birth,bio:'Escola em texto livre',links:[{label:'Pessoal',url:'https://example.com/'}],pronouns:'ela',seen:T0,settings:{...row.settings,online:true,campos:{cidade:'todos',trabalho:'todos',ligacoes:'todos',pronomes:'todos'}}});
      const p=await w.as('ana','getProfile',{who:'eva'});
      expect(p).toMatchObject({bio:'',online:false,links:[],hidden:true}); expect(p).not.toHaveProperty('lastSeen'); expect(p).not.toHaveProperty('pronouns');
      const s=(await w.as('ana','search',{q:'eva'})).people.find(p=>p.id==='eva')!;
      expect(s.bio).toBe(''); expect(s).not.toHaveProperty('lastSeen');
    }
    w.db.users.patch('eva',{birth:'2012-01-01'});
    expect((await w.as('eva','getProfile',{who:'eva'})).bio).toBe('Escola em texto livre');
    w.db.users.patch('eva',{birth:'1990-05-05'}); await w.befriend('ana','eva'); w.db.users.patch('eva',{birth:'2012-01-01'});
    expect(await w.as('ana','getProfile',{who:'eva'})).toMatchObject({bio:'Escola em texto livre',hidden:false});
  });
  it('uma idade inválida protege conteúdo histórico e mantém ajuda e direitos disponíveis',async()=>{
    const w=world(),post=await w.post('eva','Publicação anterior');
    expect(await w.as('ana','getPost',{id:post})).toMatchObject({id:post});
    w.db.users.patch('eva',{birth:'1990-02-31'});
    await expect(w.as('ana','getPost',{id:post})).rejects.toThrow();
    await expect(w.post('eva','Nova publicação')).rejects.toThrow(/idade/);
    await expect(w.as('eva','setFriend',{who:'ana',on:true})).rejects.toThrow(/idade/);
    expect(await w.as('eva','getMe',undefined)).toMatchObject({minor:true,blockedNow:expect.stringMatching(/idade/)});
    await expect(w.as('eva','openHelpRequest',{kind:'privacidade',category:'correcao',title:'Corrigir a idade',body:'A data de nascimento precisa de correção.'})).resolves.toHaveProperty('id');
    expect(await w.as('eva','exportData',{})).toBeTruthy();
    await expect(w.as('eva','askGuard',{parent:'ana'})).rejects.toThrow();
  });
  it('um perfil de menor não revela terra nem trabalho a desconhecidos nem em pesquisa aproximada', async () => {
    const w=world(); const u=w.db.users.get('eva')!;
    w.db.users.patch('eva',{birth:'2012-01-01',city:'TerraMinora',work:'EscolaTeste',settings:{...u.settings,campos:{cidade:'todos',trabalho:'todos'}}});
    const result=await w.as('ana','search',{q:'eva'}); expect(result.people.find(p=>p.id==='eva')).not.toHaveProperty('city'); expect(result.people.find(p=>p.id==='eva')).not.toHaveProperty('work');
    expect((await w.as('ana','search',{q:'terraminorae'})).maybe).toBeUndefined();
  });
  it('mede enganos de escrita', () => { expect([apart('braga', 'braga'), apart('brega', 'braga'), apart('barga', 'braga'), apart('porto', 'lisboa')]).toEqual([0, 1, 1, 3]); });
  it('filtra as publicações por pessoa e por data, e sugere o que se queria escrever', async () => {
    const w = world(['ana', 'rui', 'beatriz']); await w.befriend('ana', 'rui'); const old = await w.post('rui', 'Pão de mafra', { audience: 'publico' }); w.pass(40 * DAY); const mine = await w.post('ana', 'Pão de casa', { audience: 'publico' }), hers = await w.post('beatriz', 'Pão com chouriço', { audience: 'publico' });
    const ids = async (more: object) => (await w.as('ana', 'search', { q: 'pão', ...more })).posts.map((p) => p.id); expect((await ids({ fresh: true }))).toEqual([hers, mine, old]); expect(await ids({ who: 'amigos' })).toEqual([old]); expect(await ids({ who: 'eu' })).toEqual([mine]); expect((await ids({ days: 7 })).sort()).toEqual([mine, hers].sort());
    expect((await w.as('ana', 'search', { q: 'beatirz' })).maybe).toBe('Beatriz'); expect((await w.as('ana', 'search', { q: 'beatriz' })).maybe).toBeUndefined();
  });
  it('explora só o que é da minha terra', async () => {
    const w = world(); await w.as('ana', 'updateProfile', { city: 'Évora' }); await w.as('rui', 'updateProfile', { city: 'evora' }); const near = await w.post('rui', 'Aqui ao lado', { audience: 'publico' }), place = await w.post('gil', 'Cheguei', { audience: 'publico', place: 'Praça do Giraldo, Évora' }); await w.post('eva', 'Longe', { audience: 'publico' });
    expect((await w.as('ana','getPost',{id:place})).place).toBeUndefined();
    await w.as('gil','revealPlace',{id:place});
    expect((await w.as('ana', 'getOutside', { what: 'perto' })).items.map((p) => p.id).sort()).toEqual([near, place].sort()); expect((await w.as('ana', 'getOutside', {})).items).toHaveLength(3);
  });
  it('localização de publicação não expõe menores nem por pesquisa, duplicação ou geografia',async()=>{
    const w=world();await w.befriend('ana','rui');await w.befriend('ana','gil');await w.as('ana','updateProfile',{city:'Zephyr'});const p=await w.post('rui','Foto da viagem',{audience:'amigos',place:'Zephyr'});await w.as('rui','revealPlace',{id:p});expect((await w.as('ana','getPost',{id:p})).place).toBe('Zephyr');
    w.db.users.patch('rui',{birth:'2012-01-01'});expect((await w.as('ana','getPost',{id:p})).place).toBeUndefined();expect((await w.as('ana','search',{q:'Zephyr'})).posts.map(k=>k.id)).not.toContain(p);expect((await w.as('ana','getOutside',{what:'perto'})).items.map(k=>k.id)).not.toContain(p);await expect(w.as('rui','revealPlace',{id:p})).rejects.toThrow();
    await expect(w.post('ana','Com um amigo',{place:'Zephyr',tagged:['rui']})).rejects.toThrow();
    const q=await w.post('gil','Zona aproximada',{place:'37.012345, -7.98765',audience:'amigos'});await w.as('gil','revealPlace',{id:q});expect((await w.as('ana','getPost',{id:q})).place).toBe('37.01, -7.99');await w.as('gil','editPost',{id:q,audience:'publico'});expect((await w.as('ana','getPost',{id:q})).place).toBeUndefined();
  });
  it('um aviso volta a ficar por ver', async () => {
    const w = world(); await w.as('rui', 'follow', { who: 'ana', on: true }); const n = (await w.as('ana', 'getNotices', undefined))[0]!; await w.as('ana', 'readNotices', { ids: [n.id] }); await w.as('ana', 'readNotices', { ids: [n.id], un: true }); expect((await w.as('ana', 'getNotices', undefined))[0]!.read).toBe(false);
  });
});
