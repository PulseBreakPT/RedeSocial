import {expect,it} from 'vitest';
import {call,type In,type OpName,type Out} from './index';
import {edgeId,groupAssociationVisible,type Ctx,type Env} from './ctx';
import {createUser} from './people';
import {createDb} from './store';
function setup(){
 const db=createDb();let now=Date.UTC(2026,11,1,12);
 const env:Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:(_,fn)=>fn()};
 const ctx=(me:string):Ctx=>({db,env,me,now});
 const as=<K extends OpName>(me:string,name:K,input:In<K>)=>call(ctx(me),name,input) as Promise<Out<K>>;
 for(const id of ['ana','rui','eva','gil'])createUser(ctx(''),{id,handle:id,name:id,birth:'1990-05-05'});
 const friend=async(a:string,b:string)=>{await as(a,'setFriend',{who:b,on:true});await as(b,'setFriend',{who:a,on:true});};
 return {db,as,ctx,friend,pass:(ms=1000)=>now+=ms};
}
it('um pedido de mensagem não revela amigos em comum reservados',async()=>{
 const w=setup();await w.friend('ana','rui');await w.friend('eva','rui');
 const ch=await w.as('eva','openChat',{who:'ana'});await w.as('eva','sendMessage',{chat:ch.id,text:'Olá'});
 expect((await w.as('ana','getChat',{id:ch.id})).meet?.mutual).toBe(1);
 await w.as('rui','updateSettings',{verAmigos:'ninguem'});
 expect((await w.as('ana','getChat',{id:ch.id})).meet).toMatchObject({mutual:0,friends:[]});
});
it('medalhas não revelam comunidades privadas nem reações a publicações ocultas',async()=>{
 const w=setup();const g=await w.as('ana','createGroup',{name:'Reservada',about:'',topic:'',privacy:'privado',rules:[],askJoin:true,askPost:false,tone:1});
 expect((await w.as('rui','getProfile',{who:'ana'})).badges.some(b=>b.id==='cuida')).toBe(false);
 expect((await w.as('ana','getProfile',{who:'ana'})).badges.some(b=>b.id==='cuida')).toBe(true);
 const p=await w.as('ana','publish',{text:'Reservada',audience:'eu',media:[]});
 for(let i=0;i<100;i++){const id='sintetico'+i;w.db.users.put({...w.db.users.get('rui')!,id,handle:id});w.db.reactions.put({id:p.id+':'+id,user:id,target:p.id,kind:'gosto',at:1});}
 expect((await w.as('rui','getProfile',{who:'ana'})).badges.some(b=>b.id==='cem')).toBe(false);
 expect((await w.as('ana','getProfile',{who:'ana'})).badges.some(b=>b.id==='cem')).toBe(true);
 expect(w.db.groups.has(g.id)).toBe(true);
});
it('história entre amigos não recupera contagens de mensagens ocultadas ou limpas',async()=>{
 const w=setup();await w.friend('ana','rui');const c=await w.as('ana','openChat',{who:'rui'});w.pass();
 const m=await w.as('rui','sendMessage',{chat:c.id,text:'Olá'});expect((await w.as('ana','getUs',{who:'rui'})).messages).toBe(1);
 await w.as('ana','deleteMessage',{id:m.id,all:false});expect((await w.as('ana','getUs',{who:'rui'})).messages).toBe(0);
 w.pass();await w.as('rui','sendMessage',{chat:c.id,text:'Outra'});expect((await w.as('ana','getUs',{who:'rui'})).messages).toBe(1);
 await w.as('ana','setChat',{id:c.id,clear:true});expect((await w.as('ana','getUs',{who:'rui'})).messages).toBe(0);
 expect((await w.as('rui','getUs',{who:'ana'})).messages).toBe(2);
});
it('história entre amigos não recupera o texto de comentários ocultados por quem publicou',async()=>{
 const w=setup();await w.friend('ana','rui');
 const p=await w.as('eva','publish',{text:'Publicação',audience:'publico',media:[]});
 const c=await w.as('rui','comment',{post:p.id,text:'Comentário reservado'});
 await w.as('ana','react',{id:c.id,kind:'gosto'});
 expect((await w.as('ana','getUs',{who:'rui'})).moments.some(m=>m.text==='Comentário reservado')).toBe(true);
 await w.as('eva','setComment',{id:c.id,hidden:true});
 expect((await w.as('ana','getUs',{who:'rui'})).moments.some(m=>m.text==='Comentário reservado')).toBe(false);
});

