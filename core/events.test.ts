import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser, eraseUser } from './people';
import { createDb } from './store';
import { tick } from './tick';
import { townIn, view } from './weather';

const T0 = new Date(2026, 11, 1, 12).getTime(), H = 36e5, D = 864e5;
function world(people = ['ana', 'rui', 'eva', 'gil']) {
  const db = createDb(); let now = T0; const asked: unknown[] = [];
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn(), weather: async (city, _n, on) => { asked.push([city, on?.place]); return { city, place: city, temp: 1, feels: 1, sky: 'limpo', night: false, wind: 1, humidity: 1, low: 1, high: 1, slots: [], days: [], at: now, by: 'MET Norway', hour: { at: on!.at, temp: 18, sky: 'limpo', night: false, rain: 0 } }; } };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  people.forEach((h) => createUser(ctx(''), { name: h[0]!.toUpperCase() + h.slice(1), handle: h, birth: '1990-05-05', id: h }));
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const told = (who: string) => db.notices.by('user', who).map((n) => n.kind);
  return { db, as, ctx, befriend, told, asked, pass: (ms: number) => { now += ms; tick(ctx('sistema')); }, now: () => now };
}
const base = { name: 'Jantar', about: '', at: T0 + 2 * D, place: 'Rua do Anjo, Braga', audience: 'publico' as const, tone: 0 };

