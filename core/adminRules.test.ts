import {describe,expect,it} from 'vitest';
import {call} from './index';
import {createDb} from './store';
import {createUser} from './people';
import type {Ctx,Env} from './ctx';
const env: Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{}};
function world(){const db=createDb(),now=Date.UTC(2026,11,25);for(const h of ['ana','rui','eva','gil'])createUser({db,env,me:'',now},{name:h,handle:h,birth:'1990-01-01',id:h}); db.users.patch('ana',{role:'admin'});db.users.patch('rui',{role:'admin'});db.users.patch('eva',{role:'moderador'});return {db,now,as:(me:string,op:string,input:unknown={})=>call({db,env,me,now} satisfies Ctx,op,input)};}
const guide={reason:'spam',title:'Investigar spam',guidance:'Rever o contexto antes de tomar uma decisão.',examples:'Mensagens repetidas',severity:2};
describe('Orientações administrativas versionadas',()=>{
 it('nega a pessoas e exige revisão por outro administrador',async()=>{const w=world();await expect(w.as('gil','getAdminRules')).rejects.toMatchObject({code:'proibido'});await expect(w.as('eva','proposeAdminRule',guide)).rejects.toMatchObject({code:'proibido'});const r=await w.as('ana','proposeAdminRule',guide) as {id:string};await expect(w.as('ana','decideAdminRule',{id:r.id,decision:'publicar',why:'Verificado'})).rejects.toMatchObject({code:'proibido'});await w.as('rui','decideAdminRule',{id:r.id,decision:'publicar',why:'Verificado'});expect(w.db.adminRules.get(r.id)?.state).toBe('publicada');});
 it('preserva versões, impede duplicação e permite recuperar a orientação como nova versão',async()=>{const w=world();const a=await w.as('ana','proposeAdminRule',guide) as {id:string};await w.as('rui','decideAdminRule',{id:a.id,decision:'publicar',why:'Verificado'});const b=await w.as('ana','proposeAdminRule',{...guide,previous:a.id,guidance:'Nova orientação com exemplos suficientes.'}) as {id:string};await expect(w.as('ana','proposeAdminRule',{...guide,previous:a.id})).rejects.toMatchObject({code:'conflito'});await w.as('rui','decideAdminRule',{id:b.id,decision:'publicar',why:'Verificado'});expect(w.db.adminRules.get(a.id)?.state).toBe('arquivada');expect(w.db.adminRules.get(b.id)).toMatchObject({version:2,state:'publicada'});expect(w.db.audit.size).toBe(4);});
 it('não inventa taxas sem amostra',async()=>{const w=world();await expect(w.as('gil','getModerationQuality',{days:7})).rejects.toMatchObject({code:'proibido'});expect(await w.as('eva','getModerationQuality',{days:7})).toMatchObject({closed:0,open:0,overturnRate:null,median:null,sample:[]});});
});
