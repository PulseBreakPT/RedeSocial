import { expect, it } from 'vitest';
import { createDb } from './store';
import { createUser } from './people';
import { canReadMedia } from './mediaAccess';
import { call } from './index';
import { face, type Ctx, type Env } from './ctx';

function fixture() {
  const db = createDb(), now = Date.UTC(2026, 11, 25);
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: () => {} };
  const ctx = (me: string, delta = 0): Ctx => ({ db, env, me, now: now + delta });
  for (const id of ['ana', 'rui', 'eva', 'mod']) createUser(ctx(''), { name: id, handle: id, birth: '1990-05-05', id });
  db.users.patch('mod', { role: 'admin' });
  const image = (id: string) => { db.media.put({ id, owner: 'ana', kind: 'foto', mime: 'image/png', name: id+'.png', size: 99, at: now }); return { id, kind: 'foto' as const }; };
  const see = (who: string, id: string, delta = 0) => canReadMedia({ ...ctx(who, delta), staffScope: who === 'mod' ? who : undefined }, id);
  return { db, now, ctx, image, see };
}

it('indexes every reference and updates on replacement or removal', () => {
  const f = fixture();
  f.db.users.patch('ana', { photo: f.image('avatar').id });
  expect(f.see('rui','avatar')).toBe(true);
  f.db.users.patch('ana', { photo: f.image('newavatar').id });
  expect(f.see('rui','avatar')).toBe(false);
  expect(f.see('rui','newavatar')).toBe(true);
  expect(f.see('ana','avatar')).toBe(true);
});

it('protects profile and cover images of minors and unknown ages across views and raw media, even with other references',async()=>{
  const f=fixture(),avatar=f.image('protected-avatar'),cover=f.image('protected-cover');
  f.db.users.patch('ana',{photo:avatar.id,cover:cover.id});
  expect(f.see('rui',avatar.id)).toBe(true);
  await call(f.ctx('ana'),'setFriend',{who:'eva',on:true});await call(f.ctx('eva'),'setFriend',{who:'ana',on:true});
  // Uma referência histórica noutra superfície não abre a fotografia reservada.
  f.db.albums.put({id:'another',user:'ana',name:'Histórico',with:['rui'],photos:[{media:avatar,by:'ana',at:f.now}],at:f.now,last:f.now});
  for(const birth of ['2012-01-01','']) {
    f.db.users.patch('ana',{birth});
    const p=await call(f.ctx('rui'),'getProfile',{who:'ana'}) as object;
    expect(p).not.toHaveProperty('photo');expect(p).not.toHaveProperty('cover');
    expect(face(f.ctx('rui'),f.db.users.get('ana')!)).not.toHaveProperty('photo');
    const list=await call(f.ctx('rui'),'search',{q:'ana'}) as {people:object[]};
    expect(list.people[0]).not.toHaveProperty('photo');
    for(const id of [avatar.id,cover.id]) {expect(f.see('rui',id)).toBe(false);expect(f.see('mod',id)).toBe(false);expect(f.see('eva',id)).toBe(true);expect(f.see('ana',id)).toBe(true);}
  }
  await call(f.ctx('eva'),'setFriend',{who:'ana',on:false});
  expect(f.see('eva',avatar.id)).toBe(false);
  f.db.users.patch('ana',{birth:'1990-05-05'});
  expect(f.see('rui',avatar.id)).toBe(true);
});
it('limits albums and sealed capsules to participants, revoking immediately', () => {
  const f = fixture(), album = f.image('album'), sealed = f.image('sealed');
  f.db.albums.put({ id: 'a', user: 'ana', name: 'Private', with: ['rui'], photos: [{ media: album, by: 'ana', at: f.now }], at: f.now, last: f.now });
  expect(f.see('rui', album.id)).toBe(true);
  expect(f.see('eva', album.id)).toBe(false);
  expect(f.see('mod', album.id)).toBe(false);
  f.db.albums.patch('a', { with: [] });
  expect(f.see('rui', album.id)).toBe(false);
  f.db.capsules.put({ id: 'c', user: 'ana', title: 'Private', with: ['rui'], open: f.now+1000, at: f.now, parts: [{ id:'part', by:'ana', text:'Test', media:[sealed], at:f.now }] });
  expect(f.see('ana', sealed.id)).toBe(false);
  expect(f.see('rui', sealed.id)).toBe(false);
  expect(f.see('rui', sealed.id, 1001)).toBe(true);
  expect(f.see('ana', sealed.id, 1001)).toBe(true);
  expect(f.see('eva', sealed.id, 1001)).toBe(false);
  expect(f.see('mod', sealed.id, 1001)).toBe(false);
});

