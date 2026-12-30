import { LAST_STORY_TONE, STORY_COLORS } from './storyBackgrounds';
import { FIRST_COVER, LAST_COVER } from './covers';
import { modern } from './antigo';
import { ops } from './index';
import { topicOf } from './topics';
import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
import { party, seedWorld, welcome } from './demo/seed';
import { tick } from './tick';
import type { Live } from './types';

const T0 = Date.UTC(2026, 11, 1, 12);
function world() {
  const db = createDb(), sent: { to: string[]; e: Live }[] = [], pushes: { to: string; title: string }[] = [], dropped: string[] = []; let now = T0; const online = new Set<string>();
  const env: Env = { online: (u) => online.has(u), emit: (to, e) => { sent.push({ to, e }); }, push: (to, n) => { pushes.push({ to, title: n.title }); }, dropMedia: (ids) => { dropped.push(...ids); }, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db, env, me, now }), as = <K extends OpName>(me: string, name: K, input: In<K>) => call(ctx(me), name, input) as Promise<Out<K>>;
  const add = (handle: string, birth = '1990-05-05') => createUser(ctx(''), { name: handle[0]!.toUpperCase() + handle.slice(1), handle, birth, id: handle }), pass = (ms: number) => { now += ms; tick(ctx('sistema')); };
  const befriend = async (a: string, b: string) => { await as(a, 'setFriend', { who: b, on: true }); await as(b, 'setFriend', { who: a, on: true }); };
  const file = (owner: string, kind: 'foto' | 'video' | 'audio' | 'ficheiro' = 'foto', id = `${owner}-${kind}-${db.media.size}`) => { db.media.put({ id, owner, kind, mime: '', name: 'f', size: 1, at: now }); return { id, kind }; };
  ['ana', 'rui', 'eva', 'zé'.normalize('NFD').replace(/\p{M}/gu, '') + 'x'].forEach((h) => add(h)); return { db, as, add, pass, befriend, file, sent, pushes, dropped, online, ctx };
}
const text = { audience: 'publico' as const, media: [] };
const feed = async (w: ReturnType<typeof world>, me: string, scope = 'recente') => (await w.as(me, 'getFeed', { scope })).items.map((p) => p.text);

it('o mapa de assuntos está igual às operações', () => { for (const [k, o] of Object.entries(ops)) expect([k, topicOf(k)]).toEqual([k, (o as { topic: string }).topic]); });

it('apagar conta elimina votos, notas, reações a comentários e relações de coleções sem apagar dados alheios',async()=>{
  const w=world(), {eraseUser}=await import('./people'), post=(await w.as('rui','publish',{...text,text:'Publicação alheia'})).id;
  await w.befriend('rui','ana');
  const {id:box}=await w.as('rui','saveBox',{name:'Coleção partilhada',shared:['ana']});
  w.db.comments.put({id:'c1',post,author:'ana',text:'Comentário',at:T0});
  w.db.comments.put({id:'c2',post,author:'eva',text:'Outro comentário',at:T0});
  w.db.reactions.put({id:'r1',target:'c1',user:'eva',kind:'gosto',at:T0});
  w.db.reactions.put({id:'r2',target:'c2',user:'eva',kind:'gosto',at:T0});
  w.db.notes.put({id:'n1',post,author:'ana',text:'Nota',source:'https://example.test',at:T0});
  w.db.notes.put({id:'n2',post,author:'eva',text:'Outra nota',source:'https://example.test',at:T0});
  for(const [target,user] of [[post,'ana'],[post,'eva'],['n1','eva'],['n2','ana'],['n2','rui']] as const) w.db.votes.put({id:target+':'+user,target,user,options:['util'],at:T0});
  const own=(await w.as('ana','publish',{...text,text:'Publicação própria'})).id;
  w.db.notes.put({id:'n3',post:own,author:'eva',text:'Contexto da publicação eliminada',source:'https://example.test',at:T0});
  w.db.votes.put({id:'n3:rui',target:'n3',user:'rui',options:['util'],at:T0});
  let records=0;w.ctx('ana').env.prepareAccountErasure=(who,at)=>{expect(who).toBe('ana');expect(at).toBe(T0);expect(w.db.users.has(who)).toBe(true);records++;return undefined;};
  w.sent.length=0; eraseUser(w.ctx('ana'),'ana'); eraseUser(w.ctx('ana'),'ana');expect(records).toBe(1);
  expect(w.db.votes.all().map(v=>v.id).sort()).toEqual([post+':eva','n2:rui'].sort());
  expect(w.db.notes.all().map(n=>n.id)).toEqual(['n2']);
  expect(w.db.comments.all().map(c=>c.id)).toEqual(['c2']);
  expect(w.db.reactions.all().map(r=>r.id)).toEqual(['r2']);
  expect(w.db.boxes.get(box)?.shared).toEqual([]); expect(w.db.posts.has(post)).toBe(true);
  expect(w.sent.some(e=>e.to.includes('rui')&&e.e.t==='mudou')).toBe(true);
});
it('apagar conta revoga salas, ligações e referências sem apagar contribuições alheias',async()=>{
 const w=world(),{eraseUser}=await import('./people');
 const own=await w.as('ana','startRoom',{kind:'sala',audience:'publico',title:'Título privado',video:false,peer:'pa'});
 await w.as('rui','joinRoom',{id:own.id,peer:'pr'}); await w.as('ana','sayInRoom',{id:own.id,text:'Remover este texto'});
 const other=await w.as('rui','startRoom',{kind:'sala',audience:'publico',video:false,peer:'pr2'});
 await w.as('ana','joinRoom',{id:other.id,peer:'pa2'}); await w.as('eva','joinRoom',{id:other.id,peer:'pe2'});
 await w.as('ana','sayInRoom',{id:other.id,text:'Comentário da conta'}); await w.as('eva','sayInRoom',{id:other.id,text:'Comentário alheio'});
 const ownLine=w.db.roomLines.by('room',other.id).find(l=>l.user==='ana')!,file=w.file('ana','video');
 w.db.rooms.patch(other.id,{pin:ownLine.id,co:['ana','eva'],hush:['ana','rui'],record:file,watch:{post:'p',playing:true,pos:1,at:T0,by:'ana'}});
 const {code}=await w.as('ana','makeCallLink',{title:'Título reservado',video:false});const linked=await w.as('rui','enterCallLink',{code,peer:'link-rui'});await w.as('eva','enterCallLink',{code,peer:'link-eva'});
 w.ctx('ana').env.prepareAccountErasure=()=>{throw Error('falha');};expect(()=>eraseUser(w.ctx('ana'),'ana')).toThrow();expect(w.db.rooms.get(own.id)?.ended).toBeUndefined();expect(w.db.roomLines.has(ownLine.id)).toBe(true);
 w.ctx('ana').env.prepareAccountErasure=()=>undefined;w.sent.length=0;eraseUser(w.ctx('ana'),'ana');
 expect(w.db.roomMembers.by('user','ana')).toEqual([]);expect(w.db.roomLines.all().map(l=>l.user)).toEqual(['eva']);expect(w.db.rooms.get(own.id)).toMatchObject({ended:T0,host:'apagado',title:'Sala encerrada'});
 expect(w.db.rooms.get(linked.id)).toMatchObject({ended:T0,link:code});expect(w.db.callLinks.has(code)).toBe(false);await expect(w.as('rui','getRoom',{id:linked.id})).rejects.toThrow();
 expect(w.db.rooms.get(other.id)).toMatchObject({co:['eva'],hush:['rui']});expect(w.db.rooms.get(other.id)?.pin).toBeUndefined();expect(w.db.rooms.get(other.id)?.record).toBeUndefined();expect(w.db.rooms.get(other.id)?.watch).toBeUndefined();expect(w.db.rooms.get(other.id)?.ended).toBeUndefined();expect(w.db.roomMembers.by('room',other.id).map(m=>m.user)).toEqual(['rui','eva']);expect(w.dropped).toContain(file.id);expect(w.sent.some(e=>e.e.t==='parou'&&e.to.includes('rui'))).toBe(true);
});
it('exporta apenas comentários próprios em salas sem dados de ligação ou conteúdos alheios',async()=>{
 const w=world(),r=await w.as('ana','startRoom',{kind:'sala',audience:'publico',title:'Título da sala',video:false,peer:'identificador-privado'});await w.as('rui','joinRoom',{id:r.id,peer:'pr'});await w.as('ana','sayInRoom',{id:r.id,text:'Comentário próprio'});await w.as('rui','sayInRoom',{id:r.id,text:'Comentário alheio'});await w.as('ana','closeRoom',{id:r.id});
 const selected=await w.as('ana','exportData',{parts:['conversas']});expect(selected.comentariosDeSalas?.map(l=>l.text)).toEqual(['Comentário próprio']);expect(JSON.stringify(selected)).not.toContain('identificador-privado');expect(JSON.stringify(selected)).not.toContain('Comentário alheio');expect((await w.as('ana','exportData',{parts:['perfil']})).comentariosDeSalas).toBeUndefined();
});
it('exporta apenas os próprios votos e notas, nas partes selecionadas',async()=>{
 const w=world(),post=(await w.as('rui','publish',{...text,text:'Publicação'})).id;
 for(const user of ['ana','eva']){
  w.db.votes.put({id:post+':'+user,target:post,user,options:[user+'-opcao'],at:T0});
  w.db.notes.put({id:'nota:'+user,post,author:user,text:user+'-nota',source:'https://example.test',at:T0});
 }
 const all=await w.as('ana','exportData',{}), act=await w.as('ana','exportData',{parts:['atividade']}), posts=await w.as('ana','exportData',{parts:['publicacoes']});
 expect(all.votos?.map(v=>v.options)).toEqual([['ana-opcao']]);expect(all.notasDeContexto?.map(n=>n.text)).toEqual(['ana-nota']);
 expect(act.votos).toEqual(all.votos);expect(act.notasDeContexto).toBeUndefined();expect(posts.notasDeContexto).toEqual(all.notasDeContexto);expect(posts.votos).toBeUndefined();
});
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
    await expect(w.as('ana', 'publish', { ...text, text: 5 } as never)).rejects.toThrow(/text/); await expect(call(w.ctx('ninguem'), 'getMe', {})).rejects.toThrow(/Entra/); await expect(call(w.ctx('ana'), 'constructor', {})).rejects.toThrow(/não bateu certo/);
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
    await w.as('mia', 'publish', { ...text, text: 'oi' }); expect(await feed(w, 'rui', 'paraTi')).toEqual([]); await expect(w.as('mia', 'updateSettings', { privado: false })).rejects.toThrow(/18 anos/); await expect(w.as('rui', 'openChat', { who: 'mia' })).rejects.toThrow(/amigos/); await w.as('mia', 'usage', { secs: 90 }); await expect(w.as('mia', 'publish', { ...text, text: 'mais' })).rejects.toThrow(/tempo/);
  });
  it('apagar a conta leva as publicações e não deixa grupos sem dono', async () => {
    const w = world(), { eraseUser } = await import('./people'); await w.befriend('ana', 'rui'); const g = await w.as('ana', 'createGroup', { name: 'Horta', about: '', topic: '', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 1 }); await w.as('rui', 'joinGroup', { id: g.id }); await w.as('ana', 'publish', { ...text, text: 'adeus', media: [w.file('ana')] });
    eraseUser(w.ctx('ana'), 'ana'); expect(await feed(w, 'rui')).toEqual([]); expect((await w.as('rui', 'getGroup', { id: g.id })).role).toBe('dono'); expect(w.dropped).toHaveLength(1); expect(w.db.edges.all()).toEqual([]);
  });
});

