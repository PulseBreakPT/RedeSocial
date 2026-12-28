// @vitest-environment node
import {describe,expect,it,vi} from 'vitest';
import {createDb} from '../core/store';
import {createVault} from '../core/auth';
import {createUser} from '../core/people';
import type {Ctx,Env} from '../core/ctx';
import {call} from '../core/index';
import {lastReportClaim} from '../core/childSafetyClaim';
import {childSafetyAlerts,childSafetyConfig,SAFETY_MAILBOX} from './childSafetyAlerts';
const MIN=60_000, T0=Date.UTC(2026,11,28), enabled={enabled:true,mailConfigured:true};
function world(){
 const db=createDb(),vault=createVault();let now=T0;const push=vi.fn(),write=vi.fn(),deliver=vi.fn(async(_to:string,_subject:string,_body:string,_opts?:{internalChildAlert?:true})=>{}),settle=vi.fn(async()=>{}),strong=new Set(['staff','backup','partial','cases','owner']);
 const env:Env={online:()=>false,emit:()=>{},push,write,dropMedia:()=>{},limits:false,after:()=>{},access:user=>({sessions:0,two:strong.has(user)})};
 const ctx=(me='sistema'):Ctx=>({db,env,me,now,staffVerified:true,staffScope:me});
 for(const id of ['staff','backup','partial','cases','owner','reader','plain'])createUser(ctx(),{id,handle:id,name:id,birth:'1990-01-01'});
 db.users.patch('staff',{role:'admin'});db.users.patch('backup',{role:'moderador',staffRoles:['preset-menores','preset-seg']});db.users.patch('partial',{role:'moderador',staffRoles:['preset-seg']});db.users.patch('cases',{role:'moderador',staffRoles:['preset-mod']});db.users.patch('owner',{role:'admin'});db.users.patch('reader',{role:'admin'});
 const queue=(cfg=enabled,v=vault)=>childSafetyAlerts(v,cfg,deliver,settle);const q=queue();env.childSafetyAlertStatus=q.status;
 const report=(id:string,reason='menores')=>db.reports.put({id,reason,at:now,by:'plain',owner:'owner',target:'private-target-secret',what:'publicacao',note:'private-report-note',proof:'private-proof',weight:100,state:'aberta'});
 const legal=(id:string)=>db.opsRecords.put({id,kind:'seguranca',category:'legal:csam',title:'private-legal-title',body:'private-legal-body',at:now,updated:now,author:'staff',rev:1,history:[],state:'novo',priority:'critica',due:now});
 const claim=(id:string,who='staff')=>db.reports.patch(id,{on:who,log:[{who,at:now,what:'Ficou com o caso'}]});
 return{db,vault,env,ctx,deliver,settle,push,write,strong,q,queue,report,legal,claim,pass:(ms:number)=>now+=ms,tick:()=>q.tick(ctx())};
}
const smtp='smtps://'+encodeURIComponent('geral@lusorae.pt')+':synthetic-pass@smtp.hostinger.com:465';
describe('alertas internos reservados',()=>{
 it('reconhece atribuição por terceiro distinta de confirmação e ignora notas posteriores',()=>{const rows=[{what:'Ficou com o caso',who:'staff'},{what:'Nota interna: teste',who:'staff'},{what:'Atribuiu a staff',who:'backup'},{what:'Fase: investigação',who:'backup'}];expect(lastReportClaim(rows)).toMatchObject({who:'backup',what:'Atribuiu a staff'});expect(lastReportClaim([...rows,{what:'Ficou com o caso',who:'staff'}])).toMatchObject({who:'staff',what:'Ficou com o caso'});});
 it('falha fechada fora do serviço real, sem opção, SMTP externo, outra conta ou TLS implícito',()=>{
  const cfg={production:true,url:'https://lusorae.pt',smtp,childSafetyAlerts:true};expect(childSafetyConfig(cfg)).toEqual(enabled);
  for(const c of [{production:false},{url:'https://other.invalid'},{childSafetyAlerts:false}])expect(childSafetyConfig({...cfg,...c})).toEqual({enabled:false,mailConfigured:false});
  for(const s of [undefined,smtp.replace('smtp.hostinger.com','other.invalid'),smtp.replace('smtps:','smtp:'),smtp.replace(':465',':587'),smtp.replace('geral','another'), 'invalid'])expect(childSafetyConfig({...cfg,smtp:s})).toEqual({enabled:true,mailConfigured:false});
 });
 it('avisa só contas elegíveis com MFA, remetente destinatário fixo e texto genérico, agrupa vários casos e persiste antes de enviar',async()=>{
  const w=world();w.report('PRIVATE-CASE-1');w.report('PRIVATE-CASE-2');w.report('not-child','spam');w.legal('PRIVATE-LEGAL-1');
  await w.tick();expect(w.deliver).toHaveBeenCalledOnce();const [to,subject,body,options]=w.deliver.mock.calls[0]!;expect(to).toBe(SAFETY_MAILBOX);expect(options).toEqual({internalChildAlert:true});expect(subject+body).not.toMatch(/PRIVATE-|private-|plain|owner|CSAM|menores|contacto@/);expect(body).toContain('https://lusorae.pt/moderacao');
  expect(w.settle.mock.invocationCallOrder[0]).toBeLessThan(w.deliver.mock.invocationCallOrder[0]!);
  expect(w.db.notices.all().map(n=>n.user).sort()).toEqual(['backup','owner','staff']); // owner only sees legal intake, not their own report
  expect(w.db.notices.by('user','owner')[0]?.href).toBe('/administracao?ver=seguranca');expect(JSON.stringify(w.db.notices.all())).not.toMatch(/PRIVATE-|private-/);expect(w.push).not.toHaveBeenCalled();expect(w.write).not.toHaveBeenCalled();
  expect(w.q.status()).toMatchObject({open:3,unacknowledged:3,overdue:0,deliveryFailure:false,backupDesignated:false});
  expect(JSON.stringify(w.vault.kv.all())).not.toMatch(/PRIVATE-|private-|plain|owner/);
  for(let i=0;i<5;i++){w.pass(15_000);await w.tick();}expect(w.deliver).toHaveBeenCalledOnce();
 });
 it('escala aos 15 minutos sem auto-ack, não basta terceiro atribuir e paragem exige assunção própria ou fecho',async()=>{
  const w=world();w.report('x');await w.tick();w.db.reports.patch('x',{on:'staff',log:[{who:'backup',at:T0,what:'Atribuiu a staff'}]});w.pass(14*MIN);await w.tick();expect(w.deliver).toHaveBeenCalledTimes(1);w.pass(MIN);await w.tick();expect(w.deliver).toHaveBeenCalledTimes(2);expect(w.q.status()).toMatchObject({unacknowledged:1,overdue:1});
  w.claim('x');w.pass(60*MIN);await w.tick();expect(w.deliver).toHaveBeenCalledTimes(2);expect(w.q.status().unacknowledged).toBe(0);
  // Revogar a competência/MFA volta a abrir a necessidade de confirmação.
  w.strong.delete('staff');w.pass(2*MIN);await w.tick();expect(w.deliver).toHaveBeenCalledTimes(3);expect(w.q.status().unacknowledged).toBe(1);
  w.db.reports.patch('x',{state:'fechada'});w.pass(2*MIN);await w.tick();expect(w.deliver).toHaveBeenCalledTimes(3);expect(w.q.status().open).toBe(0);
  w.db.reports.patch('x',{state:'aberta',on:undefined});await w.tick();expect(w.deliver).toHaveBeenCalledTimes(4);
 });
 it('falha SMTP: aviso interno independente, retry persistente após reinício, backoff e sem envio simultâneo',async()=>{
  const w=world();w.report('x');w.deliver.mockRejectedValueOnce(Error('synthetic SMTP failure'));await w.tick();expect(w.deliver).toHaveBeenCalledOnce();expect(w.q.status().deliveryFailure).toBe(true);expect(w.db.notices.all().length).toBeGreaterThan(0);
  // Recarrega exclusivamente o estado durável; simula reinício do processo/dados.
  const recovered=createVault();for(const r of w.vault.kv.all())recovered.kv.load(JSON.parse(JSON.stringify(r)));const q2=w.queue(enabled,recovered);
  await q2.tick(w.ctx());expect(w.deliver).toHaveBeenCalledOnce();w.pass(2*MIN);await q2.tick(w.ctx());expect(w.deliver).toHaveBeenCalledTimes(2);expect(q2.status().deliveryFailure).toBe(false);
  w.report('y');w.pass(2*MIN);let release!:()=>void;w.deliver.mockImplementationOnce(()=>new Promise<void>(r=>release=r));const a=q2.tick(w.ctx()),b=q2.tick(w.ctx());expect(a).toBe(b);await Promise.resolve();await Promise.resolve();release();await a;expect(w.deliver).toHaveBeenCalledTimes(3);
 });
 it('limita volume em rajadas, não expõe o agregado a outras equipas nem permite copiá-lo para tarefas',async()=>{
  const w=world();w.report('x');await w.tick();for(let i=0;i<20;i++){w.report('child'+i);w.pass(1000);await w.tick();}expect(w.deliver).toHaveBeenCalledOnce();w.pass(2*MIN);await w.tick();expect(w.deliver).toHaveBeenCalledTimes(2);
  // Segurança parcial pode possuir operações; continua sem poder consultar o agregado de menores.
  w.db.users.patch('partial',{staffRoles:['preset-seg','preset-gestor']});
  const good=await call(w.ctx('staff'),'getOpsSignals',undefined as never) as {id:string}[];expect(good.find(s=>s.id==='alerta-reservado-infantil')).toMatchObject({value:21,alertState:{open:21}});
  const least=await call(w.ctx('backup'),'getOpsSignals',undefined as never) as {id:string}[];expect(least.map(s=>s.id)).toEqual(['alerta-reservado-infantil']);expect(least[0]).toMatchObject({value:21,alertState:{open:21}});
  expect((await call(w.ctx('partial'),'getOpsSignals',undefined as never) as {id:string}[]).some(s=>s.id==='alerta-reservado-infantil')).toBe(false);
  await expect(call(w.ctx('staff'),'createOpsRecord',{kind:'tarefas',title:'Teste alerta',body:'Teste restrito',priority:'critica',signal:'alerta-reservado-infantil'})).rejects.toMatchObject({code:'proibido'});
 });
 it('não reinicia o limite global quando a fila esvazia e recebe outro caso',async()=>{const w=world();w.report('a');await w.tick();w.db.reports.patch('a',{state:'fechada'});w.pass(15_000);await w.tick();w.report('b');await w.tick();expect(w.deliver).toHaveBeenCalledOnce();w.pass(2*MIN);await w.tick();expect(w.deliver).toHaveBeenCalledTimes(2);});
 it('desativado ou destinatário/configuração não confirmados: não envia; sem equipa avisa só por canal válido',async()=>{
  const w=world();w.report('x');const off=w.queue({enabled:false,mailConfigured:false});await off.tick(w.ctx());expect(w.deliver).not.toHaveBeenCalled();expect(w.db.notices.size).toBe(0);
  const unavailable=w.queue({enabled:true,mailConfigured:false});await unavailable.tick(w.ctx());expect(w.deliver).not.toHaveBeenCalled();expect(w.db.notices.size).toBeGreaterThan(0);expect(unavailable.status().deliveryFailure).toBe(true);
  w.strong.clear();w.pass(2*MIN);await w.tick();expect(w.q.status().noEligibleStaff).toBe(true);expect(w.deliver).toHaveBeenCalledOnce();expect(w.q.status().backupDesignated).toBe(false);
 });
});
