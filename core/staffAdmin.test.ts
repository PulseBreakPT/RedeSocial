import {describe,it,expect} from 'vitest';
import {call,type Ctx} from './index';
import {createDb} from './store';
import {createUser} from './people';
import type {Env} from './ctx';
const now=Date.UTC(2026,11,25), reason='Alteração autorizada e registada';
function world(){
 const db=createDb(), ended:string[]=[];
 const env:Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{},signOut:u=>{ended.push(u);return 1},access:()=>({two:true,sessions:1})};
 const ctx=(me:string,staffVerified?:boolean):Ctx=>({db,env,me,now,staffVerified});
 for(const id of ['ana','rui','eva','gil'])createUser(ctx(''),{id,handle:id,name:id,birth:'1990-01-01'});
 db.users.patch('ana',{role:'admin'});db.users.patch('eva',{role:'moderador'});
 const as=(me:string,name:string,input?:unknown)=>call(ctx(me),name,input);
 return {db,as,ctx,ended};
}
describe('cargos administrativos',()=>{
 it('bloqueia gestão de privilégios por contas comuns, moderação e pelo próprio administrador',async()=>{
  const {as,db}=world();
  for(const user of ['rui','eva']) await expect(as(user,'saveStaffRole',{name:'Auditor',permissions:['overview'],reason})).rejects.toMatchObject({code:'proibido'});
  await expect(as('ana','setStaffRoles',{who:'ana',roles:['preset-mod'],reason})).rejects.toMatchObject({code:'proibido'});
  expect(db.staffRoles.size).toBe(0);
 });
 it('uma idade inválida não permite receber, aceitar ou conservar cargos administrativos',async()=>{
   const {as,db}=world();
   for(const birth of ['','1990-02-31','1800-01-01','2027-01-01']){
     db.users.patch('rui',{birth});
     await expect(as('ana','setRole',{who:'rui',role:'moderador'})).rejects.toMatchObject({code:'proibido'});
     await expect(as('ana','inviteStaff',{who:'rui',roles:['preset-audit'],reason})).rejects.toMatchObject({code:'proibido'});
   }
   db.users.patch('rui',{birth:'1990-01-01'});
   const {id}=await as('ana','inviteStaff',{who:'rui',roles:['preset-audit'],reason}) as {id:string};
   db.users.patch('rui',{birth:'inválida'});await expect(as('rui','answerStaffInvite',{id,accept:'sim'})).rejects.toMatchObject({code:'proibido'});
   db.users.patch('eva',{birth:'inválida'});
   await expect(as('eva','getPanel',{days:7})).rejects.toMatchObject({code:'proibido'});
   db.users.patch('ana',{birth:'inválida'});
   await expect(as('ana','getPanel',{days:7})).rejects.toMatchObject({code:'proibido'});
   await expect(as('ana','setRole',{who:'gil',role:'moderador'})).rejects.toMatchObject({code:'proibido'});
   await expect(as('ana','getMe')).resolves.toMatchObject({staffPermissions:[],minor:true});
 });
 it('cria, duplica, atribui, modifica e revoga apenas os privilégios pedidos',async()=>{
  const {as,db,ended}=world();
  const {id}=await as('ana','saveStaffRole',{name:'Analista Faro',permissions:['overview'],reason}) as {id:string};
  await as('ana','setStaffRoles',{who:'rui',roles:[id],reason});
  await expect(as('rui','getPanel',{days:7})).resolves.toBeTruthy();
  await expect(as('rui','getAccount',{who:'eva'})).rejects.toMatchObject({code:'proibido'});
  await expect(as('rui','getLog',{q:'',take:10})).rejects.toMatchObject({code:'proibido'});
  await expect(as('rui','getSystem')).rejects.toMatchObject({code:'proibido'});
  await expect(as('ana','deleteStaffRole',{id,version:1,reason})).rejects.toMatchObject({code:'proibido'});
  await expect(as('ana','saveStaffRole',{id,version:2,name:'Analista Faro',permissions:['overview','auditRead'],reason})).rejects.toMatchObject({code:'conflito'});
  await as('ana','saveStaffRole',{id,version:1,name:'Analista Faro',permissions:['overview','auditRead'],reason});
  await expect(as('rui','getLog',{q:'',take:10})).resolves.toBeTruthy();
  await as('ana','setStaffRoles',{who:'rui',roles:[],reason});
  await expect(as('rui','getPanel',{days:7})).rejects.toMatchObject({code:'proibido'});
  expect(ended).toEqual(['rui','rui','rui']);
  await as('ana','deleteStaffRole',{id,version:2,reason});expect(db.staffRoles.size).toBe(0);
  expect(db.audit.all().length).toBe(5);
 });
 it('preenche automaticamente permissão de consultar quando pode escrever, mas nunca a recíproca',async()=>{
  const {as}=world(),{id}=await as('ana','saveStaffRole',{name:'Operação',permissions:['accountsWrite'],reason}) as {id:string};
  await as('ana','setStaffRoles',{who:'rui',roles:[id],reason});await expect(as('rui','getAccount',{who:'gil'})).resolves.toBeTruthy();
  await expect(as('rui','setRole',{who:'gil',role:'admin'})).rejects.toMatchObject({code:'proibido'});
 });
 it('não transforma privilégios administrativos em acesso a uma comunidade privada',async()=>{
  const {as}=world(),{id}=await as('gil','createGroup',{name:'Comunidade privada',about:'Descrição de teste',topic:'',privacy:'secreto',rules:[],askJoin:false,askPost:false,tone:0}) as {id:string};
  await as('ana','setStaffRoles',{who:'rui',roles:['preset-audit'],reason});
  for(const u of ['rui','ana','eva'])await expect(as(u,'getGroup',{id})).rejects.toBeTruthy();
 });
 it('exige sessão reforçada no servidor para o painel e mantém acesso à própria conta',async()=>{
  const {ctx}=world();await expect(call(ctx('ana',false),'getPanel',{days:7})).rejects.toMatchObject({code:'proibido'});
  await expect(call(ctx('ana',false),'getMe',undefined)).resolves.toMatchObject({staffPermissions:[],staffSessionVerified:false});
  await expect(call(ctx('ana',true),'getPanel',{days:7})).resolves.toBeTruthy();
 });
 it('convida uma pessoa, exige a sua aceitação e autenticação reforçada, e impede terceiros de responderem',async()=>{
  const {as,ctx,db}=world();
  const {id}=await as('ana','inviteStaff',{who:'rui',roles:['preset-audit'],reason}) as {id:string};
  expect(db.users.get('rui')!.role).toBe('pessoa');
  await expect(as('gil','answerStaffInvite',{id,accept:'sim'})).rejects.toMatchObject({code:'proibido'});
  await expect(as('rui','getPanel',{days:7})).rejects.toMatchObject({code:'proibido'});
  await expect(call(ctx('rui',false),'answerStaffInvite',{id,accept:'sim'})).rejects.toMatchObject({code:'proibido'});
  expect(await as('rui','getMyStaffInvites')).toMatchObject([{id,valid:true}]);
  await call(ctx('rui',true),'answerStaffInvite',{id,accept:'sim'});
  expect(db.users.get('rui')!.staffRoles).toEqual(['preset-audit']);
  await expect(as('rui','getLog',{q:'',take:10})).resolves.toBeTruthy();
  await expect(as('rui','answerStaffInvite',{id,accept:'sim'})).rejects.toMatchObject({code:'proibido'});
 });
 it('um convite fica inválido quando muda o cargo e uma recusa não concede acesso',async()=>{
  const {as,db}=world();
  const {id:role}=await as('ana','saveStaffRole',{name:'Auditor convidado',permissions:['auditRead'],reason}) as {id:string};
  const {id}=await as('ana','inviteStaff',{who:'rui',roles:[role],reason}) as {id:string};
  await as('ana','saveStaffRole',{id:role,version:1,name:'Auditor convidado',permissions:['auditRead','casesWrite'],reason});
  await expect(as('rui','answerStaffInvite',{id,accept:'sim'})).rejects.toMatchObject({code:'conflito'});
  await as('rui','answerStaffInvite',{id,accept:'nao'});expect(db.users.get('rui')!.role).toBe('pessoa');
  const {id:second}=await as('ana','inviteStaff',{who:'rui',roles:[role],reason}) as {id:string};
  await as('ana','cancelStaffInvite',{id:second,reason});
  await expect(as('rui','answerStaffInvite',{id:second,accept:'sim'})).rejects.toMatchObject({code:'proibido'});
 });

});