it('pedido de amizade legado respeita idade, preferências e contactos comuns atuais',async()=>{
  const w=world();
  await w.as('ana','setFriend',{who:'rui',on:true,note:'Pedido antigo'});
  expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='amizade')).toBe(true);
  w.db.users.patch('rui',{birth:'2012-01-01'});
  expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='amizade')).toBe(false);
  expect((await w.as('rui','getPeople',undefined)).some(u=>u.id==='ana')).toBe(false);
  expect((await w.as('rui','getProfile',{who:'ana'})).friendship).toBe('nenhum');
  await expect(w.as('ana','setFriend',{who:'rui',on:true,note:'Outro pedido'})).rejects.toThrow();
  expect(w.db.edges.get('pedido:ana>rui')?.note).toBe('Pedido antigo');
  await expect(w.as('eva','setFriend',{who:'rui',on:true})).rejects.toThrow();
  w.db.users.patch('rui',{birth:'1990-05-05'});
  await w.befriend('rui','zex'); await w.befriend('eva','zex');
  w.db.users.patch('rui',{birth:'2012-01-01'});
  await w.as('eva','setFriend',{who:'rui',on:true,note:'Amigo em comum'});
  expect((await w.as('rui','getPeople',undefined)).find(u=>u.id==='eva')?.ask).toBe('Amigo em comum');
  w.db.users.patch('zex',{status:'desativada'});
  expect((await w.as('rui','getNotices',undefined)).some(n=>n.kind==='amizade')).toBe(false);
  await expect(w.as('eva','setFriend',{who:'rui',on:true,note:'Insistência'})).rejects.toThrow();
  w.db.users.patch('rui',{birth:'1990-05-05',settings:{...w.db.users.get('rui')!.settings,pedidos:'ninguem'}});
  await expect(w.as('rui','setFriend',{who:'ana',on:true})).rejects.toThrow();
});
describe('publicações', () => {
  it('cada público só vê o que lhe toca', async () => {
    const w = world(); await w.befriend('ana', 'rui'); await w.befriend('ana', 'eva'); await w.as('ana', 'setLink', { who: 'eva', kind: 'proximo', on: true }); await w.as('zex', 'follow', { who: 'ana', on: true });
    for (const audience of ['publico', 'amigos', 'proximos', 'eu'] as const) { w.pass(1000); await w.as('ana', 'publish', { media: [], audience, text: audience }); }
    expect(await feed(w, 'zex')).toEqual(['publico']); expect(await feed(w, 'rui')).toEqual(['amigos', 'publico']); expect(await feed(w, 'eva')).toEqual(['proximos', 'amigos', 'publico']); const only = w.db.posts.all().find((p) => p.audience === 'eu')!; await expect(w.as('rui', 'getPost', { id: only.id })).rejects.toThrow(/já não está cá/); await expect(w.as('rui', 'react', { id: only.id, kind: 'gosto' })).rejects.toThrow();
  });
  it('editar guarda o histórico; agendar só aparece na hora', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'publish', { ...text, text: 'primeira' }); await w.as('ana', 'editPost', { id, text: 'segunda' }); expect(await w.as('rui', 'getEdits', { id })).toMatchObject([{ text: 'primeira' }]); await expect(w.as('rui', 'editPost', { id, text: 'x' })).rejects.toThrow(); const s = await w.as('ana', 'publish', { ...text, text: 'depois', at: T0 + 36e5 }); expect(s.status).toBe('agendado'); expect(await feed(w, 'rui')).toEqual(['segunda']); w.pass(37e5); expect(await feed(w, 'rui')).toEqual(['depois', 'segunda']);
  });
  it('agendamento revalida a conta e não publica enquanto a idade ou a suspensão impedem', async () => {
    const w=world(); await w.befriend('ana','rui');
    const p=await w.as('ana','publish',{...text,text:'depois',at:T0+36e5,more:[{text:'continuação',media:[]}]});
    w.db.users.patch('ana',{birth:'2026-02-31'});
    w.pass(37e5); expect(w.db.posts.get(p.id)?.status).toBe('agendado'); expect(await feed(w,'rui')).toEqual([]);
    w.db.users.patch('ana',{birth:'1990-05-05',status:'suspensa',until:T0+72e5});
    w.pass(1000); expect(w.db.posts.get(p.id)?.status).toBe('agendado');
    w.db.users.patch('ana',{status:'ativa',until:undefined});
    w.pass(1000); expect(w.db.posts.by('author','ana').map(k=>k.status)).toEqual(['publicado','publicado']);
    expect(await feed(w,'rui')).toEqual(['depois']); w.pass(1000); expect(await feed(w,'rui')).toEqual(['depois']);
  });
  it('um agendamento de comunidade perde autorização após expulsão ou novas regras', async () => {
    const w=world(); const g=await w.as('ana','createGroup',{name:'Clube',about:'',topic:'',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
    await w.as('rui','joinGroup',{id:g.id});
    const p=await w.as('rui','publish',{...text,text:'agendada',group:g.id,at:T0+36e5,more:[{text:'continuação',media:[]}]});
    await w.as('ana','setMember',{id:g.id,who:'rui',do:'banir'});
    w.pass(37e5); expect(w.db.posts.by('author','rui').map(k=>k.status)).toEqual(['rascunho','rascunho']); expect(await feed(w,'ana','grupos')).toEqual([]);
    await expect(w.as('rui','setPost',{id:p.id,do:'publicar'})).rejects.toThrow();
    await w.as('eva','joinGroup',{id:g.id});
    const q=await w.as('eva','publish',{...text,text:'regras',group:g.id,at:T0+72e5});
    w.db.groups.patch(g.id,{rules:['Respeita as pessoas']});
    w.pass(37e5); expect(w.db.posts.get(q.id)?.status).toBe('rascunho');
    await expect(w.as('eva','setPost',{id:q.id,do:'publicar'})).rejects.toThrow();
    await w.as('eva','agreeRules',{id:g.id}); await w.as('eva','setPost',{id:q.id,do:'publicar'}); expect(w.db.posts.get(q.id)?.status).toBe('publicado');
  });
  it('reações, republicar, citar e coautoria', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'publish', { ...text, text: 'boa', co: ['rui'] }); await w.as('rui', 'react', { id, kind: 'adoro' }); await w.as('rui', 'react', { id, kind: 'riso' }); let p = await w.as('ana', 'getPost', { id }); expect(p.counts).toEqual({ riso: 1 }); expect(p.friendsWho.map((f) => f.name)).toEqual(['Rui']); await w.as('rui', 'answerCo', { id, on: true }); await w.as('rui', 'repost', { id, on: true }); await w.as('rui', 'repost', { id, on: true }); await w.as('eva', 'publish', { ...text, text: 'vejam', quote: id }); p = await w.as('ana', 'getPost', { id }); expect(p.co[0]?.name).toBe('Rui'); expect(p.reposts).toBe(2);
    const priv = await w.as('ana', 'publish', { media: [], audience: 'amigos', text: 'cá entre nós' }); await expect(w.as('rui', 'repost', { id: priv.id, on: true })).rejects.toThrow(/públicas/);
  });
  it('comentários em árvore, limitados, fixados e escondidos', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'publish', { ...text, text: 'olá', comments: 'amigos' }); await expect(w.as('eva', 'comment', { post: id, text: 'eu' })).rejects.toThrow(/escolheu quem/); const c = await w.as('rui', 'comment', { post: id, text: 'primeiro' }), r = await w.as('ana', 'comment', { post: id, text: 'resposta', parent: c.id }); await w.as('rui', 'comment', { post: id, text: 'outra', parent: r.id }); const [t] = await w.as('ana', 'getComments', { post: id }); expect(t!.replies.map((k) => k.text)).toEqual(['resposta', 'outra']); await w.as('ana', 'setComment', { id: c.id, hidden: true }); expect(await w.as('eva', 'getComments', { post: id })).toEqual([]); await w.as('ana', 'deleteComment', { id: c.id }); expect(w.db.comments.size).toBe(0);
  });
  it('não deixa usar ficheiros de outra pessoa', async () => { const w = world(); await expect(w.as('ana', 'publish', { ...text, text: '', media: [w.file('rui')] })).rejects.toThrow(/não é teu/); });
  it('o feed explica-se, aprende e pode ser reiniciado', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const a = await w.as('rui', 'publish', { ...text, text: 'Novo treino de #corrida' }); const [p] = (await w.as('ana', 'getFeed', { scope: 'paraTi' })).items; expect(p!.why).toContain('És amigo de Rui'); await w.as('ana', 'notInterested', { id: a.id }); expect(await feed(w, 'ana', 'paraTi')).toEqual([]); await w.as('ana', 'resetFeed', undefined); expect(await feed(w, 'ana', 'paraTi')).toHaveLength(1); await w.as('ana', 'updateSettings', { palavras: ['Tréino'] }); expect(await feed(w, 'ana', 'paraTi')).toEqual([]);
  });
});

