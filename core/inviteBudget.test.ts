import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';

const T0=Date.UTC(2026,11,15,12),H=3600000,DAY=24*H;
function world(total:number,mature=false){
 const db=createDb(),events:unknown[]=[];let now=T0;
 const env:Env={online:()=>false,emit:(to,e)=>events.push({to,e}),push:()=>{},dropMedia:()=>{},limits:true,after:()=>{}};
 const ctx=(me:string):Ctx=>({db,env,now,me}),as=<K extends OpName>(me:string,name:K,input:In<K>)=>call(ctx(me),name,input) as Promise<Out<K>>;
 const ids=Array.from({length:total},(_,i)=>'p'+String(i).padStart(3,'0'));
 for(const id of ['ana',...ids])createUser(ctx(''),{id,handle:id,name:'Pessoa Teste '+id,birth:'1990-05-05'});
 if(mature)db.users.patch('ana',{at:now-2*DAY});
 const friends=(id:string)=>{for(const [from,to] of [['ana',id],[id,'ana']] as const)db.edges.put({id:`amigo:${from}>${to}`,kind:'amigo',from,to,at:now});};
 return {db,as,ids,friends,events,advance:(ms:number)=>{now+=ms;}};
}
const group={name:'Comunidade de teste',about:'',topic:'',privacy:'publico' as const,rules:[],askJoin:false,askPost:false,tone:0};
describe('orçamento de novos convites',()=>{
 it('conta destinatários elegíveis, não chamadas: rejeita o lote inteiro antes de criar convites ou círculo',async()=>{
  const w=world(21),{id}=await w.as('ana','createGroup',group);
  const initial=[w.db.members.size,w.db.notices.size,w.events.length];
  await expect(w.as('ana','inviteToGroup',{id,who:w.ids})).rejects.toMatchObject({code:'limite'});
  expect([w.db.members.size,w.db.notices.size,w.events.length]).toEqual(initial);
  await w.as('ana','inviteToGroup',{id,who:[...w.ids.slice(0,19),w.ids[0]!]});
  expect(w.db.members.count('group','convidado:'+id)).toBe(19);
  const beforeRetry=[w.db.members.size,w.db.notices.size,w.events.length];
  await w.as('ana','inviteToGroup',{id,who:['inexistente',w.ids[0]!,w.ids[0]!]});
  expect([w.db.members.size,w.db.notices.size,w.events.length]).toEqual(beforeRetry);
  await w.as('ana','inviteToGroup',{id,who:[w.ids[19]!]});
  expect(w.db.members.count('group','convidado:'+id)).toBe(20);
  await expect(w.as('ana','inviteToGroup',{id,who:[w.ids[20]!]})).rejects.toMatchObject({code:'limite'});
  w.friends(w.ids[0]!);
  const beforeCircle=[w.db.groups.size,w.db.chats.size,w.db.members.size,w.db.notices.size,w.events.length];
  await expect(w.as('ana','createCircle',{name:'Círculo de teste',people:[w.ids[0]!]})).rejects.toMatchObject({code:'limite'});
  expect([w.db.groups.size,w.db.chats.size,w.db.members.size,w.db.notices.size,w.events.length]).toEqual(beforeCircle);
  w.advance(H+1);
  const made=await w.as('ana','createCircle',{name:'Círculo de teste',people:[w.ids[0]!]});
  expect(w.db.members.get(made.id+':'+w.ids[0])?.state).toBe('convidado');
 });
 it('conta convites de várias comunidades no mesmo orçamento de uma conta antiga',async()=>{
  const w=world(61,true),a=await w.as('ana','createGroup',group),b=await w.as('ana','createGroup',{...group,name:'Outra comunidade'});
  await w.as('ana','inviteToGroup',{id:a.id,who:w.ids.slice(0,50)});
  await expect(w.as('ana','inviteToGroup',{id:b.id,who:w.ids.slice(50)})).rejects.toMatchObject({code:'limite'});
  expect(w.db.members.count('group','convidado:'+b.id)).toBe(0);
  await w.as('ana','inviteToGroup',{id:b.id,who:w.ids.slice(50,60)});
  expect(w.db.members.count('group','convidado:'+a.id)+w.db.members.count('group','convidado:'+b.id)).toBe(60);
 });
 it('criação e adição a conversas partilham o orçamento e não deixam mensagens, membros ou convites parciais',async()=>{
  const w=world(86);w.ids.forEach(w.friends);
  const start=[w.db.chats.size,w.db.chatMembers.size,w.db.messages.size,w.events.length];
  await expect(w.as('ana','createChat',{name:'Conversa de teste',people:w.ids})).rejects.toMatchObject({code:'limite'});
  expect([w.db.chats.size,w.db.chatMembers.size,w.db.messages.size,w.events.length]).toEqual(start);
  const {id}=await w.as('ana','createChat',{name:'Conversa de teste',people:w.ids.slice(0,84)});
  expect(w.db.chats.get(id)?.invited).toHaveLength(84);
  await w.as('ana','addToChat',{id,people:[w.ids[0]!,w.ids[84]!,w.ids[84]!]});
  expect(w.db.chats.get(id)?.invited).toHaveLength(85);
  const full=[w.db.chats.size,w.db.chatMembers.size,w.db.messages.size,w.events.length];
  await w.as('ana','addToChat',{id,people:[w.ids[84]!,w.ids[84]!,'inexistente']});
  expect([w.db.chats.size,w.db.chatMembers.size,w.db.messages.size,w.events.length]).toEqual(full);
  await expect(w.as('ana','addToChat',{id,people:[w.ids[85]!]})).rejects.toMatchObject({code:'limite'});
  await expect(w.as('ana','createChat',{name:'Nova conversa',people:[w.ids[85]!]})).rejects.toMatchObject({code:'limite'});
  expect(w.db.chats.get(id)?.invited).toHaveLength(85);
  expect([w.db.chats.size,w.db.chatMembers.size,w.db.messages.size,w.events.length]).toEqual(full);
  w.advance(H+1);await w.as('ana','addToChat',{id,people:[w.ids[85]!]});
  expect(w.db.chats.get(id)?.invited).toHaveLength(86);
 });
});