describe('encontros', () => {
  it('cheio, entra-se para a espera e o primeiro da fila ocupa o lugar que vagar', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', { ...base, seats: 2 }), go = (who: string, state: 'vou' | 'nao') => w.as(who, 'rsvp', { id, state });
    expect(await go('rui', 'vou')).toEqual({ state: 'vou' }); w.pass(1000); expect(await go('eva', 'vou')).toEqual({ state: 'espera' }); w.pass(1000); expect(await go('gil', 'vou')).toEqual({ state: 'espera' });
    expect(await w.as('gil', 'getEvent', { id })).toMatchObject({ going: 2, free: 0, waiting: 2, queue: 2, mine: 'espera' }); expect(w.told('ana')).toContain('alinhou');
    await go('rui', 'nao'); expect((await w.as('eva', 'getEvent', { id })).mine).toBe('vou'); expect(w.told('eva')).toEqual(['vaga']); expect((await w.as('gil', 'getEvent', { id })).queue).toBe(1);
    await w.as('ana', 'saveEvent', { ...base, id, seats: 0 }); expect(await w.as('gil', 'getEvent', { id })).toMatchObject({ mine: 'vou', going: 3, waiting: 0 });
  });
  it('vários dias: vota-se, quem organiza escolhe e quem podia fica logo na lista', async () => {
    const w = world(), days = [T0 + 2 * D, T0 + 3 * D, T0 + 4 * D], { id } = await w.as('ana', 'saveEvent', { ...base, days }), e = await w.as('rui', 'getEvent', { id }), [a, b, c] = e.days!.map((d) => d.id) as [string, string, string];
    await expect(w.as('rui', 'rsvp', { id, state: 'vou' })).rejects.toThrow(/dias/); await w.as('rui', 'voteDays', { id, days: [a, b] }); await w.as('eva', 'voteDays', { id, days: [b] }); await w.as('gil', 'voteDays', { id, days: [c, 'outro'] });
    expect((await w.as('rui', 'getEvent', { id })).days!.map((d) => [d.n, d.mine, d.best])).toEqual([[2, true, false], [3, true, true], [2, false, false]]); await expect(w.as('rui', 'pickDay', { id, day: b })).rejects.toThrow(/organiza/);
    await w.as('ana', 'pickDay', { id, day: b }); const now = await w.as('eva', 'getEvent', { id }); expect([now.at, now.days, now.going, now.mine]).toEqual([days[1], undefined, 3, 'vou']); expect((await w.as('gil', 'getEvent', { id })).mine).toBe('talvez'); expect(w.told('eva')).toContain('eventoMudou');
    await expect(w.as('eva', 'voteDays', { id, days: [a] })).rejects.toThrow(/escolhido/); await expect(w.as('ana', 'saveEvent', { ...base, days: [T0 + D, T0 + D] })).rejects.toThrow(/dois dias/);
  });
  it('quem leva o quê: cada coisa tem uma pessoa, e fica livre se ela desistir', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', { ...base, bring: ['Pão', 'Vinho'] }), list = async () => (await w.as('ana', 'getEvent', { id })).bring.map((b) => [b.what, b.who?.id]);
    await expect(w.as('rui', 'bring', { id, what: 'Gelo' })).rejects.toThrow(/Diz primeiro/); await w.as('rui', 'rsvp', { id, state: 'vou' }); await w.as('eva', 'rsvp', { id, state: 'vou' });
    const pao = (await w.as('rui', 'getEvent', { id })).bring[0]!.id; await w.as('rui', 'bring', { id, item: pao, on: true }); await w.as('rui', 'bring', { id, what: 'Gelo', on: true }); expect(await list()).toEqual([['Pão', 'rui'], ['Vinho', undefined], ['Gelo', 'rui']]);
    await expect(w.as('eva', 'bring', { id, item: pao, on: true })).rejects.toThrow(/já leva/); await expect(w.as('eva', 'bring', { id, item: pao, drop: true })).rejects.toThrow(/pode tirar/); await expect(w.as('eva', 'bring', { id, what: 'pao' })).rejects.toThrow(/já está/);
    await w.as('rui', 'rsvp', { id, state: 'nao' }); expect(await list()).toEqual([['Pão', undefined], ['Vinho', undefined], ['Gelo', undefined]]);
  });
  it('conversa, álbum e avisos: só para quem vai, e cada um na sua hora', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', base); await w.as('rui', 'rsvp', { id, state: 'vou' }); await expect(w.as('eva', 'eventChat', { id })).rejects.toThrow(/Diz primeiro/);
    const c = await w.as('rui', 'eventChat', { id }); expect((await w.as('ana', 'eventChat', { id })).id).toBe(c.id); expect((await w.as('ana', 'getEvent', { id })).talking).toBe(2);
    const add = (who: string) => { const m = w.db.media.put({ id: `f-${who}`, owner: who, kind: 'foto', mime: '', name: '', size: 1, at: w.now() }); return w.as(who, 'addEventPhotos', { id, media: [{ id: m.id, kind: 'foto' }] }); };
    await expect(add('rui')).rejects.toThrow(/abre quando/); w.pass(D + H); expect(w.told('rui')).toEqual(['vespera']); w.pass(D - H - 30 * 6e4); expect(w.told('rui').sort()).toEqual(['lembrete', 'vespera']); w.pass(H);
    await add('rui'); expect((await w.as('ana', 'getEvent', { id })).photos.map((p) => p.by.id)).toEqual(['rui']);w.db.media.put({id:'doc-pretend',owner:'rui',kind:'ficheiro',mime:'application/pdf',name:'privado.pdf',size:1,at:w.now()});await expect(w.as('rui','addEventPhotos',{id,media:[{id:'doc-pretend',kind:'foto'}]})).rejects.toThrow(/fotografias e vídeos/);const row=w.db.events.get(id)!;w.db.events.patch(id,{photos:row.photos!.map(p=>({...p,media:{...p.media,name:'Rua-Sintetica.png'}}))});expect((await w.as('ana','getEvent',{id})).photos[0]!.media.name).toBe('fotografia.png'); expect((await w.as('eva', 'getEvent', { id })).photos).toEqual([]); await expect(add('eva')).rejects.toThrow(/quem foi/);
    eraseUser(w.ctx('sistema'), 'rui'); expect(await w.as('ana', 'getEvent', { id })).toMatchObject({ going: 1, photos: [] });
  });
  it('o que se repete só volta a nascer depois de acabar, com a lista limpa e a mesma gente convidada', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', { ...base, every: 'semana', bring: ['Bola'] }); await w.as('rui', 'rsvp', { id, state: 'vou' }); await w.as('eva', 'rsvp', { id, state: 'nao' }); await w.as('rui', 'bring', { id, item: (await w.as('rui', 'getEvent', { id })).bring[0]!.id, on: true });
    w.pass(2 * D); expect(w.db.events.all()).toHaveLength(1); w.pass(4 * H); const next = w.db.events.all().find((e) => e.id !== id)!; w.pass(H); expect(w.db.events.all()).toHaveLength(2);
    const d = new Date(base.at); d.setDate(d.getDate() + 7); expect([next.at, next.every, w.db.events.get(id)!.every]).toEqual([+d, 'semana', undefined]); expect(await w.as('rui', 'getEvent', { id: next.id })).toMatchObject({ mine: 'convidado', going: 1 }); expect((await w.as('ana', 'getEvent', { id: next.id })).bring).toMatchObject([{ what: 'Bola' }]); expect(w.db.rsvps.has(`${next.id}:eva`)).toBe(false);
  });
  it('só para convidados: os amigos não o veem, e só quem organiza convida', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); await w.befriend('rui', 'gil'); const { id } = await w.as('ana', 'saveEvent', { ...base, audience: 'convidados' }); await expect(w.as('rui', 'getEvent', { id })).rejects.toThrow(/Não encontrámos/);
    expect(await w.as('ana', 'inviteToEvent', { id, who: ['rui'] })).toEqual({ n: 1 }); expect((await w.as('rui', 'getEvent', { id })).mine).toBe('convidado'); expect(await w.as('eva', 'getEvents', {})).toEqual([]); await expect(w.as('rui', 'inviteToEvent', { id, who: ['gil'] })).rejects.toThrow(/só quem organiza/);
  });
  it('mudar um evento guarda a lista e a conversa, e avisa com as palavras certas', async () => {
    const w = world(), { id } = await w.as('ana', 'saveEvent', { ...base, bring: ['Pão'] }); await w.as('rui', 'rsvp', { id, state: 'vou' }); const c = await w.as('rui', 'eventChat', { id }); await w.as('ana', 'saveEvent', { ...base, id, about: 'Traz amigos.' }); expect(w.told('rui')).toEqual([]);
    await w.as('ana', 'saveEvent', { ...base, id, at: base.at + H }); expect(w.db.notices.by('user', 'rui').map((n) => [n.kind, n.text])).toEqual([['eventoMudou', 'Mudou de data. Confirma se ainda vais.']]); expect(w.db.events.get(id)).toMatchObject({ chat: c.id, bring: [{ what: 'Pão' }] });
  });
  it('o tempo é o da terra escrita no sítio, e só perto da data', async () => {
    const w = world(); await w.as('ana', 'updateProfile', { city: 'Faro' }); const { id } = await w.as('ana', 'saveEvent', base), far = await w.as('ana', 'saveEvent', { ...base, at: T0 + 20 * D }); expect(await w.as('rui', 'getEventSky', { id })).toBeNull(); expect(w.asked).toEqual([]); await w.as('rui','rsvp',{id,state:'vou'}); expect(await w.as('rui', 'getEventSky', { id })).toMatchObject({ temp: 18, city: 'Faro' }); expect(w.asked).toEqual([['Faro', base.place]]); expect(await w.as('rui', 'getEventSky', { id: far.id })).toBeNull();
    expect(['Rua do Anjo, Braga', 'Café Central, Vila Real', '4000-123 Porto', 'em minha casa', 'Largo do Carmo'].map(townIn)).toEqual(['Braga', 'Vila Real', 'Porto', undefined, undefined]);
  });
});
it('vou à terra: só os amigos sabem, e só se avisa quem lá está', async () => {
  const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'gil'); await w.as('rui', 'updateProfile', { city: 'Viseu' }); await w.as('eva', 'updateProfile', { city: 'Viseu' });
  await expect(w.as('ana', 'setTrip', { city: 'viseu', from: '2026-12-20', to: '2026-12-10' })).rejects.toThrow(/regresso/); await w.as('ana', 'setTrip', { city: 'viseu', from: '2026-12-20', to: '2026-12-28' });
  expect((await w.as('rui', 'getNear', {})).trips).toMatchObject([{ person: { id: 'ana' }, from: '2026-12-20' }]); expect((await w.as('eva', 'getNear', {})).trips).toEqual([]); expect([w.told('rui').includes('terra'), w.told('gil').includes('terra'), w.told('eva').includes('terra')]).toEqual([true, false, false]);
  expect((await w.as('rui', 'getProfile', { who: 'ana' })).trip?.city).toBe('viseu'); expect((await w.as('eva', 'getProfile', { who: 'ana' })).trip).toBeUndefined(); w.pass(40 * D); expect((await w.as('rui', 'getProfile', { who: 'ana' })).trip).toBeUndefined();
});
it('os próximos dias juntam as horas e dizem quando está bom para sair', () => {
  const start = new Date(2026, 5, 10, 8).getTime(), steps = Array.from({ length: 64 }, (_, i) => { const at = start + i * H, d = new Date(at), second = d.getDate() === 11; return [at, 12 + d.getHours() / 2, 60, 10, second ? 'chuva' : 'limpo', false, second ? 1 : 0] as never; }), v = view({ steps, at: start, until: start, by: 'MET Norway' }, start)!;
  expect(v.days.map((d) => [new Date(d.at).getDate(), d.high, d.sky, d.good])).toEqual([[10, 24, 'limpo', true], [11, 24, 'chuva', false], [12, 24, 'limpo', true]]);
});