describe('mensagens', () => {
  it('desconhecidos passam por pedido e ficam limitados', async () => {
    const w = world(), { id } = await w.as('ana', 'openChat', { who: 'rui' }); for (const t of ['a', 'b', 'c']) await w.as('ana', 'sendMessage', { chat: id, text: t }); await expect(w.as('ana', 'sendMessage', { chat: id, text: 'd' })).rejects.toThrow(/aceitar/); expect((await w.as('rui', 'getChats', undefined))[0]).toMatchObject({ request: true, unread: 0 }); await w.as('rui', 'answerRequest', { id, on: true }); await w.as('ana', 'sendMessage', { chat: id, text: 'd' }); expect((await w.as('rui', 'getChats', undefined))[0]!.unread).toBe(1);
  });
  it('enviada, entregue, lida; editar, apagar, reagir e responder', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }), m = await w.as('ana', 'sendMessage', { chat: id, text: 'olá' }), last = async (me = 'ana') => (await w.as(me, 'getMessages', { chat: id })).items.at(-1)!; expect(m.status).toBe('enviada'); await w.as('rui', 'getChats', undefined); expect((await last()).status).toBe('entregue'); await w.as('rui', 'markRead', { id }); expect((await last()).status).toBe('lida'); await w.as('ana', 'editMessage', { id: m.id, text: 'olá!' }); expect(await last()).toMatchObject({ text: 'olá!', edited: true }); await expect(w.as('rui', 'editMessage', { id: m.id, text: 'x' })).rejects.toThrow();
    await w.as('rui', 'reactMessage', { id: m.id, kind: 'riso' }); expect((await last()).reactions).toEqual([{ kind: 'riso', n: 1, mine: false }]); const r = await w.as('rui', 'sendMessage', { chat: id, text: 'tudo?', reply: m.id }); expect(r.reply?.text).toBe('olá!'); await w.as('ana', 'deleteMessage', { id: m.id, all: true }); expect((await w.as('rui', 'getMessages', { chat: id })).items[0]).toMatchObject({ deleted: true, text: '' }); await expect(w.as('eva', 'getMessages', { chat: id })).rejects.toThrow(/Já não estás/);
  });
  it('quem desliga o «lida» não o mostra', async () => { const w = world(); await w.befriend('ana', 'rui'); await w.as('rui', 'updateSettings', { lidas: false }); const { id } = await w.as('ana', 'openChat', { who: 'rui' }); await w.as('ana', 'sendMessage', { chat: id, text: 'olá' }); await w.as('rui', 'markRead', { id }); expect((await w.as('ana', 'getMessages', { chat: id })).items[0]!.status).toBe('entregue'); });
  it('temporárias desaparecem, agendadas chegam, ver uma vez só dá uma vez', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }), once = await w.as('ana', 'sendMessage', { chat: id, text: '', media: [w.file('ana')], once: true }); expect((await w.as('rui', 'getMessages', { chat: id })).items[0]).toMatchObject({ once: 'fechada', media: [] }); await expect(w.as('ana', 'openOnce', { id: once.id })).rejects.toThrow(); expect((await w.as('rui', 'openOnce', { id: once.id })).kind).toBe('foto'); await expect(w.as('rui', 'openOnce', { id: once.id })).rejects.toThrow(/já foi vista/); expect(w.dropped).toHaveLength(1); await w.as('ana', 'sendMessage', { chat: id, text: 'mais logo', at: T0 + 36e5 }); expect((await w.as('rui', 'getMessages', { chat: id })).items).toHaveLength(1); w.pass(37e5); expect((await w.as('rui', 'getMessages', { chat: id })).items.at(-1)!.text).toBe('mais logo'); await w.as('rui', 'updateChat', { id, vanish: 24 }); await w.as('ana', 'sendMessage', { chat: id, text: 'puf' }); w.pass(25 * 36e5); expect((await w.as('rui', 'getMessages', { chat: id })).items.map((m) => m.text)).not.toContain('puf');
  });
  it('conversa secreta só aceita texto cifrado e não serve para ajudas', async () => { const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui', secret: true }); await expect(w.as('ana', 'sendMessage', { chat: id, text: 'às claras' })).rejects.toThrow(/cifradas/); await w.as('ana', 'sendMessage', { chat: id, text: '', cipher: 'AAAA' }); expect((await w.as('rui', 'getChats', undefined))[0]!.last).toMatchObject({ kind: 'cifrada' }); await expect(w.as('rui', 'assist', { do: 'resumir', chat: id })).rejects.toThrow(/secretas/); });
  it('conversa de grupo: criar, administrar, sair e convite', async () => { const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'createChat', { name: 'Jantar', people: ['rui', 'eva'] }); await expect(w.as('rui','getChat',{id})).rejects.toThrow(); await w.as('rui','answerGroupChat',{id,on:true}); expect((await w.as('ana', 'getChat', { id })).members).toBe(2); await expect(w.as('rui', 'updateChat', { id, name: 'Outro' })).rejects.toThrow(); const { invite } = await w.as('ana', 'inviteLink', { id, on: true }); await w.as('eva', 'joinInvite', { invite: invite! }); await w.as('ana', 'leaveChat', { id }); expect((await w.as('rui', 'getChat', { id })).admin).toBe(true); await w.as('ana', 'getChats', undefined); await expect(w.as('ana', 'getChat', { id })).rejects.toThrow(); });
});

describe('comunidades, eventos e salas', () => {
  const G = { name: 'Clube', about: '', topic: '', privacy: 'privado' as const, rules: [], askJoin: true, askPost: true, tone: 1 };
  it('grupo privado: pedido, aprovação, cargos e banir', async () => {
    const w = world(), { id } = await w.as('ana', 'createGroup', G); expect(await w.as('rui', 'joinGroup', { id })).toEqual({ state: 'pedido' }); await expect(w.as('rui', 'publish', { ...text, text: 'x', group: id })).rejects.toThrow(/é da comunidade/); await expect(w.as('rui', 'getMembers', { id })).rejects.toThrow(); await w.as('ana', 'setMember', { id, who: 'rui', do: 'aceitar' }); const p = await w.as('rui', 'publish', { ...text, text: 'olá grupo', group: id }); expect(p.status).toBe('pendente'); expect(await feed(w, 'ana', 'grupos')).toEqual([]); await w.as('ana', 'setPost', { id: p.id, do: 'aprovar' }); expect(await feed(w, 'ana', 'grupos')).toEqual(['olá grupo']); expect(await feed(w, 'eva', 'paraTi')).toEqual([]);
    await expect(w.as('rui', 'setMember', { id, who: 'ana', do: 'banir' })).rejects.toThrow(); expect(Object.keys(await w.as('rui', 'getGroup', { id }))).not.toContain('points'); const ch = (await w.as('rui', 'getChannels', { group: id }))[0]!; await w.as('rui', 'sendMessage', { chat: ch.id, text: 'no canal' }); await w.as('ana', 'setMember', { id, who: 'rui', do: 'banir' }); await expect(w.as('rui', 'getGroup', { id })).rejects.toThrow(); await expect(w.as('rui', 'getMessages', { chat: ch.id })).rejects.toThrow();
  });
  it('evento: convite, resposta, lembrete e cancelamento', async () => { const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'saveEvent', { name: 'Concerto', about: '', at: T0 + 2 * 36e5, place: 'Braga', audience: 'amigos', tone: 1 }); await w.as('ana', 'inviteToEvent', { id, who: ['rui'] }); await w.as('rui', 'rsvp', { id, state: 'vou' }); expect((await w.as('ana', 'getEvent', { id })).going).toBe(2); await expect(w.as('eva', 'getEvent', { id })).rejects.toThrow(); w.pass(90 * 6e4); expect((await w.as('rui', 'getNotices', undefined)).map((n) => n.kind)).toContain('lembrete'); await w.as('ana', 'cancelEvent', { id }); await expect(w.as('rui', 'rsvp', { id, state: 'nao' })).rejects.toThrow(/cancelado/); });
  it('chamada toca, liga, passa sinais e deixa registo', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'openChat', { who: 'rui' }), r = await w.as('ana', 'startRoom', { kind: 'chamada', chat: id, video: true, peer: 'pa' }); expect(w.sent.some((s) => s.e.t === 'toca' && s.to.includes('rui'))).toBe(true); await expect(w.as('eva', 'joinRoom', { id: r.id, peer: 'pe' })).rejects.toThrow(); await w.as('rui', 'joinRoom', { id: r.id, peer: 'pr' }); await w.as('rui', 'signal', { id: r.id, to: 'pa', data: { sdp: 1 } }); expect(w.sent.at(-1)).toEqual({ to: ['ana'], e: { t: 'sinal', room: r.id, from: 'pr', to: 'pa', data: { sdp: 1 } } }); w.pass(9000); await w.as('rui', 'leaveRoom', { id: r.id }); expect((await w.as('ana', 'getMessages', { chat: id })).items.at(-1)!.call).toMatchObject({ state: 'feita', secs: 9 }); await w.as('ana', 'startRoom', { kind: 'chamada', chat: id, video: false, peer: 'pa' }); w.pass(46_000); expect((await w.as('ana', 'getMessages', { chat: id })).items.at(-1)!.call!.state).toBe('perdida');
  });
  it('sala: só fala quem é chamado', async () => { const w = world(); await w.befriend('ana', 'rui'); const r = await w.as('ana', 'startRoom', { kind: 'sala', title: 'Som', video: false, peer: 'pa' }); await w.as('rui', 'joinRoom', { id: r.id, peer: 'pr' }); await expect(w.as('rui', 'setMyRoom', { id: r.id, mic: true })).rejects.toThrow(/palavra/); await w.as('rui', 'setMyRoom', { id: r.id, hand: true }); await w.as('ana', 'setRoomRole', { id: r.id, who: 'rui', do: 'orador' }); await w.as('rui', 'setMyRoom', { id: r.id, mic: true }); });
  it('conserva o fundo da história e o público, rejeita fundos desconhecidos', async () => {
    const w = world();
    await w.befriend('ana', 'rui');
    const base = { text: 'Boa tarde', audience: 'amigos' } as const;
    for (const tone of [STORY_COLORS, LAST_STORY_TONE]) {
      const { id } = await w.as('ana', 'addStory', { ...base, stickers: [], tone });
      const stories = (await w.as('rui', 'getReels', {})).flatMap(r => r.stories);
      expect(stories.find(s => s.id === id)?.tone).toBe(tone);
    }
    expect(await w.as('eva', 'getReels', {})).toEqual([]);
    await expect(w.as('ana', 'addStory', { ...base, stickers: [], tone: LAST_STORY_TONE + 1 })).rejects.toThrow();
  });
  it('histórias: público, autocolante e destaque', async () => { const w = world(); await w.befriend('ana', 'rui'); const s = await w.as('ana', 'addStory', { text: 'olá', tone: 1, audience: 'amigos', stickers: [{ kind: 'sondagem', text: 'Vens?', options: ['Sim', 'Não'], y: 0.5 }] }); const r = (await w.as('rui', 'getReels', {}))[0]!; expect(r.stories[0]!.stickers[0]!.tally).toBeUndefined(); await w.as('rui', 'answerSticker', { id: s.id, sticker: r.stories[0]!.stickers[0]!.id, answer: 'Sim' }); expect((await w.as('rui', 'getReels', {}))[0]!.stories[0]!.stickers[0]!.tally).toEqual({ Sim: 1, Não: 0 }); expect(await w.as('eva', 'getReels', {})).toEqual([]); await expect(w.as('rui', 'getStoryViews', { id: s.id })).rejects.toThrow(); await w.as('ana', 'saveHighlight', { name: 'Verão', stories: [s.id] }); w.pass(25 * 36e5); expect(await w.as('rui', 'getReels', {})).toEqual([]); expect((await w.as('rui', 'getProfile', { who: 'ana' })).highlights).toHaveLength(1); });
});

