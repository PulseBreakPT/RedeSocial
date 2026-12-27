import {describe,expect,it} from 'vitest';
import {call} from './index';
import {createDb} from './store';
import {createUser} from './people';
import {effectiveUpload} from './adminConfig';
import {bucket,control,launch} from './ordering';
import type {Ctx,Env} from './ctx';
const env: Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{}};
function world(){const db=createDb(),now=Date.UTC(2026,11,25);for(const h of ['ana','rui','eva','gil'])createUser({db,env,me:'',now},{name:h,handle:h,birth:'1990-01-01',id:h});db.users.patch('ana',{role:'admin'});db.users.patch('eva',{role:'moderador'});const ctx=(me:string):Ctx=>({db,env,me,now});return {db,now,ctx,as:(me:string,op:string,input:unknown={})=>call(ctx(me),op,input)};}
const values={version:0,normalHours:12,highHours:3,criticalHours:1,uploadMB:2,reason:'Configuração de segurança revista'};
const post={text:'Olá Largo #teste',audience:'publico',media:[]};
describe('Configuração e recomendações administrativas',()=>{
 it('estudo suspenso não atribui grupo de controlo, nem recolhe ou expõe métricas anteriores',async()=>{
   const w=world(),now=launch+3600000,ctx=(me:string):Ctx=>({...w.ctx(me),now});
   const name=Array.from({length:300},(_,i)=>'estudo'+i).find(id=>bucket('ordem:'+id)<5)!;
   createUser({...ctx(''),me:''},{name,handle:name,birth:'1990-01-01',id:name});
   expect(control(ctx(name))).toBe(false);expect(control(ctx('rui'))).toBe(false);
   w.db.feedStudy.put({id:'referencia',participants:12,views:80,yes:2,no:1});
   const {id}=await call(ctx('rui'),'publish',post) as {id:string};
   await call(ctx(name),'seen',{list:[{id,ms:1000}]});
   expect(w.db.views.get(id+':'+name)).toBeTruthy();expect(w.db.users.get(name)?.studyCounted).toBeUndefined();
   const eligibleId=Array.from({length:300},(_,i)=>'p-sintetico-'+i).find(p=>bucket(name+':'+p)<3)!;
   w.db.posts.put({...w.db.posts.get(id)!,id:eligibleId});
   await call(ctx(name),'answerWorth',{id:eligibleId,yes:true});expect(w.db.views.get(eligibleId+':'+name)?.worth).toBe(true);expect(w.db.users.get(name)?.studyCounted).toBeUndefined();
   expect(w.db.feedStudy.all()).toEqual([{id:'referencia',participants:12,views:80,yes:2,no:1}]);
   expect(await call(ctx('ana'),'getAdminConfig',undefined)).toMatchObject({studyActive:false,study:[]});
   expect(await call(ctx(name),'getTuning',undefined)).toMatchObject({studyActive:false});
 });
 it('aplica limites reais sem superar a infraestrutura e protege versões',async()=>{const w=world();await expect(w.as('eva','saveAdminConfig',values)).rejects.toMatchObject({code:'proibido'});await w.as('ana','saveAdminConfig',values);expect(effectiveUpload(w.ctx('rui'),1048576)).toBe(1048576);expect(effectiveUpload(w.ctx('rui'),10*1048576)).toBe(2*1048576);await expect(w.as('ana','saveAdminConfig',values)).rejects.toMatchObject({code:'conflito'});const {id}=await w.as('rui','publish',post) as {id:string};await w.as('gil','report',{what:'publicacao',target:id,reason:'spam',note:'Repetição'});expect(w.db.reports.all()[0]?.due).toBe(w.now+12*3600000);await w.as('ana','restoreAdminConfig',{version:1,reason:'Repor configuração anterior'});expect(w.db.adminConfig.size).toBe(2);});
 it('recomendação temporária exige denúncia decidida relacionada e não apaga conteúdo',async()=>{const w=world(),{id}=await w.as('rui','publish',post) as {id:string};await w.as('gil','report',{what:'publicacao',target:id,reason:'spam',note:'Repetição'});const r=w.db.reports.all()[0]!;const measure={tag:'teste',caseId:r.id,days:2,why:'Atividade abusiva confirmada na investigação'};await expect(w.as('ana','setAdminTrend',measure)).rejects.toMatchObject({code:'proibido'});await w.as('ana','decide',{id:r.id,do:'avisar',why:'Spam confirmado'});await expect(w.as('eva','setAdminTrend',measure)).rejects.toMatchObject({code:'proibido'});const m=await w.as('ana','setAdminTrend',measure) as {id:string};expect(await w.as('eva','getTrends')).toEqual([]);expect((await w.as('gil','getPost',{id}) as {text:string}).text).toBe(post.text);await w.as('ana','restoreAdminTrend',{id:m.id,why:'Medida revista'});expect(await w.as('eva','getTrends')).toEqual([]); /* O aviso recente também limita recomendações. */
w.db.reports.patch(r.id,{closed:r.at-15*86400000});expect(await w.as('eva','getTrends')).toMatchObject([{tag:'teste'}]);/* Quem denunciou já não volta a ver a publicação. */expect(await w.as('gil','getTrends')).toEqual([]);});
});