it('authorizes private story once only within its lease; never grants staff a raw-media bypass', async () => {
  const f = fixture(), media = f.image('story');
  f.db.stories.put({ id: 's', author: 'ana', at: f.now, until: f.now+100_000, text: '', tone: 1, media, stickers: [], audience: 'publico', once: true });
  expect(f.see('rui', media.id)).toBe(false);
  await call(f.ctx('rui'), 'viewStory', { id: 's' });
  expect(f.see('rui', media.id)).toBe(true);
  expect(f.see('mod', media.id)).toBe(false);
  expect(f.see('rui', media.id, 60_001)).toBe(false);
  await expect(call(f.ctx('rui', 60_001), 'viewStory', { id:'s' })).rejects.toThrow();
  f.db.highlights.put({ id:'h', user:'ana', name:'H', stories:['s'], at:f.now });
  expect(f.see('rui',media.id,100_001)).toBe(false);
  await expect(call(f.ctx('rui'), 'getHighlight', { id:'h' })).rejects.toThrow();
});

it('keeps secret community artwork and invite-link recordings private', () => {
  const f = fixture(), art = f.image('cover'), recording = f.image('record');
  f.db.groups.put({ id: 'g', name: 'Private', about:'', rules:[], topic:'', tone:1, privacy:'secreto', askJoin:true, askPost:false, crowd:2, at:f.now, roles:[], cover:art.id });
  f.db.members.put({ id:'g:rui', group:'g', user:'rui', state:'membro', role:'membro', at:f.now });
  expect(f.see('rui',art.id)).toBe(true);
  expect(f.see('eva',art.id)).toBe(false);
  expect(f.see('mod',art.id)).toBe(false);
  f.db.members.patch('g:rui',{state:'banido'});
  expect(f.see('rui',art.id)).toBe(false);
  f.db.callLinks.put({id:'unknown',user:'ana',title:'Private',video:true,at:f.now});
  f.db.rooms.put({id:'r',kind:'chamada',host:'ana',title:'Private',video:true,audience:'publico',at:f.now-10,ended:f.now,record:recording,link:'unknown',peak:2,hearts:0});
  expect(f.see('ana',recording.id)).toBe(true);
  expect(f.see('rui',recording.id)).toBe(false);
  expect(f.see('mod',recording.id)).toBe(false);
  f.db.callLinks.del('unknown'); expect(f.see('ana',recording.id)).toBe(false);
});