describe('moderação', () => {
  it('denúncia, decisão, recurso por outra pessoa e registo', async () => {
    const w = world(); w.db.users.patch('eva', { role: 'moderador' }); w.db.users.patch('zex', { role: 'moderador' }); const { id } = await w.as('ana', 'publish', { ...text, text: 'conteúdo mau' }); await w.as('rui', 'report', { what: 'publicacao', target: id, reason: 'odio', note: '' }); await expect(w.as('rui', 'getReports', { state: 'aberta' })).rejects.toThrow(); const [r] = await w.as('eva', 'getReports', { state: 'aberta' }); await w.as('eva', 'decide', { id: r!.id, do: 'remover', why: 'Ofende um grupo de pessoas' }); await expect(w.as('rui', 'getPost', { id })).rejects.toThrow(); const mine = (await w.as('ana', 'getMyCases', undefined)).received[0]!; await w.as('ana', 'appeal', { report: mine.id, text: 'Era uma citação de um livro' }); const [a] = await w.as('zex', 'getAppeals', undefined); await expect(w.as('eva', 'answerAppeal', { id: a!.id, on: false, answer: 'Mantém-se' })).rejects.toThrow(/outra pessoa/); await w.as('zex', 'answerAppeal', { id: a!.id, on: true, answer: 'Tens razão' }); expect((await w.as('rui', 'getPost', { id })).text).toBe('conteúdo mau'); expect((await w.as('eva', 'getLog', { q: '', take: 50 })).total).toBe(2);
  });
  it('conta suspensa só pode ver o caso e recorrer', async () => { const w = world(); w.db.users.patch('ana', { status: 'suspensa', until: T0 + 1e9 }); await expect(w.as('ana', 'getFeed', { scope: 'paraTi' })).rejects.toThrow(/suspensa/); await w.as('ana', 'getMyCases', undefined); });
  it('deteção automática põe na fila sem apagar', async () => { const w = world(); const { id } = await w.as('ana', 'publish', { ...text, text: 'Ganha 500€ por dia sem sair de casa' }); expect(w.db.reports.all()).toMatchObject([{ auto: true, reason: 'burla', target: id }]); expect((await w.as('rui', 'getPost', { id })).text).toContain('Ganha'); });
  it('nota da comunidade precisa de pessoas sem ligação entre si', async () => { const w = world(); const { id } = await w.as('ana', 'publish', { ...text, text: 'O rio secou' }); await w.as('rui', 'addNote', { post: id, text: 'O caudal medido hoje é normal para a época.', source: 'https://exemplo.pt/rio' }); const n = w.db.notes.all()[0]!.id, votes = ['v1x', 'v2x', 'v3x', 'v4x', 'v5x']; votes.forEach((v) => w.add(v)); await w.befriend('v1x', 'v2x'); for (const v of votes.slice(0, 4)) await w.as(v, 'rateNote', { id: n, on: true }); expect((await w.as('eva', 'getPost', { id })).note).toBeUndefined(); await w.as('v5x', 'rateNote', { id: n, on: true }); expect((await w.as('eva', 'getPost', { id })).note?.source).toContain('exemplo.pt'); });
  it('os pedidos de dinheiro deixaram de existir', async () => {
    const w = world(); for (const op of ['getWallet', 'topUp', 'tip', 'subscribe', 'unlock', 'gift', 'getListings', 'buy', 'createAd', 'payPayout']) await expect(call(w.ctx('ana'), op, {})).rejects.toThrow('não bateu certo');
  });
  it('o que era pago nos dados antigos fica só para quem o publicou', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const old: Record<string, unknown>[] = [{ price: 200 }, { partner: 'Empresa' }, { audience: 'subscritores' }];
    for (const [k, extra] of old.entries()) { const { id } = await w.as('ana', 'publish', { ...text, text: `Antiga ${k}` }), row = modern('posts', { ...w.db.posts.get(id)!, ...extra }); w.db.posts.load(row as never); await expect(w.as('rui', 'getPost', { id })).rejects.toThrow(); expect(await w.as('ana', 'getPost', { id })).toMatchObject({ audience: 'eu', text: `Antiga ${k}` }); expect(row).not.toHaveProperty('price'); expect(row).not.toHaveProperty('partner'); }
    // Mesmo que uma linha antiga entrasse por acertar, uma audiência desconhecida nunca se abre a mais gente.
    const { id } = await w.as('ana', 'publish', { ...text, text: 'Por acertar' }); w.db.posts.load({ ...w.db.posts.get(id)!, audience: 'subscritores' as never }); await expect(w.as('rui', 'getPost', { id })).rejects.toThrow();
    const same = { id: 'p', audience: 'publico' }; expect(modern('posts', same)).toBe(same); expect(modern('notices', { kind: 'gorjeta', href: '/carteira' })).toBeUndefined(); expect(modern('notices', { kind: 'gosto', href: '/p/1' })).toBeDefined();
  });
});

describe('descobrir', () => {
  it('pesquisa sem acentos, só no que se pode ver, e responde com fontes', async () => { const w = world(); await w.as('ana', 'publish', { ...text, text: 'O melhor café de Braga fica na praça velha.' }); await w.as('ana', 'publish', { media: [], audience: 'eu', text: 'café secreto' }); expect((await w.as('rui', 'search', { q: 'cafe' })).posts).toHaveLength(1); const a = await w.as('rui', 'ask', { q: 'onde há bom café em Braga?' }); expect(a).toMatchObject({ ai: false }); expect(a.text).toContain('praça velha'); expect(a.sources).toHaveLength(1); });
  it('uma conta sozinha não domina as tendências', async () => { const w = world(); for (let i = 0; i < 5; i++) await w.as('ana', 'publish', { ...text, text: `#promo ${i}` }); await w.as('rui', 'publish', { ...text, text: '#chuva' }); await w.as('eva', 'publish', { ...text, text: '#chuva forte' }); expect((await w.as('zex', 'getTrends', undefined))[0]!.tag).toBe('chuva'); });
});

describe('convívio', () => {
  it('perguntas livres, mesmo com fontes públicas, nunca são transferidas a um fornecedor de IA', async()=>{
    const w=world(), calls:string[]=[];w.ctx('rui').env.ai=async(_rule,body)=>{calls.push(body);return 'resposta sintética';};
    await w.befriend('ana','rui');
    await w.as('ana','publish',{...text,text:'Café em Braga tem uma esplanada pública.'});
    const publicAnswer=await w.as('rui','ask',{q:'café Braga'});expect(publicAnswer.ai).toBe(false);expect(publicAnswer.text).toContain('esplanada');expect(calls).toHaveLength(0);
    await w.as('ana','publish',{media:[],audience:'amigos',text:'Café Braga: relato reservado para amigos.'});
    const privateAnswer=await w.as('rui','ask',{q:'café Braga'});expect(privateAnswer.ai).toBe(false);expect(calls).toHaveLength(0);expect(privateAnswer.sources.some(p=>p.text.includes('reservado'))).toBe(true);
    const help=await w.as('rui','ask',{q:'apoio psicológico'});expect(help.ai).toBe(false);expect(help.sources).toEqual([]);expect(help.text).toContain('112');expect(calls).toHaveLength(0);
    const personal=await w.as('rui','ask',{q:'café Braga contacto privado de Pessoa Exemplo: pessoa@example.invalid'});expect(personal.ai).toBe(false);expect(calls).toHaveLength(0);
  });
  it('a pergunta é a mesma para todos, conta quem respondeu e muda no dia seguinte', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const ask = await w.as('ana', 'getDaily', undefined); expect((await w.as('eva', 'getDaily', undefined)).text).toBe(ask.text); expect(ask).toMatchObject({ count: 0, mine: false });
    await w.as('eva', 'publish', { ...text, text: 'eu acho', daily: true }); await w.as('rui', 'publish', { ...text, text: 'só amigos', audience: 'amigos', daily: true }); expect((await w.as('ana', 'getDaily', undefined)).people.map((p) => p.id)).toEqual(['rui', 'eva']); expect(await w.as('eva', 'getDaily', undefined)).toMatchObject({ count: 0, mine: true });
    const list = async () => (await w.as('ana', 'getPosts', { show: 'pergunta' })).items; expect(await list()).toEqual([]); await w.as('ana', 'publish', { ...text, text: 'e eu', daily: true }); expect((await list()).map((p) => p.daily?.text)).toEqual([ask.text, ask.text, ask.text]); w.pass(864e5); const next = await w.as('ana', 'getDaily', undefined); expect(next.text).not.toBe(ask.text); expect(next.count).toBe(0); expect((await w.as('ana', 'getPosts', { show: 'pergunta' })).items).toEqual([]);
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

describe('fios, duetos, sons e etiquetas', () => {
  it('um fio aparece uma vez no Início, lê-se inteiro e apaga-se inteiro', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const part = (t: string) => ({ text: t, media: [] });
    const { id } = await w.as('ana', 'publish', { ...text, text: 'um', more: [part('dois @rui'), part('três')] }); expect(await feed(w, 'rui')).toEqual(['um']); expect((await w.as('rui', 'getNotices', undefined)).some((n) => n.kind === 'mencao')).toBe(true);
    const t = await w.as('rui', 'getThread', { id }); expect([t.root.text, ...t.items.map((p) => p.text)]).toEqual(['um', 'dois @rui', 'três']); expect(t.root.chain).toEqual({ id, n: 0, total: 3 });
    await w.as('ana', 'publish', { ...text, text: 'quatro', after: t.items[1]!.id }); expect((await w.as('rui', 'getThread', { id: t.items[0]!.id })).items.map((p) => p.chain!.n)).toEqual([1, 2, 3]); expect((await w.as('rui', 'getPosts', { author: 'ana' })).items).toHaveLength(1);
    await expect(w.as('rui', 'publish', { ...text, text: 'intruso', after: id })).rejects.toThrow(/fio teu/); await w.as('ana', 'editPost', { id, audience: 'eu' }); await expect(w.as('rui', 'getPost', { id: t.items[0]!.id })).rejects.toThrow(); await w.as('ana', 'deletePost', { id }); expect(w.db.posts.size).toBe(0);
  });
  it('um fio agendado e um arquivado andam sempre juntos', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const { id } = await w.as('ana', 'publish', { ...text, text: 'um', at: T0 + 36e5, more: [{ text: 'dois', media: [] }] }); expect(await feed(w, 'rui')).toEqual([]); expect((await w.as('ana', 'getPosts', { show: 'agendadas' })).items).toHaveLength(1);
    w.pass(2 * 36e5); expect((await w.as('rui', 'getThread', { id })).items).toHaveLength(1); await w.as('ana', 'setPost', { id, do: 'arquivar' }); expect(w.db.posts.all().every((p) => p.status === 'arquivado')).toBe(true); await w.as('ana', 'setPost', { id, do: 'publicar' }); expect(w.db.posts.all().every((p) => p.status === 'publicado')).toBe(true);
  });
  it('o rascunho de um fio publica-se sem perder os ficheiros', async () => {
    const w = world(), f = w.file('ana'), d = await w.as('ana', 'publish', { ...text, text: 'um', draft: true, more: [{ text: 'dois', media: [f] }] }); const { id } = await w.as('ana', 'publish', { ...text, text: 'um', from: d.id, more: [{ text: 'dois', media: [f] }] });
    expect(w.db.posts.size).toBe(2); expect(w.db.media.has(f.id)).toBe(true); expect((await w.as('ana', 'getThread', { id })).items[0]!.media).toHaveLength(1);
  });
  it('o dueto e o som respeitam quem fez o vídeo', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const words = { lines: ['olá'], tone: 1, style: 'eco' as const }, { id } = await w.as('ana', 'publish', { ...text, text: 'a', words, music: 'pulso' }), v = w.file('rui', 'video');
    const duo = await w.as('rui', 'publish', { ...text, text: '', media: [v], short: true, duet: id }), p = await w.as('eva', 'getPost', { id: duo.id }); expect(p.duet?.id).toBe(id); expect((await w.as('ana', 'getNotices', undefined)).some((n) => n.kind === 'dueto')).toBe(true);
    const s = await w.as('eva', 'publish', { ...text, text: '', words, sound: id }), again = await w.as('rui', 'publish', { ...text, text: '', words, sound: s.id }); expect((await w.as('rui', 'getPost', { id: again.id })).sound).toMatchObject({ id, original: false, music: 'pulso', uses: 2 }); expect((await w.as('rui', 'getSound', { id: s.id })).items).toHaveLength(2);
    await w.as('ana', 'updateSettings', { dueto: 'amigos' }); await expect(w.as('eva', 'publish', { ...text, text: '', words, sound: id })).rejects.toThrow(/prefere que não/); expect((await w.as('eva', 'getPost', { id })).canDuet).toBe(false); expect((await w.as('rui', 'getPost', { id })).canDuet).toBe(true);
    const only = await w.as('ana', 'publish', { audience: 'amigos', media: [], text: '', words }); await expect(w.as('rui', 'publish', { ...text, text: '', words, duet: only.id })).rejects.toThrow(/prefere que não/); await expect(w.as('rui', 'publish', { ...text, text: 'x', duet: id })).rejects.toThrow(/curtos/);
    await w.as('ana', 'deletePost', { id }); expect((await w.as('eva', 'getPost', { id: duo.id })).duet).toBeNull(); expect((await w.as('eva', 'getPost', { id: s.id })).sound).toBeNull();
  });
  it('seguir uma etiqueta traz o que se publica nela, com a razão à vista', async () => {
    const w = world(); await w.as('rui', 'publish', { ...text, text: 'bacalhau #receitas' }); expect(await feed(w, 'ana')).toEqual([]); await w.as('ana', 'followTag', { tag: '#Receitas', on: true }); expect(await feed(w, 'ana')).toEqual(['bacalhau #receitas']);
    expect((await w.as('ana', 'getFeed', { scope: 'paraTi' })).items[0]!.why).toContain('Segues #receitas'); expect(await w.as('ana', 'getTag', { tag: 'receitas' })).toMatchObject({ following: true, posts: 1, people: 1 }); expect((await w.as('ana', 'getTag', { tag: 'receitas' })).voices).toHaveLength(1); expect((await w.as('ana', 'getMe', undefined)).tags).toEqual(['receitas']); await w.as('ana', 'followTag', { tag: 'receitas', on: false }); expect(await feed(w, 'ana')).toEqual([]);
  });
  it('a ordem do perfil fica como a pessoa quis e o que é novo aparece antes', async () => {
    const w = world(), ids: string[] = []; for (const t of ['a', 'b', 'c']) { ids.push((await w.as('ana', 'publish', { ...text, text: t })).id); w.pass(1000); } const see = async () => (await w.as('rui', 'getPosts', { author: 'ana' })).items.map((p) => p.text).join('');
    expect(await see()).toBe('cba'); await w.as('ana', 'orderPosts', { ids: [ids[1]!, ids[0]!, ids[2]!] }); expect(await see()).toBe('bac'); w.pass(1000); await w.as('ana', 'publish', { ...text, text: 'd' }); expect(await see()).toBe('dbac'); await w.as('ana', 'setPost', { id: ids[2]!, do: 'fixar' }); expect(await see()).toBe('cdba'); await w.as('ana', 'orderPosts', { ids: [] }); expect(await see()).toBe('cdba');
  });
});