describe('localização estruturada dos encontros',()=>{
 it('pesquisa, Perto e meteorologia respeitam a mesma autorização antes e depois de confirmar',async()=>{
  const w=world(),place='Morada sintética 92851', {id}=await w.as('ana','saveEvent',{...base,place});
  const byName=async()=> (await w.as('rui','search',{q:base.name})).events.find(e=>e.id===id);
  const byPlace=async()=> (await w.as('rui','search',{q:place})).events.some(e=>e.id===id);
  const near=async()=> (await w.as('rui','getNear',{city:place})).events.some(e=>e.id===id);
  expect(await byName()).toMatchObject({place:''});expect(await byPlace()).toBe(false);expect(await near()).toBe(false);
  expect(await w.as('rui','getEventSky',{id})).toBeNull();expect(w.asked).toEqual([]);
  await w.as('rui','rsvp',{id,state:'vou'});
  expect(await byName()).toMatchObject({place});expect(await byPlace()).toBe(true);expect(await near()).toBe(true);
  expect(await w.as('rui','getEventSky',{id})).not.toBeNull();
  await w.as('rui','rsvp',{id,state:'nao'});
  expect(await byName()).toMatchObject({place:''});expect(await byPlace()).toBe(false);expect(await near()).toBe(false);
  expect(await w.as('rui','getEventSky',{id})).toBeNull();
 });
 it('um afastamento comunitário revoga a morada mesmo com RSVP antigo',async()=>{
  const w=world(),g=await w.as('ana','createGroup',{name:'Comunidade teste',about:'',topic:'teste',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
  await w.as('rui','joinGroup',{id:g.id});const {id}=await w.as('ana','saveEvent',{...base,group:g.id});await w.as('rui','rsvp',{id,state:'vou'});
  expect((await w.as('rui','getEvent',{id})).place).toBe(base.place);
  await w.as('ana','setMember',{id:g.id,who:'rui',do:'banir',reason:'Teste sintético'});
  await expect(w.as('rui','getEvent',{id})).rejects.toThrow();
  expect((await w.as('rui','search',{q:base.place})).events.some(e=>e.id===id)).toBe(false);
  await expect(w.as('rui','getEventSky',{id})).rejects.toThrow();
 });
});

it('revalida audiência comunitária em pesquisa, ficha, memórias e ações com RSVPs legados',async()=>{
 const w=world(), group={name:'Grupo de teste',about:'',topic:'teste',privacy:'publico' as const,rules:[],askJoin:false,askPost:false,tone:1};
 const g=await w.as('ana','createGroup',group);await w.as('rui','joinGroup',{id:g.id});
 const {id}=await w.as('ana','saveEvent',{...base,group:g.id});
 await w.as('rui','rsvp',{id,state:'vou'}); await w.as('eva','rsvp',{id,state:'vou'});
 await w.as('ana','updateGroup',{id:g.id,privacy:'privado'});
 expect((await w.as('rui','getEvent',{id})).place).toBe(base.place);
 await expect(w.as('eva','getEvent',{id})).rejects.toThrow();await expect(w.as('eva','rsvp',{id,state:'vou'})).rejects.toThrow();
 expect((await w.as('eva','getEvents',{when:'meus'})).some(e=>e.id===id)).toBe(false);
 expect((await w.as('eva','search',{q:base.name})).events.some(e=>e.id===id)).toBe(false);
 await w.as('rui','leaveGroup',{id:g.id});
 await expect(w.as('rui','getEvent',{id})).rejects.toThrow();
 w.pass(3*D);
 expect((await w.as('rui','getTimeline',{})).items.some(e=>e.id===id)).toBe(false);
 expect((await w.as('eva','getTimeline',{})).items.some(e=>e.id===id)).toBe(false);
 expect((await w.as('ana','getTimeline',{})).items.find(e=>e.id===id)?.text).toContain(base.place);
});

it('convites de encontros e recorrência respeitam contactos atuais, idade, contas ativas e bloqueios',async()=>{
 const w=world();w.db.users.patch('rui',{birth:'2012-06-01'});w.db.guards.put({id:'rui:eva',child:'rui',parent:'eva',state:'ativa',limit:0,at:T0});w.db.users.patch('gil',{birth:'desconhecida'});
 const {id}=await w.as('ana','saveEvent',{...base,every:'semana'});
 expect(await w.as('ana','inviteToEvent',{id,who:['rui','gil','eva']})).toEqual({n:1});
 expect(w.db.rsvps.has(id+':rui')).toBe(false);expect(w.db.rsvps.has(id+':gil')).toBe(false);
 for(const [from,to] of [['ana','rui'],['rui','ana']] as const)w.db.edges.put({id:`amigo:${from}>${to}`,kind:'amigo',from,to,at:T0});
 expect(await w.as('ana','inviteToEvent',{id,who:['rui']})).toEqual({n:1});
 await w.as('rui','rsvp',{id,state:'vou'});await w.as('eva','rsvp',{id,state:'vou'});
 await w.as('ana','block',{who:'rui',on:true});w.db.users.patch('eva',{status:'desativada'});
 w.pass(3*D);
 const next=w.db.events.all().find(e=>e.id!==id)!;expect(next).toBeDefined();
 expect(w.db.rsvps.has(next.id+':rui')).toBe(false);expect(w.db.rsvps.has(next.id+':eva')).toBe(false);
});

it('a conversa de encontro não conserva permissões de uma comunidade revogada nem aceita convites genéricos',async()=>{
 const w=world(), group={name:'Grupo de teste',about:'',topic:'teste',privacy:'publico' as const,rules:[],askJoin:false,askPost:false,tone:1};
 const g=await w.as('ana','createGroup',group);await w.as('rui','joinGroup',{id:g.id});await w.as('eva','joinGroup',{id:g.id});
 const {id}=await w.as('ana','saveEvent',{...base,group:g.id});
 for(const u of ['rui','eva'])await w.as(u,'rsvp',{id,state:'vou'});
 const c=await w.as('rui','eventChat',{id});await w.as('eva','eventChat',{id});
 await w.as('ana','sendMessage',{chat:c.id,text:'mensagem de teste'});
 await expect(w.as('ana','inviteLink',{id:c.id,on:true})).rejects.toThrow();
 await w.as('ana','updateGroup',{id:g.id,privacy:'privado'});await w.as('ana','setMember',{id:g.id,who:'rui',do:'banir',reason:'Teste sintético'});
 await expect(w.as('rui','getChat',{id:c.id})).rejects.toThrow();
 await expect(w.as('rui','getMessages',{chat:c.id})).rejects.toThrow();
 await expect(w.as('rui','sendMessage',{chat:c.id,text:'Não autorizado'})).rejects.toThrow();
 expect((await w.as('rui','getChats',undefined)).some(chat=>chat.id===c.id)).toBe(false);
 expect((await w.as('rui','searchMessages',{q:'mensagem de teste'})).some(k=>k.chat.id===c.id)).toBe(false);
 expect((await w.as('eva','getMessages',{chat:c.id})).items.some(m=>m.text==='mensagem de teste')).toBe(true);
 await w.as('ana','sendMessage',{chat:c.id,text:'Ainda aqui'});
 expect((await w.as('ana','getChat',{id:c.id})).people.map(p=>p.id)).not.toContain('rui');
});

it('protege a identidade dos convidados, votantes e participantes sem esconder totais',async()=>{
 const w=world(['ana','rui','eva','gil','leo']);
 // A friendship already present when a legacy date of birth is corrected.
 await w.befriend('ana','leo');await w.befriend('leo','eva');
 w.db.users.patch('rui',{settings:{...w.db.users.get('rui')!.settings,privado:true}});w.db.users.patch('eva',{birth:'2012-06-01',settings:{...w.db.users.get('eva')!.settings,privado:false}});w.db.guards.put({id:'eva:ana',child:'eva',parent:'ana',state:'ativa',limit:0,at:T0});
 const {id}=await w.as('ana','saveEvent',{...base,days:[T0+2*D,T0+3*D]});
 const a=(await w.as('ana','getEvent',{id})).days![0]!.id;
 for(const u of ['rui','eva','gil'])await w.as(u,'voteDays',{id,days:[a]});
 await w.as('ana','inviteToEvent',{id,who:['leo']});
 const mine=await w.as('gil','getEvent',{id});
 expect(mine.days![0]!.n).toBe(4);expect(mine.days![0]!.who.map(p=>p.id)).not.toContain('rui');expect(mine.days![0]!.who.map(p=>p.id)).not.toContain('eva');
 expect(mine.guests.map(g=>g.person.id)).not.toContain('leo');expect(mine.guests.map(g=>g.person.id)).not.toContain('eva');expect(mine.guests.map(g=>g.person.id)).not.toContain('rui');
 expect((await w.as('ana','getEvent',{id})).guests.map(g=>g.person.id)).toEqual(expect.arrayContaining(['eva','rui','leo']));
 expect((await w.as('leo','getEvent',{id})).guests.map(g=>g.person.id)).toContain('eva');
 await w.as('ana','pickDay',{id,day:a});w.pass(3*D);
 expect((await w.as('gil','getTimeline',{who:'eva'})).items.some(e=>e.id===id)).toBe(false);
 expect((await w.as('gil','getTimeline',{})).items.some(e=>e.id===id)).toBe(true);
});

it('reserva de artigo não revela identidade privada nem permite dupla atribuição',async()=>{
 const w=world();w.db.users.patch('rui',{settings:{...w.db.users.get('rui')!.settings,privado:true}});
 const {id}=await w.as('ana','saveEvent',{...base,bring:['Pão']});
 for(const u of ['rui','eva'])await w.as(u,'rsvp',{id,state:'vou'});
 const item=(await w.as('rui','getEvent',{id})).bring[0]!.id;
 await w.as('rui','bring',{id,item,on:true});
 const b=(await w.as('eva','getEvent',{id})).bring[0]!;
 expect(b.taken).toBe(true);expect(b.who).toBeUndefined();
 await expect(w.as('eva','bring',{id,item,on:true})).rejects.toThrow('Alguém já leva isto.');
 expect((await w.as('ana','getEvent',{id})).bring[0]!.who?.id).toBe('rui');
 await w.as('rui','bring',{id,item,on:false});expect((await w.as('eva','getEvent',{id})).bring[0]!.taken).toBe(false);
});

it('a fila não promove uma conta afastada e respeita capacidade e aviso ao responsável',async()=>{
 const w=world(['ana','rui','eva','gil','leo']);
 w.db.users.patch('gil',{birth:'2012-06-01'});w.db.guards.put({id:'gil:leo',child:'gil',parent:'leo',state:'ativa',limit:0,at:T0});
 const g=await w.as('ana','createGroup',{name:'Grupo fila',about:'',topic:'teste',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
 for(const u of ['rui','eva','gil'])await w.as(u,'joinGroup',{id:g.id});
 const {id}=await w.as('ana','saveEvent',{...base,group:g.id,seats:2});
 await w.as('rui','rsvp',{id,state:'vou'});await w.as('eva','rsvp',{id,state:'vou'});w.pass(1000);await w.as('gil','rsvp',{id,state:'vou'});
 await expect(w.as('ana','setGuest',{id,who:'eva',do:'entrar'})).rejects.toThrow(/lugares/);
 await w.as('ana','setMember',{id:g.id,who:'eva',do:'banir',reason:'Teste sintético'});
 await expect(w.as('ana','setGuest',{id,who:'eva',do:'entrar'})).rejects.toThrow(/participar/);expect((await w.as('gil','getEvent',{id})).queue).toBe(1);
 await w.as('rui','rsvp',{id,state:'nao'});
 expect(w.db.rsvps.get(id+':eva')?.state).toBe('espera');expect(w.db.rsvps.get(id+':gil')?.state).toBe('vou');
 expect(w.told('eva')).not.toContain('vaga');expect(w.told('gil')).toContain('vaga');expect(w.told('leo')).toContain('tutela');
});
it('a escolha automática de dia não confirma votantes que perderam acesso',async()=>{
 const w=world();const g=await w.as('ana','createGroup',{name:'Grupo datas',about:'',topic:'teste',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
 for(const u of ['rui','eva'])await w.as(u,'joinGroup',{id:g.id});
 const {id}=await w.as('ana','saveEvent',{...base,group:g.id,days:[T0+2*D,T0+3*D]});
 const a=(await w.as('ana','getEvent',{id})).days![0]!.id;for(const u of ['rui','eva'])await w.as(u,'voteDays',{id,days:[a]});
 await w.as('ana','setMember',{id:g.id,who:'rui',do:'banir',reason:'Teste sintético'});
 expect((await w.as('ana','getEvent',{id})).days![0]!.n).toBe(2);
 await w.as('ana','pickDay',{id,day:a});
 expect(w.db.rsvps.get(id+':rui')?.state).toBe('talvez');expect(w.db.rsvps.get(id+':eva')?.state).toBe('vou');
 expect(w.told('rui')).not.toContain('vaga');expect(w.told('rui')).not.toContain('eventoMudou');w.pass(D+H);expect(w.told('rui')).not.toContain('vespera');
});

it('a fila automática não contorna a suspensão de supervisões na beta real',async()=>{
 const w=world();w.db.users.patch('eva',{birth:'2012-06-01'});w.db.guards.put({id:'eva:gil',child:'eva',parent:'gil',state:'ativa',limit:0,at:T0});
 const {id}=await w.as('ana','saveEvent',{...base,seats:2});await w.as('rui','rsvp',{id,state:'vou'});await w.as('eva','rsvp',{id,state:'vou'});w.pass(1000);await w.as('gil','rsvp',{id,state:'vou'});
 w.ctx('ana').env.requireGuardianVerification=true;
 await w.as('rui','rsvp',{id,state:'nao'});
 expect(w.db.rsvps.get(id+':eva')?.state).toBe('espera');expect(w.db.rsvps.get(id+':gil')?.state).toBe('vou');expect(w.told('eva')).not.toContain('vaga');expect(w.told('gil')).not.toContain('tutela');
 w.db.rsvps.patch(id+':eva',{state:'vou'});expect((await w.as('eva','getEvent',{id})).place).toBe('');expect(await w.as('eva','getEventSky',{id})).toBeNull();
});

it('convite pendente privado não mantém acesso após mudar os contactos',async()=>{
 const w=world();await w.befriend('ana','rui'); // established before age correction
 w.db.users.patch('rui',{birth:'2012-06-01',settings:{...w.db.users.get('rui')!.settings,convites:'todos'}});w.db.guards.put({id:'rui:gil',child:'rui',parent:'gil',state:'ativa',limit:0,at:T0});
 const {id}=await w.as('ana','saveEvent',{...base,name:'Encontro reservado',audience:'convidados'});
 expect(await w.as('ana','inviteToEvent',{id,who:['rui']})).toEqual({n:1});
 expect((await w.as('rui','getEvent',{id})).mine).toBe('convidado');
 expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='evento')).toBe(true);
 await w.as('rui','setFriend',{who:'ana',on:false});
 await expect(w.as('rui','getEvent',{id})).rejects.toThrow();
 await expect(w.as('rui','rsvp',{id,state:'vou'})).rejects.toThrow();
 expect(await w.as('rui','getEvents',{when:'convites'})).toEqual([]);
 expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='evento')).toBe(false);
 expect((await w.as('rui','search',{q:'Encontro reservado'})).events.some(e=>e.id===id)).toBe(false);
 expect((await w.as('ana','getEvent',{id})).guests.map(g=>g.person.id)).not.toContain('rui');
});
it('preferência de convites não impede participação voluntária de adulto em evento público',async()=>{
 const w=world();const {id}=await w.as('ana','saveEvent',base);
 expect(await w.as('ana','inviteToEvent',{id,who:['rui']})).toEqual({n:1});
 w.db.users.patch('rui',{settings:{...w.db.users.get('rui')!.settings,convites:'ninguem'}});
 expect((await w.as('rui','getEvent',{id})).mine).toBe('nada');
 expect(await w.as('rui','getEvents',{when:'convites'})).toEqual([]);
 expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='evento')).toBe(false);
 expect(await w.as('rui','rsvp',{id,state:'vou'})).toEqual({state:'vou'});
 expect(await w.as('ana','inviteToEvent',{id,who:['rui']})).toEqual({n:0});
});
it('um convite pendente não ultrapassa a suspensão da supervisão na beta',async()=>{
 const w=world();await w.befriend('ana','rui'); // established before age correction
 w.db.users.patch('rui',{birth:'2012-06-01'});w.db.guards.put({id:'rui:gil',child:'rui',parent:'gil',state:'ativa',limit:0,at:T0});
 const {id}=await w.as('ana','saveEvent',{...base,audience:'convidados'});expect(await w.as('ana','inviteToEvent',{id,who:['rui']})).toEqual({n:1});
 w.ctx('ana').env.requireGuardianVerification=true;
 expect(await w.as('ana','inviteToEvent',{id,who:['rui']})).toEqual({n:0});
 await expect(w.as('rui','getEvent',{id})).rejects.toThrow();
 expect(await w.as('rui','getEvents',{when:'convites'})).toEqual([]);
});