it('suspende gravação de diretos sem consentimento verificável e limita repetições antigas ao titular',async()=>{
 const f=fixture(),run=(who:string,op:string,input:unknown)=>call(f.ctx(who),op,input);
 const room=await run('ana','startRoom',{kind:'direto',audience:'publico',video:true,peer:'pa'}) as {id:string};await run('rui','joinRoom',{id:room.id,peer:'pr'});
 await expect(run('ana','setTaping',{id:room.id,on:true})).rejects.toThrow(/indisponível/);
 const file=f.image('legacy');await expect(run('ana','saveRecord',{id:room.id,media:file})).rejects.toThrow(/indisponível/);expect(f.db.rooms.get(room.id)?.record).toBeUndefined();
 await run('ana','closeRoom',{id:room.id});f.db.rooms.patch(room.id,{record:file});
 expect(f.see('rui',file.id)).toBe(false);expect(f.see('ana',file.id)).toBe(true);expect(await run('rui','getReplays',undefined)).toEqual([]);await expect(run('rui','getRoom',{id:room.id})).rejects.toThrow();
 expect((await run('ana','getReplays',undefined) as unknown[])).toHaveLength(1);await run('ana','deleteRecord',{id:room.id});expect(f.db.media.has(file.id)).toBe(false);
});
it('não deixa o dono nem outro objeto público contornar a autorização atual de uma gravação antiga',async()=>{
 const f=fixture(),run=(who:string,op:string,input:unknown)=>call(f.ctx(who),op,input),file=f.image('legacy-shared');
 await run('ana','publish',{text:'Antes da gravação',audience:'publico',media:[file]});expect(f.see('rui',file.id)).toBe(true);
 f.db.callLinks.put({id:'call-1',user:'ana',title:'Ligação',video:true,at:f.now,until:f.now+1000});
 f.db.rooms.put({id:'r',kind:'chamada',host:'ana',title:'Privado',video:true,audience:'publico',at:f.now-10,ended:f.now,record:file,link:'call-1',peak:2,hearts:0});
 expect(f.see('rui',file.id)).toBe(false);expect(f.see('ana',file.id)).toBe(true);expect(f.see('ana',file.id,1001)).toBe(false);
 await expect(run('ana','publish',{text:'Repartilhar gravação',audience:'publico',media:[file]})).rejects.toMatchObject({code:'proibido'});
 f.db.callLinks.del('call-1');expect(f.see('ana',file.id)).toBe(false);
 await run('ana','deleteRecord',{id:'r'});expect(f.db.media.has(file.id)).toBe(false);
});
it('bounds opaque encrypted attachments to the original message and never leaks them in clear metadata',async()=>{
 const f=fixture(),run=(who:string,op:string,input:unknown)=>call(f.ctx(who),op,input);
 await run('ana','setFriend',{who:'rui',on:true}); await run('rui','setFriend',{who:'ana',on:true});
 const {id:chat}=await run('ana','openChat',{who:'rui',secret:true}) as {id:string};
 const file=(id:string)=>{f.db.media.put({id,owner:'ana',kind:'ficheiro',mime:'application/octet-stream',name:'cifrado.bin',size:44,at:f.now});return{id,kind:'ficheiro'};};
 const a=file('secret-new'),b=file('secret-old');expect(f.see('rui',a.id)).toBe(false);
 const msg=await run('ana','sendMessage',{chat,text:'',cipher:'AAAA',media:[a],actor:'ana'}) as {id:string;media:unknown[];encryptedAttachmentLinked:boolean};expect(msg.media).toEqual([]);expect(msg.encryptedAttachmentLinked).toBe(true);expect(f.see('rui',a.id)).toBe(true);expect(f.see('eva',a.id)).toBe(false);expect(f.see('mod',a.id)).toBe(false);
 await expect(run('rui','sendMessage',{chat,text:'',cipher:'AAAA',actor:'ana'})).rejects.toMatchObject({code:'proibido'});
 await expect(run('ana','sendMessage',{chat,text:'clear',cipher:'AAAA'})).rejects.toMatchObject({code:'proibido'});
 const old=await run('ana','sendMessage',{chat,text:'',cipher:'BBBB'}) as {id:string};expect(f.see('rui',b.id)).toBe(false);await expect(run('rui','bindSecretAttachment',{message:old.id,file:b.id})).rejects.toMatchObject({code:'proibido'});
 await run('ana','bindSecretAttachment',{message:old.id,file:b.id});expect(f.see('rui',b.id)).toBe(true);await expect(run('ana','bindSecretAttachment',{message:old.id,file:a.id})).rejects.toMatchObject({code:'conflito'});
});