describe('atividade e nós os dois', () => {
  it('mostra e apaga gostos, comentários e o que se viu', async () => {
    const w = world(), a = await w.as('rui', 'publish', { ...text, text: 'olá' }), b = await w.as('rui', 'publish', { ...text, text: 'adeus' }); await w.as('ana', 'react', { id: a.id, kind: 'riso' }); w.pass(1000); await w.as('ana', 'react', { id: b.id, kind: 'gosto' }); await w.as('ana', 'comment', { post: a.id, text: 'boa' });
    const likes = await w.as('ana', 'getActivity', { kind: 'gostos' }); expect(likes.items.map((k) => [k.post!.text, k.reaction])).toEqual([['adeus', 'gosto'], ['olá', 'riso']]); expect(await w.as('ana', 'clearActivity', { kind: 'gostos', ids: [likes.items[0]!.id] })).toEqual({ n: 1 }); expect((await w.as('rui', 'getPost', { id: b.id })).likes).toBe(0);
    expect(await w.as('rui', 'clearActivity', { kind: 'gostos', ids: [likes.items[1]!.id] })).toEqual({ n: 0 }); expect((await w.as('ana', 'getActivity', { kind: 'comentarios' })).items[0]!.comment!.text).toBe('boa'); await w.as('ana', 'clearActivity', { kind: 'comentarios' }); expect(w.db.comments.size).toBe(0);
    await w.as('ana', 'seen', { list: [{ id: a.id, ms: 9000 }, { id: b.id, ms: 300 }] }); const seen = async () => (await w.as('ana', 'getActivity', { kind: 'vistos' })).items.map((k) => k.post!.text); expect(await seen()).toEqual(['olá']); await w.as('ana', 'clearActivity', { kind: 'vistos' }); expect(await seen()).toEqual([]);
    await w.as('ana', 'updateSettings', { historico: false }); await w.as('ana', 'seen', { list: [{ id: a.id, ms: 9000 }] }); expect(await seen()).toEqual([]); expect(w.db.posts.get(a.id)!.views).toBe(1);
  });
  it('a página dos dois é só entre amigos e só mostra o que ambos veem', async () => {
    const w = world(); await expect(w.as('ana', 'getUs', { who: 'rui' })).rejects.toThrow(/entre amigos/); await w.befriend('ana', 'rui'); const a = await w.as('ana', 'publish', { ...text, text: 'praia', tagged: ['rui'] }); await w.as('rui', 'react', { id: a.id, kind: 'adoro' }); await w.as('rui', 'comment', { post: a.id, text: 'que dia' }); await w.as('eva', 'comment', { post: a.id, text: 'uau' });
    const us = await w.as('ana', 'getUs', { who: 'rui' }); expect(us.theirs).toEqual({ reactions: 1, comments: 1, tags: 0 }); expect(us.mine.tags).toBe(1); expect(us.moments.map((m) => m.kind).sort()).toEqual(['comentario', 'marcacao', 'reacao']); expect(us.since).toBe(T0);
  });
  it('os vídeos a dois juntam o gosto dos dois e nada que um deles não possa ver', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const v = (t: string, audience: 'publico' | 'eu' = 'publico') => w.as('eva', 'publish', { audience, media: [], text: t, words: { lines: [t], tone: 0, style: 'eco' } }); await v('nada'); const b = await v('dos dois'); await w.as('ana', 'react', { id: b.id, kind: 'gosto' }); await w.as('rui', 'react', { id: b.id, kind: 'gosto' }); await w.as('ana', 'publish', { audience: 'eu', media: [], text: 'segredo', words: { lines: ['x'], tone: 0, style: 'eco' } });
    const r = await w.as('ana', 'getShorts', { with: 'rui' }); expect(r.items.map((p) => p.text)).toEqual(['dos dois', 'nada']); expect(r.items[0]!.why[0]).toBe('Os dois gostaram'); await expect(w.as('ana', 'getShorts', { with: 'eva' })).rejects.toThrow(/entre amigos/);
  });
});