it('novos seguidores respeitam a idade efetiva e a amizade mútua, sem criar avisos inválidos',async()=>{
 const w=setup();await w.friend('ana','rui');
 await w.as('eva','follow',{who:'ana',on:true});
 w.db.users.patch('ana',{birth:'2012-01-01',settings:{...w.db.users.get('ana')!.settings,privado:false}});
 await expect(w.as('gil','follow',{who:'ana',on:true})).rejects.toThrow(/privado/);
 expect(w.db.edges.has(edgeId('segue','gil','ana'))).toBe(false);
 expect(w.db.notices.by('user','ana').filter(n=>n.kind==='seguidor')).toHaveLength(1);
 await w.as('rui','follow',{who:'ana',on:true});
 expect(w.db.edges.has(edgeId('segue','rui','ana'))).toBe(true);
 w.db.users.patch('ana',{birth:'2026-02-31'});
 await expect(w.as('gil','follow',{who:'ana',on:true})).rejects.toThrow(/privado/);
 await w.as('eva','follow',{who:'ana',on:false});
 expect(w.db.edges.has(edgeId('segue','eva','ana'))).toBe(false);
 w.db.edges.del(edgeId('amigo','ana','rui'));
 await w.as('rui','follow',{who:'ana',on:false});
 await expect(w.as('rui','follow',{who:'ana',on:true})).rejects.toThrow(/privado/);
 w.db.users.patch('ana',{birth:'1990-05-05'});
 await w.as('gil','follow',{who:'ana',on:true});
 expect(w.db.edges.has(edgeId('segue','gil','ana'))).toBe(true);
});
it('associação protegida a comunidade exige amizade recíproca mesmo em dados legados',async()=>{
 const w=setup();await w.friend('ana','rui');
 const g=await w.as('ana','createGroup',{name:'Pública',about:'',topic:'',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
 w.db.users.patch('ana',{birth:'2012-01-01'});
 expect(groupAssociationVisible(w.ctx('rui'),w.db.groups.get(g.id),'ana')).toBe(true);
 w.db.edges.del(edgeId('amigo','ana','rui'));
 expect(groupAssociationVisible(w.ctx('rui'),w.db.groups.get(g.id),'ana')).toBe(false);
 expect(groupAssociationVisible(w.ctx('ana'),w.db.groups.get(g.id),'ana')).toBe(true);
});

it('as contas de cada reação a um comentário seguem quem as pode ver',async()=>{
 const w=setup();const p=await w.as('eva','publish',{text:'Publicação',audience:'publico',media:[]});
 const c=await w.as('rui','comment',{post:p.id,text:'Comentário fictício'});
 await w.as('ana','react',{id:c.id,kind:'adoro'});await w.as('eva','react',{id:c.id,kind:'gosto'});
 w.pass(61*60_000);
 const see=async(who:string)=>(await w.as(who,'getComments',{post:p.id})).find(k=>k.id===c.id)!;
 expect((await see('gil')).counts).toEqual({adoro:1,gosto:1});
 await w.as('gil','block',{who:'ana',on:true});
 expect(await see('gil')).toMatchObject({likes:1,counts:{gosto:1}});
 w.db.posts.patch(p.id,{hideCounts:true});
 expect((await see('gil')).counts).toBeUndefined();expect((await see('eva')).counts).toEqual({adoro:1,gosto:1});
});