it('revoga também o álbum e os anexos da conversa do encontro quando muda a autorização atual',async()=>{
 const f=fixture(),run=(who:string,op:string,input:unknown)=>call(f.ctx(who),op,input);
 const {id}=await run('ana','saveEvent',{name:'Encontro teste',about:'',at:f.now+864e5,place:'Local teste',audience:'publico',tone:0}) as {id:string};
 for(const u of ['rui','eva'])await run(u,'rsvp',{id,state:'vou'});
 const c=await run('ana','eventChat',{id}) as {id:string};for(const u of ['rui','eva'])await run(u,'eventChat',{id});
 const photo=f.image('album-evento'),attach=f.image('anexo-evento');
 f.db.events.patch(id,{photos:[{media:photo,by:'ana',at:f.now}],at:f.now-1000});
 await run('ana','sendMessage',{chat:c.id,text:'Foto',media:[attach]});
 expect(f.see('rui',photo.id)).toBe(true);expect(f.see('rui',attach.id)).toBe(true);expect(f.see('eva',photo.id)).toBe(true);expect(f.see('mod',photo.id)).toBe(false);
 await run('ana','block',{who:'rui',on:true});
 expect(f.see('rui',photo.id)).toBe(false);expect(f.see('rui',attach.id)).toBe(false);
 await expect(run('rui','getChat',{id:c.id})).rejects.toThrow();
 expect((await run('rui','getEvent',{id}) as {photos:unknown[]}).photos).toEqual([]);
 f.db.users.patch('eva',{birth:'2012-06-01'});f.ctx('ana').env.requireGuardianVerification=true;
 expect(f.see('eva',photo.id)).toBe(false);expect(f.see('eva',attach.id)).toBe(false);
 expect((await run('eva','getEvent',{id}) as {photos:unknown[]}).photos).toEqual([]);
 await expect(run('eva','getChat',{id:c.id})).rejects.toThrow();expect(f.see('ana',photo.id)).toBe(true);
 f.db.users.patch('eva',{birth:'1990-05-05'});
 expect(f.see('eva',photo.id)).toBe(true);
 f.db.events.patch(id,{at:f.now+864e5});expect(f.see('eva',photo.id)).toBe(false);
 f.db.events.patch(id,{at:f.now-1000,cancelled:true});expect(f.see('eva',photo.id)).toBe(false);
});

it('revoga capa de comunidade secreta quando a origem ou preferência do convite deixa de permitir acesso',async()=>{
 const f=fixture(),run=(who:string,op:string,input:unknown)=>call(f.ctx(who),op,input),cover=f.image('cover-invite');
 await run('ana','setFriend',{who:'rui',on:true});await run('rui','setFriend',{who:'ana',on:true});
 const {id}=await run('ana','createGroup',{name:'Grupo secreto',about:'',topic:'teste',privacy:'secreto',rules:[],askJoin:true,askPost:false,tone:1,cover:cover.id}) as {id:string};
 await run('ana','inviteToGroup',{id,who:['rui']});expect(f.see('rui',cover.id)).toBe(true);
 f.db.users.patch('rui',{settings:{...f.db.users.get('rui')!.settings,convites:'ninguem'}});
 expect(f.see('rui',cover.id)).toBe(false);
 f.db.users.patch('rui',{settings:{...f.db.users.get('rui')!.settings,convites:'amigos'}});
 expect(f.see('rui',cover.id)).toBe(true);expect(f.see('rui',cover.id,30*864e5)).toBe(false);f.db.members.patch(id+':rui',{by:undefined});expect(f.see('rui',cover.id)).toBe(false);
 await run('ana','inviteToGroup',{id,who:['rui']});expect(f.see('rui',cover.id)).toBe(true);f.db.members.patch(id+':ana',{state:'banido'});expect(f.see('rui',cover.id)).toBe(false);
});