describe('conversas: jogos, temas, todos e chamadas marcadas', () => {
  const talk = async (w: ReturnType<typeof world>, who = ['rui']) => { for (const u of who) await w.befriend('ana', u); if(who.length>1){ const {id}=await w.as('ana','createChat',{name:'Turma',people:who}); for(const u of who) await w.as(u,'answerGroupChat',{id,on:true}); return id; } return (await w.as('ana', 'openChat', { who: who[0]! })).id; };
  it('galo: joga-se à vez, sem repetir casas, e acaba quando alguém faz linha', async () => {
    const w = world(), chat = await talk(w), m = await w.as('ana', 'startGame', { chat, kind: 'galo' }); expect(m.game!.mine).toBe(false); await expect(w.as('ana', 'playGame', { id: m.id, move: 0 })).rejects.toThrow(/tua vez/); const go = (u: string, move: number) => w.as(u, 'playGame', { id: m.id, move });
    await go('rui', 0); await expect(go('ana', 0)).rejects.toThrow(/ocupada/); await go('ana', 4); await go('rui', 1); await go('ana', 8); const end = await go('rui', 2); expect(end.game).toMatchObject({ over: true, winner: 1, line: [0, 1, 2] }); await expect(go('ana', 5)).rejects.toThrow(/acabou/); await expect(w.as('eva', 'playGame', { id: m.id, move: 5 })).rejects.toThrow();
  });
  it('quatro em linha cai até ao fundo; na tesoura ninguém espreita', async () => {
    const w = world(), chat = await talk(w), m = await w.as('ana', 'startGame', { chat, kind: 'quatro' }); for (const [u, k] of [['rui', 0], ['ana', 1], ['rui', 0], ['ana', 1], ['rui', 0], ['ana', 1]] as const) await w.as(u, 'playGame', { id: m.id, move: k }); expect((await w.as('rui', 'playGame', { id: m.id, move: 0 })).game).toMatchObject({ over: true, winner: 1 });
    const s = await w.as('ana', 'startGame', { chat, kind: 'ppt' }), half = await w.as('ana', 'playGame', { id: s.id, move: 1 }); expect(half.game!.mine).toBe(false); const seen = (await w.as('rui', 'getMessages', { chat })).items.at(-1)!; expect(JSON.stringify(seen.game)).not.toContain('"picks"'); expect(seen.game!.picked).toEqual([true, false]); await w.as('rui', 'playGame', { id: s.id, move: 0 }); await w.as('rui', 'playGame', { id: s.id, move: 1 }); expect((await w.as('ana', 'playGame', { id: s.id, move: 2 })).game).toMatchObject({ over: true, winner: 0, rounds: [[1, 0], [2, 1]] });
  });
  it('num grupo joga quem chegar primeiro', async () => { const w = world(), chat = await talk(w, ['rui', 'eva']), m = await w.as('ana', 'startGame', { chat, kind: 'galo' }); expect(m.game!.open).toBe(false); await w.as('eva', 'playGame', { id: m.id, move: 4 }); await expect(w.as('rui', 'playGame', { id: m.id, move: 0 })).rejects.toThrow(/já está completo/); expect((await w.as('ana', 'playGame', { id: m.id, move: 0 })).game!.board).toBe('0...1....'); });
  it('@todos avisa mesmo quem silenciou, a não ser que não queira', async () => {
    const w = world(), chat = await talk(w, ['rui', 'eva']); for (const u of ['rui', 'eva']) await w.as(u, 'setChat', { id: chat, muted: 0 }); await w.as('ana', 'sendMessage', { chat, text: 'olá' }); expect(w.pushes.filter((p) => /Turma/.test(p.title))).toHaveLength(0); await w.as('eva', 'updateSettings', { todos: false }); w.pushes.length = 0; await w.as('ana', 'sendMessage', { chat, text: '@todos, jantar às oito' }); expect(w.pushes).toEqual([{ to: 'rui', title: 'Ana chamou toda a gente em Turma' }]); expect((await w.as('rui', 'getChat', { id: chat })).mentioned).toBe(true);
    for (let k = 0; k < 32; k++) { const h = `pessoa${k}`; w.add(h); w.db.chatMembers.put({ id: `${chat}:${h}`, chat, user: h, state: 'ativa', at: T0, read: 0, got: 0 }); } await expect(w.as('rui', 'sendMessage', { chat, text: '@todos olá' })).rejects.toThrow(/administra/); await w.as('ana', 'sendMessage', { chat, text: '@todos olá' }); await w.as('rui', 'sendMessage', { chat, text: 'olá @todos.nos' });
  });
  it('histórias: camadas, quiz, escala e contagem com lembrete', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const k = { y: 0.5, x: 0.4, size: 1.5, turn: -12 };
    const { id } = await w.as('ana', 'addStory', { text: '', tone: 1, audience: 'amigos', ink: [{ pen: 'neon', color: '#2450d3', w: 12, p: [10, 20, 300, 400] }], stickers: [{ ...k, kind: 'texto', text: 'Olá @rui', font: 3, color: '#ffffff', back: 1, align: 'esquerda' }, { ...k, kind: 'quiz', text: 'Capital?', options: ['Porto', 'Lisboa'], right: 1 }, { ...k, kind: 'escala', text: 'Fome?', emoji: '😋' }, { ...k, kind: 'contagem', text: 'Jantar', at: T0 + 6e4 }] });
    const see = async () => (await w.as('rui', 'getReels', {}))[0]!.stories[0]!, s = await see(), [texto, quiz, escala, conta] = s.stickers;
    expect([texto!.x, texto!.turn, texto!.font, s.ink!.length]).toEqual([0.4, -12, 3, 1]); expect(quiz!.right).toBeUndefined(); expect(escala!.tally).toBeUndefined();
    expect((await w.as('rui', 'getNotices', undefined)).some((n) => n.kind === 'mencao')).toBe(true);
    await w.as('rui', 'answerSticker', { id, sticker: quiz!.id, answer: 'Porto' }); await expect(w.as('rui', 'answerSticker', { id, sticker: quiz!.id, answer: 'Lisboa' })).rejects.toThrow(/Já respondeste/);
    await expect(w.as('rui', 'answerSticker', { id, sticker: escala!.id, answer: '101' })).rejects.toThrow(); await w.as('rui', 'answerSticker', { id, sticker: escala!.id, answer: '80' }); await w.as('rui', 'answerSticker', { id, sticker: conta!.id, answer: 'sim' });
    const t = (await see()).stickers; expect(t[1]!.right).toBe(1); expect(t[1]!.tally).toEqual({ Porto: 1, Lisboa: 0 }); expect(t[2]!.tally).toEqual({ n: 1, media: 80 });
    await expect(w.as('ana', 'answerSticker', { id, sticker: escala!.id, answer: '1' })).rejects.toThrow(/tua história/);
    w.pass(7e4); w.pass(6e4); expect((await w.as('rui', 'getNotices', undefined)).filter((n) => n.kind === 'contagem').length).toBe(1);
    await expect(w.as('ana', 'addStory', { text: '', tone: 1, audience: 'amigos', stickers: [{ ...k, kind: 'quiz', text: '', options: ['a', 'b'], right: 3 }] })).rejects.toThrow(/resposta certa/);
    await expect(w.as('ana', 'addStory', { text: 'x', tone: 1, audience: 'amigos', stickers: [], ink: [{ pen: 'caneta', color: 'red', w: 4, p: [1, 2] }] })).rejects.toThrow(/cor/);
  });
  it('histórias: as públicas de quem não é amigo abrem-se pelo perfil', async () => {
    const w = world(); await w.as('ana', 'addStory', { text: 'olá', tone: 1, audience: 'publico', stickers: [] }); await w.as('ana', 'addStory', { text: 'só para amigos', tone: 1, audience: 'amigos', stickers: [] });
    expect(await w.as('rui', 'getReels', {})).toHaveLength(0); const [r] = await w.as('rui', 'getReels', { who: 'ana' }); expect(r!.stories.map((s) => s.text)).toEqual(['olá']);
  });
  it('histórias: editar em 15 minutos guarda as respostas, e «Junta o teu» faz corrente', async () => {
    const w = world(); await w.befriend('ana', 'rui'); const poll = { kind: 'sondagem' as const, text: 'Vens?', options: ['Sim', 'Não'], y: 0.5, x: 0.5 }, base = { text: '', tone: 0, audience: 'amigos' as const };
    const { id } = await w.as('ana', 'addStory', { ...base, stickers: [poll, { kind: 'junta', text: 'A tua janela', y: 0.8, x: 0.5 }] }), of = async (me: string, who = 'ana') => (await w.as(me, 'getReels', {})).find((r) => r.author.id === who)!.stories[0]!, first = await of('rui'), [p, j] = first.stickers;
    await w.as('rui', 'answerSticker', { id, sticker: p!.id, answer: 'Sim' }); expect((await of('ana')).fresh).toBe(true);
    await w.as('ana', 'editStory', { id, ...base, stickers: [{ ...poll, id: p!.id, y: 0.2 }, { kind: 'junta', text: 'A tua janela', id: j!.id, chain: j!.chain!, y: 0.8, x: 0.5 }] });
    const now = await of('rui'); expect([now.stickers[0]!.id, now.stickers[0]!.y, now.stickers[0]!.mine, now.stickers[1]!.chain]).toEqual([p!.id, 0.2, 'Sim', j!.chain]);
    await w.as('rui', 'addStory', { ...base, stickers: [{ kind: 'junta', text: 'A tua janela', chain: j!.chain!, y: 0.5, x: 0.5 }] }); expect((await of('ana')).stickers[1]!.joined).toBe(2); expect((await w.as('ana', 'getChain', { chain: j!.chain! })).map((r) => r.author.id)).toEqual(['rui', 'ana']);
    expect((await w.as('ana', 'getNotices', undefined)).some((n) => n.kind === 'juntou')).toBe(true); expect(await w.as('eva', 'getChain', { chain: j!.chain! })).toEqual([]);
    await w.as('ana', 'editStory', { id, ...base, stickers: [{ ...poll, id: p!.id, options: ['Sim', 'Talvez'] }] }); expect((await of('rui')).stickers[0]!.mine).toBeUndefined();
    await expect(w.as('rui', 'editStory', { id, ...base, stickers: [poll] })).rejects.toThrow(/não é tua/); w.pass(16 * 6e4); await expect(w.as('ana', 'editStory', { id, ...base, stickers: [poll] })).rejects.toThrow(/15 minutos/); expect((await of('ana')).fresh).toBeUndefined();
  });
  it('chão da capa: cada pessoa e cada comunidade escolhe o seu, e os outros veem-no', async () => {
    const w = world(); expect((await w.as('rui', 'getProfile', { who: 'ana' })).floor).toBeUndefined();
    await w.as('ana', 'updateProfile', { floor: 5 }); expect((await w.as('rui', 'getProfile', { who: 'ana' })).floor).toBe(5);
    await w.as('ana', 'updateProfile', { bio: 'olá' }); expect((await w.as('rui', 'getProfile', { who: 'ana' })).floor).toBe(5);
    await w.as('ana', 'updateProfile', { floor: FIRST_COVER });
    expect((await w.as('rui', 'getProfile', { who: 'ana' })).floor).toBe(FIRST_COVER);
    await expect(w.as('ana', 'updateProfile', { floor: LAST_COVER + 1 })).rejects.toThrow();
    const g = await w.as('ana', 'createGroup', { name: 'Clube', about: '', topic: '', privacy: 'publico', rules: [], askJoin: false, askPost: false, tone: 1, floor: 2 });
    expect((await w.as('rui', 'getGroup', { id: g.id })).floor).toBe(2); await w.as('ana', 'updateGroup', { id: g.id, floor: 0 }); expect((await w.as('rui', 'getGroup', { id: g.id })).floor).toBe(0);
    await w.as('ana', 'updateGroup', { id: g.id, floor: LAST_COVER });
    expect((await w.as('rui', 'getGroup', { id: g.id })).floor).toBe(LAST_COVER);
    await expect(w.as('ana', 'updateGroup', { id: g.id, floor: LAST_COVER + 1 })).rejects.toThrow();
  });
  it('guarda as três paisagens da conversa para os dois participantes', async () => {
    const w = world(), id = await talk(w);
    for (const [theme, label] of [['ria','Ria Formosa'], ['varandas','Varandas'], ['esplanada','Esplanada']] as const) {
      await w.as('rui', 'updateChat', { id, theme });
      expect((await w.as('ana', 'getChat', { id })).theme).toBe(theme);
      expect((await w.as('ana', 'getMessages', { chat: id })).items.at(-1)?.text).toContain(label);
    }
  });
  it('GIF e tema da conversa', async () => { const w = world(), chat = await talk(w), g = await w.as('ana', 'sendMessage', { chat, text: '', gif: { lines: ['Bora!'], tone: 2, style: 'eco' } }); expect(g).toMatchObject({ kind: 'gif', gif: { lines: ['Bora!'] } }); await w.as('rui', 'updateChat', { id: chat, theme: 'azulejo' }); expect(await w.as('ana', 'getChat', { id: chat })).toMatchObject({ theme: 'azulejo' }); expect((await w.as('ana', 'getMessages', { chat })).items.at(-1)!.text).toMatch(/«Azulejo»/); await w.as('ana', 'updateChat', { id: chat, theme: '' }); expect((await w.as('ana', 'getChat', { id: chat })).theme).toBeUndefined(); });
  it('a chamada marcada junta respostas, avisa dez minutos antes e pode ser desmarcada', async () => {
    const w = world(), chat = await talk(w), m = await w.as('ana', 'planCall', { chat, at: T0 + 2 * 36e5, video: true, title: 'Família' }); await w.as('rui', 'answerPlan', { id: m.id, on: true }); expect((await w.as('rui', 'getPlans', undefined))[0]).toMatchObject({ plan: { title: 'Família', mine: 'vou', soon: false } }); const told = async () => (await w.as('rui', 'getNotices', undefined)).filter((n) => n.kind === 'chamadaMarcada').length;
    w.pass(36e5); expect(await told()).toBe(0); w.pass(51 * 6e4); w.pass(6e4); expect(await told()).toBe(1); await expect(w.as('rui', 'cancelPlan', { id: m.id })).rejects.toThrow(/marcou/); await w.as('ana', 'cancelPlan', { id: m.id }); expect(await w.as('rui', 'getPlans', undefined)).toEqual([]); await expect(w.as('ana', 'planCall', { chat, at: T0, video: false, title: '' })).rejects.toThrow(/já lá vai/);
  });
  it('a ligação de chamada deixa entrar quem a tem, até ser retirada', async () => {
    const w = world(), { code } = await w.as('ana', 'makeCallLink', { title: 'Primos', video: true }); expect(await w.as('eva', 'getCallLink', { code })).toMatchObject({ title: 'Primos', people: [] }); const r = await w.as('eva', 'enterCallLink', { code, peer: 'e1' }); w.pass(6e4); const two = await w.as('ana', 'enterCallLink', { code, peer: 'a1' }); expect(two.id).toBe(r.id); expect(two.members).toHaveLength(2);
    await w.as('eva', 'leaveRoom', { id: r.id }); expect((await w.as('ana', 'getRoom', { id: r.id })).ended).toBe(false); await w.as('rui', 'block', { who: 'ana', on: true }); await expect(w.as('rui', 'getCallLink', { code })).rejects.toThrow(/não funciona/); w.add('miudo', '2013-01-01'); w.db.guards.put({ id: 'miudo:eva', child: 'miudo', parent: 'eva', state: 'ativa', limit: 0, at: T0 }); await expect(w.as('miudo', 'enterCallLink', { code, peer: 'm' })).rejects.toThrow(/não funciona/);
    await w.as('ana', 'dropCallLink', { code }); await expect(w.as('eva', 'enterCallLink', { code, peer: 'e2' })).rejects.toThrow(/não funciona/);
  });
  it('ver em conjunto: todos ficam no mesmo segundo', async () => {
    const w = world(), chat = await talk(w), v = await w.as('eva', 'publish', { ...text, text: '', words: { lines: ['x'], tone: 0, style: 'eco' } }), r = await w.as('ana', 'startRoom', { kind: 'chamada', chat, video: false, peer: 'a' }); await w.as('rui', 'joinRoom', { id: r.id, peer: 'b' }); await w.as('rui', 'watchTogether', { id: r.id, post: v.id, playing: true, pos: 3 }); w.pass(5000);
    expect((await w.as('ana', 'getRoom', { id: r.id })).watch).toMatchObject({ playing: true, pos: 8, by: { id: 'rui' }, post: { id: v.id } }); expect((await w.as('ana', 'watchTogether', { id: r.id, playing: false, pos: 8.5 })).watch).toMatchObject({ playing: false, pos: 8.5 }); await expect(w.as('eva', 'watchTogether', { id: r.id, playing: true, pos: 0 })).rejects.toThrow(); expect((await w.as('rui', 'watchTogether', { id: r.id, playing: false, pos: 0, stop: true })).watch).toBeUndefined();
  });
});

