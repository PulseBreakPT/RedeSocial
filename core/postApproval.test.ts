import { expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';

it('a aprovação de uma publicação pendente revalida o autor, a comunidade e todo o fio', async()=>{
 const db=createDb(),now=Date.UTC(2026,11,1,12),env:Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:(_,fn)=>fn()};
 const ctx=(me:string):Ctx=>({db,env,me,now});
 const as=<K extends OpName>(me:string,name:K,input:In<K>)=>call(ctx(me),name,input) as Promise<Out<K>>;
 for(const id of ['ana','rui'])createUser(ctx(''),{id,handle:id,name:id,birth:'1990-05-05'});
 const {id}=await as('ana','createGroup',{name:'Clube',about:'',topic:'',privacy:'publico',rules:[],askJoin:false,askPost:true,tone:1});
 await as('rui','joinGroup',{id});
 const p=await as('rui','publish',{text:'Pendente',audience:'publico',media:[],group:id,more:[{text:'Fio',media:[]}]});
 const child=db.posts.by('author','rui').find(k=>k.chain)!;
 await expect(as('ana','setPost',{id:child.id,do:'aprovar'})).rejects.toThrow();
 for(const patch of [{birth:'2026-02-31'},{birth:'1990-05-05',status:'suspensa' as const,until:now+3600000},{status:'desativada' as const}]){
  db.users.patch('rui',patch);
  await expect(as('ana','setPost',{id:p.id,do:'aprovar'})).rejects.toThrow();
  expect(db.posts.by('author','rui').every(k=>k.status==='pendente')).toBe(true);
 }
 db.users.patch('rui',{status:'ativa',until:undefined});
 db.groups.patch(id,{rules:['Respeita as pessoas']});
 await expect(as('ana','setPost',{id:p.id,do:'aprovar'})).rejects.toThrow();
 await as('rui','agreeRules',{id});
 await as('ana','setMember',{id,who:'rui',do:'banir'});
 await expect(as('ana','setPost',{id:p.id,do:'aprovar'})).rejects.toThrow();
 // An existing eligible membership can be restored by a legitimate moderator; simulate the restored row.
 db.members.patch(id+':rui',{state:'membro'});
 await as('ana','setPost',{id:p.id,do:'aprovar'});
 expect(db.posts.by('author','rui').every(k=>k.status==='publicado')).toBe(true);
});