describe('contas em memória', () => {
  const setup = async (then: 'memoria' | 'apagar') => { const w = world(); await w.befriend('ana', 'rui'); w.db.users.patch('zex', { role: 'moderador' }); await w.as('ana', 'publish', { ...text, text: 'a minha horta' }); await w.as('ana', 'setLegacy', { who: 'rui', then }); return w; };
  it('só amigos pedem, a própria pessoa cancela e quem está vivo não pode ser posto em memória', async () => {
    const w = await setup('memoria'); await expect(w.as('eva', 'askMemorial', { who: 'ana', note: 'Morreu ontem, lamento.' })).rejects.toThrow(/amigos/); await expect(w.as('ana', 'setLegacy', { who: 'eva', then: 'memoria' })).rejects.toThrow(/amigo/); w.pass(1000); await w.as('rui', 'askMemorial', { who: 'ana', note: 'Morreu ontem, lamento.' }); const about = (await w.as('ana', 'getLegacy', undefined)).about!; expect(about.by.id).toBe('rui');
    w.pass(1000); await w.as('ana', 'usage', { secs: 10 }); const [ask] = await w.as('zex', 'getMemorials', undefined); expect(ask).toMatchObject({ back: true, trusted: true }); await expect(w.as('zex', 'decideMemorial', { id: ask!.id, on: true, answer: 'Confirmado.' })).rejects.toThrow(/usou a conta/); await w.as('ana', 'cancelMemorial', { id: about.id }); expect(await w.as('zex', 'getMemorials', undefined)).toEqual([]);
  });
  it('em memória o perfil fica, ninguém entra e o contacto deixa uma mensagem', async () => {
    const w = await setup('memoria'); w.pass(1000); await w.as('rui', 'askMemorial', { who: 'ana', note: 'Morreu ontem, lamento.' }); const [ask] = await w.as('zex', 'getMemorials', undefined); await w.as('zex', 'decideMemorial', { id: ask!.id, on: true, answer: 'Os nossos sentimentos.' });
    await expect(w.as('ana', 'publish', { ...text, text: 'x' })).rejects.toThrow(/em memória/); expect(await feed(w, 'rui')).toEqual(['a minha horta']); await w.as('rui', 'setTribute', { who: 'ana', text: 'Obrigado por tudo.' }); await expect(w.as('eva', 'setTribute', { who: 'ana', text: 'x' })).rejects.toThrow(/contacto/); const p = await w.as('rui', 'getProfile', { who: 'ana' }); expect(p).toMatchObject({ memorial: true, keeper: true, canMessage: false, online: false, tribute: { text: 'Obrigado por tudo.', by: { id: 'rui' } } });
    expect(await w.as('rui', 'getBirthdays', undefined)).toEqual([]); await expect(w.as('eva', 'setFriend', { who: 'ana', on: true })).rejects.toThrow(/em memória/); await expect(w.as('rui', 'wave', { who: 'ana' })).rejects.toThrow(/em memória/); expect((await w.as('eva', 'suggestPeople', undefined)).some((k) => k.id === 'ana')).toBe(false);
    await w.as('ana', 'contestMemorial', { note: 'Isto é um engano, estou cá.' }); const [err] = await w.as('zex', 'getMemorials', undefined); expect(err!.kind).toBe('engano'); await w.as('zex', 'decideMemorial', { id: err!.id, on: true, answer: 'Pedimos desculpa.' }); await w.as('ana', 'publish', { ...text, text: 'voltei' });
  });
  it('a falha do registo de apagamento não decide nem anuncia um pedido memorial',async()=>{
    const w=await setup('apagar');w.pass(1000);await w.as('rui','askMemorial',{who:'ana',note:'Morreu ontem, lamento.'});
    const [ask]=await w.as('zex','getMemorials',undefined),audit=w.db.audit.size,notices=w.db.notices.size,posts=w.db.posts.size;
    const env=w.ctx('zex').env; let attempts=0,closed=0;
    env.closeAccount=()=>{closed++;};
    env.prepareAccountErasure=(who)=>{expect(who).toBe('ana');expect(w.db.memorials.get(ask!.id)?.state).toBe('aberto');expect(w.db.audit.size).toBe(audit);if(++attempts===1)throw new Error('falha');return undefined;};
    const decide={id:ask!.id,on:true,answer:'Os nossos sentimentos.'};
    await expect(w.as('zex','decideMemorial',decide)).rejects.toThrow(/preparar o apagamento/);
    expect(w.db.memorials.get(ask!.id)?.state).toBe('aberto');expect(w.db.audit.size).toBe(audit);expect(w.db.notices.size).toBe(notices);
    expect(w.db.users.has('ana')).toBe(true);expect(w.db.posts.size).toBe(posts);expect(closed).toBe(0);
    await w.as('zex','decideMemorial',decide);expect(w.db.users.has('ana')).toBe(false);expect(closed).toBe(1);expect(attempts).toBe(2);
  });
  it('se a pessoa pediu para apagar, a conta desaparece', async () => { const w = await setup('apagar'); w.pass(1000); await w.as('rui', 'askMemorial', { who: 'ana', note: 'Morreu ontem, lamento.' }); const [ask] = await w.as('zex', 'getMemorials', undefined); await w.as('zex', 'decideMemorial', { id: ask!.id, on: true, answer: 'Os nossos sentimentos.' }); expect(w.db.users.has('ana')).toBe(false); expect(w.db.posts.size).toBe(0); });
});


describe('conservação independente das notificações', () => {
  it('limpa dados vencidos antes das nove e preserva os recentes; volta a limpar no ciclo seguinte', () => {
    const w=world(), now=new Date(2026,11,2,2).getTime(), D=864e5, x={...w.ctx('sistema'),now};
    const n=(id:string,at:number)=>({id,user:'ana',kind:'gosto' as const,who:[],key:id,at,read:false,href:'/'});
    w.db.notices.put(n('old',now-91*D));w.db.notices.put(n('recent',now-89*D));
    w.db.views.put({id:'oldview',user:'ana',post:'p',at:now-61*D,ms:100});w.db.views.put({id:'recentview',user:'ana',post:'p',at:now-59*D,ms:100});
    tick(x);expect(w.db.notices.has('old')).toBe(false);expect(w.db.notices.has('recent')).toBe(true);expect(w.db.views.has('oldview')).toBe(false);expect(w.db.views.has('recentview')).toBe(true);
    w.db.notices.put(n('old2',now-100*D));tick({...x,now:now+3600001});expect(w.db.notices.has('old2')).toBe(false);expect(w.db.notices.has('recent')).toBe(true);
  });
});

describe('Largo · regras de convívio',()=>{
  it('um convite não dá acesso, nem à última mensagem do mesmo milissegundo',async()=>{
    const w=world();
    await w.befriend('ana','rui');
    const {id}=await w.as('ana','createChat',{name:'Festa',people:['rui']});
    await w.as('ana','sendMessage',{chat:id,text:'antes'});
    await expect(w.as('rui','getMessages',{chat:id})).rejects.toThrow();
    await w.as('rui','answerGroupChat',{id,on:true});
    await w.as('ana','sendMessage',{chat:id,text:'depois'});
    expect((await w.as('rui','getMessages',{chat:id})).items.map(m=>m.text)).toEqual(['depois']);
    await w.as('ana','updateChat',{id,slow:true,expires:T0+60000});
    await expect(w.as('ana','sendMessage',{chat:id,text:'outra'})).rejects.toThrow(/lento/);
    w.pass(61000);
    await expect(w.as('rui','getChat',{id})).rejects.toThrow();
    expect(await w.as('rui','getChats',undefined)).toEqual([]);
  });
  it('aos 17 anos não há reprodução automática, recibos nem contagens',async()=>{
    const w=world();w.add('bia','2009-01-02');
    const me=await w.as('bia','getMe',undefined);
    expect(me).toMatchObject({minor:true,settings:{autoplay:false,lidas:false,esconderGostos:true,privado:true}});
    const {id}=await w.as('ana','publish',{...text,text:'Olá'});
    expect((await w.as('bia','getPost',{id})).likes).toBeNull();
    await expect(w.as('bia','getReactors',{id})).rejects.toThrow();
    expect((await w.as('bia','getFeed',{scope:'paraTi'})).items).toHaveLength(0);
  });
  it('o último lugar inclui o acompanhante e a morada não chega à fila de espera',async()=>{
    const w=world();
    const {id}=await w.as('ana','saveEvent',{name:'Passeio',about:'',place:'Porta 3',at:T0+2*86400000,audience:'publico',tone:1,seats:2});
    await w.as('ana','tripOptions',{id,guest:true,solo:false,ride:''});
    expect(await w.as('rui','rsvp',{id,state:'vou'})).toEqual({state:'espera'});
    expect(await w.as('rui','getEvent',{id})).toMatchObject({place:'',free:0,going:2});
    await w.as('ana','tripOptions',{id,guest:false,solo:false,ride:''});
    expect(await w.as('rui','getEvent',{id})).toMatchObject({mine:'vou',place:'Porta 3'});
  });
  it('esconde as contagens durante uma hora e impede comentários tardios de desconhecidos',async()=>{
    const w=world(),p=await w.as('ana','publish',{...text,text:'Café?'});
    const {id}=await w.as('rui','comment',{post:p.id,text:'Sim'});
    await w.as('ana','react',{id,kind:'gosto'});
    const rows=()=>w.as('eva','getComments',{post:p.id});
    expect((await rows())[0]?.likes).toBe(0);
    await expect(w.as('eva','getReactors',{id})).rejects.toThrow();
    w.pass(3600000);
    expect((await rows())[0]?.likes).toBe(1);
    w.pass(31*86400000);
    await expect(w.as('eva','comment',{post:p.id,text:'Ainda dá?'})).rejects.toThrow();
  });
  it('as respostas de entrada só ficam visíveis para quem modera',async()=>{
    const w=world();
    const {id}=await w.as('ana','createGroup',{name:'Passeios',topic:'',about:'',tone:1,privacy:'publico',askJoin:false,askPost:false,rules:[],question:'Porquê?',excluded:'ruído'});
    await expect(w.as('rui','joinGroup',{id})).rejects.toThrow();
    await w.as('rui','joinGroup',{id,answer:'Caminhar'});
    expect((await w.as('ana','getMembers',{id})).some(m=>m.answer==='Caminhar')).toBe(true);
    expect((await w.as('eva','getMembers',{id})).some(m=>m.answer)).toBe(false);
    await w.as('ana','setMember',{id,who:'rui',do:'aceitar'});
    await expect(w.as('rui','publish',{...text,text:'Ruido!',group:id})).rejects.toThrow(/expressão/);
  });
  it('um aviso de direto caduca no fim e um gosto espera pela hora escolhida',async()=>{
    const w=world();
    await w.befriend('ana','rui');
    await w.as('ana','updateSettings',{resumoHora:13});
    const {id}=await w.as('ana','publish',{...text,text:'Passeio'});
    await w.as('rui','react',{id,kind:'gosto'});
    const likes=async()=> (await w.as('ana','getNotices',undefined)).filter(n=>n.kind==='gosto');
    expect(await likes()).toHaveLength(0);
    w.pass(3600001);
    expect(await likes()).toHaveLength(1);
    const room=await w.as('rui','startRoom',{kind:'direto',video:false,peer:'teste'});
    const live=async()=> (await w.as('ana','getNotices',undefined)).filter(n=>n.kind==='direto');
    expect(await live()).toHaveLength(1);
    w.db.rooms.patch(room.id,{ended:T0+3600002});
    expect(await live()).toHaveLength(0);
  });
});

it('a exportação de mensagens não revela guardados, vistos, escolhas nem respostas privadas de terceiros',async()=>{
 const w=world();await w.befriend('ana','rui');const {id}=await w.as('ana','openChat',{who:'rui'}),m=await w.as('ana','sendMessage',{chat:id,text:'Texto próprio'});
 w.db.messages.patch(m.id,{opened:['ana','rui'],openedAt:{ana:T0,rui:T0+1000},hiddenFor:['rui'],starred:['ana','rui'],plan:{at:T0+864e5,video:false,title:'Plano',going:['ana','rui'],not:['eva']},game:{kind:'ppt',players:['ana','rui'],turn:1,board:'',picks:[0,2],rounds:[[1,2]]}});
 const data=await w.as('ana','exportData',{parts:['conversas']}),row=data.mensagens?.find(m=>m.text==='Texto próprio');
 expect(row).toMatchObject({text:'Texto próprio',opened:['ana'],openedAt:{ana:T0},hiddenFor:[],starred:['ana'],plan:{going:['ana'],not:[]},game:{pick:0,rounds:[1]}});
 expect(JSON.stringify(row)).not.toMatch(/"rui"|"eva"|"picks"|"players"/);expect(row?.openedAt).not.toHaveProperty('rui');
});

it('agendamentos anteriores sem aceitação não publicam nem são enviados ao aceitar termos',async()=>{
  const w=world();await w.befriend('ana','rui');const chat=(await w.as('ana','openChat',{who:'rui'})).id;
  const p=await w.as('ana','publish',{...text,text:'Agendamento sintético',at:T0+3600000});
  const m=await w.as('ana','sendMessage',{chat,text:'Mensagem sintética agendada',at:T0+3600000});
  w.ctx('ana').env.requireTermsForUgc=true;
  w.pass(3600001);
  expect(w.db.posts.get(p.id)?.status).toBe('rascunho');expect(w.db.messages.get(m.id)?.termsHold).toBe(true);
  // O predicado do escalonador anterior não considera uma mensagem retida como vencida.
  expect(w.db.messages.get(m.id)!.due!).toBeGreaterThan(T0+3600001);
  const {TERMS}=await import('./terms');
  await w.as('ana','acceptTerms',{version:TERMS,accepted:true});w.pass(60_000);
  expect(w.db.posts.get(p.id)?.status).toBe('rascunho');expect(w.db.messages.get(m.id)?.due).toBeDefined();
  await w.as('ana','moveScheduled',{id:m.id});expect(w.db.messages.get(m.id)?.due).toBeUndefined();
});

it('exceções sem termos só permitem operações protetoras, leitura ou metadados pessoais, sem publicação lateral',async()=>{
  const w=world();await w.befriend('ana','rui');
  const post=await w.as('ana','publish',{...text,text:'Antes'});
  const chat=(await w.as('ana','openChat',{who:'rui'})).id;
  const secret=(await w.as('ana','openChat',{who:'rui',secret:true})).id;
  w.ctx('ana').env.requireTermsForUgc=true;
  const {permittedWithoutTerms}=await import('./termsGate');
  const x=w.ctx('ana');
  expect(permittedWithoutTerms(x,'setLink',{kind:'silencia',on:true})).toBe(true);
  expect(permittedWithoutTerms(x,'setLink',{kind:'proximo',on:true})).toBe(false);
  expect(permittedWithoutTerms(x,'setLink',{kind:'proximo',on:false})).toBe(true);
  expect(permittedWithoutTerms(x,'editPost',{id:post.id,audience:'amigos'})).toBe(true);
  expect(permittedWithoutTerms(x,'editPost',{id:post.id,text:'novo'})).toBe(false);
  expect(permittedWithoutTerms(x,'updateProfile',{bio:''})).toBe(true);
  expect(permittedWithoutTerms(x,'updateProfile',{bio:'nova bio'})).toBe(false);
  expect(permittedWithoutTerms(x,'manyMessages',{do:'repor'})).toBe(true);
  expect(permittedWithoutTerms(x,'setChat',{nick:'apelido privado'})).toBe(true);
  expect(permittedWithoutTerms(x,'ask',{q:'pesquisa local'})).toBe(true);
  expect(permittedWithoutTerms(x,'assist',{text:'texto local'})).toBe(true);
  expect(permittedWithoutTerms(x,'agreeRules',{id:'comunidade'})).toBe(true);
  w.db.users.patch('ana',{role:'admin'});
  expect(permittedWithoutTerms({...x,staffScope:'ana'},'setNotice',{})).toBe(true);
  expect(permittedWithoutTerms({...x,staffScope:'ana'},'publish',{})).toBe(false);
  expect(permittedWithoutTerms({...x,staffScope:'ana'},'novaRotaNaoClassificada',{})).toBe(false);
  await w.as('ana','setChat',{id:chat,nick:'Só para mim'});
  await expect(w.as('ana','putKey',{id:secret,key:'texto arbitrário indevido'})).rejects.toThrow(/Chave pública inválida/);
  expect(w.db.chatMembers.get(secret+':ana')?.keys).toBeUndefined();
  await w.as('ana','editPost',{id:post.id,audience:'amigos'});
  await expect(w.as('ana','editPost',{id:post.id,audience:'publico'})).rejects.toThrow(/aceita/);
  await expect(w.as('ana','setLink',{who:'rui',kind:'proximo',on:true})).rejects.toThrow(/aceita/);
});

describe('sugestões de respostas locais em contexto sensível', () => {
  it.each(['Quero morrer.', 'Não aguento mais?', 'Fazem-me bullying.', 'Estou de luto.'])('não sugere concordância perante %s', async (message) => {
    const w=world(), calls: string[]=[];
    const x=w.ctx('ana'); x.env.ai=async (_system, prompt)=>{calls.push(prompt);return 'resposta externa';};
    expect(await w.as('ana','assist',{do:'responder',text:message})).toEqual({ai:false,text:'',options:[]});
    expect(calls).toEqual([]);
  });
  it('mantém sugestões em mensagens banais', async()=>{
    const w=world();
    expect((await w.as('ana','assist',{do:'responder',text:'Jantamos amanhã?'})).options).toContain('Sim, conta comigo');
  });
  it('protege conversas sem ocultar a mensagem ou criar uma nova denúncia', async()=>{
    const w=world();await w.befriend('ana','rui');
    const {id}=await w.as('ana','openChat',{who:'rui'});
    await w.as('rui','sendMessage',{chat:id,text:'Estou de luto.'});
    const notices=w.db.notices.size,reports=w.db.reports.size;
    expect((await w.as('ana','assist',{do:'responder',chat:id})).options).toEqual([]);
    expect(w.db.messages.by('chat',id).some(m=>m.text==='Estou de luto.')).toBe(true);
    expect(w.db.notices.size).toBe(notices);expect(w.db.reports.size).toBe(reports);
  });
  it('não sugere uma resposta se ainda ninguém respondeu na conversa', async()=>{
    const w=world();await w.befriend('ana','rui');
    const {id}=await w.as('ana','openChat',{who:'rui'});
    await w.as('ana','sendMessage',{chat:id,text:'Olá, tudo bem?'});
    expect((await w.as('ana','assist',{do:'responder',chat:id})).options).toEqual([]);
  });
});

it('a revisão mostra a versão anterior apenas à própria conta e a aceitação é idempotente por versão',async()=>{
 const w=world(), {TERMS}=await import('./terms');
 const prior='2026-12-27.f69ab59ce7fe9a21';
 w.db.users.patch('ana',{termsAccepted:{v:prior,at:T0-1000}});
 w.ctx('ana').env.requireTermsForUgc=true;
 const pending=await w.as('ana','getMe',undefined);
 expect(pending.pendingTerms).toBe(TERMS);expect(pending.previousTermsVersion).toBe(prior);
 expect((await w.as('rui','getMe',undefined)).previousTermsVersion).not.toBe(prior);
 await w.as('ana','acceptTerms',{version:TERMS,accepted:true});
 const saved=w.db.users.get('ana')!.termsAccepted;
 expect(saved?.v).toBe(TERMS);
 expect((await w.as('ana','getMe',undefined)).pendingTerms).toBeUndefined();
 expect((await w.as('ana','getMe',undefined)).previousTermsVersion).toBeUndefined();
 w.pass(1000);await w.as('ana','acceptTerms',{version:TERMS,accepted:true});
 expect(w.db.users.get('ana')!.termsAccepted).toEqual(saved);
 await expect(w.as('ana','acceptTerms',{version:prior,accepted:true})).rejects.toThrow();
});
