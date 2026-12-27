// @vitest-environment node
import { chmodSync, linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { expect,it } from 'vitest';
import { appendDeletion, initializeDeletionJournal, selectDeletedAccounts, initializeErasureLifecycle, prepareErasure, confirmErasure, planErasureRecovery, diagnoseErasureAnchor } from './deletionJournal';
const fixture=()=>{const dir=mkdtempSync(join(tmpdir(),'largo-deletion-test-'));chmodSync(dir,0o700);return {dir,key:randomBytes(32),path:join(dir,'deletions.v1'),close:()=>rmSync(dir,{recursive:true,force:true})};};
it('persiste apenas tokens autenticados, recupera IDs conhecidos e repete sem duplicação',()=>{const f=fixture();try{
 let a=initializeDeletionJournal(f.dir,f.key);expect(a.count).toBe(0);
 a=appendDeletion(f.dir,f.key,a,'conta-sintetica-A',1);expect(a.count).toBe(1);
 expect(appendDeletion(f.dir,f.key,a,'conta-sintetica-A',2)).toEqual(a);
 a=appendDeletion(f.dir,f.key,a,'conta-sintetica-B',3);expect(a.count).toBe(2);
 expect(readFileSync(f.path,'utf8')).not.toContain('conta-sintetica');
 expect(selectDeletedAccounts(f.dir,f.key,a,['conta-sintetica-A','conta-sintetica-C','conta-sintetica-B','conta-sintetica-A'])).toEqual(['conta-sintetica-A','conta-sintetica-B']);
 expect(()=>initializeDeletionJournal(f.dir,f.key)).toThrow();
 expect(()=>selectDeletedAccounts(f.dir,randomBytes(32),a,['conta-sintetica-A'])).toThrow();
}finally{f.close();}});
it('recusa adulteração, cauda truncada, âncora antiga e diário ausente',()=>{const f=fixture();try{
 const empty=initializeDeletionJournal(f.dir,f.key),a=appendDeletion(f.dir,f.key,empty,'a',1),first=readFileSync(f.path);
 const b=appendDeletion(f.dir,f.key,a,'b',2),all=readFileSync(f.path);
 expect(()=>selectDeletedAccounts(f.dir,f.key,a,['a','b'])).toThrow();
 writeFileSync(f.path,first);expect(()=>selectDeletedAccounts(f.dir,f.key,b,['a','b'])).toThrow();expect(()=>appendDeletion(f.dir,f.key,b,'c',3)).toThrow();
 const corrupt=Buffer.from(all);corrupt[5]=corrupt[5]===97?98:97;writeFileSync(f.path,corrupt);expect(()=>selectDeletedAccounts(f.dir,f.key,b,['a','b'])).toThrow();
 writeFileSync(f.path,all.subarray(0,-1));expect(()=>selectDeletedAccounts(f.dir,f.key,b,['a','b'])).toThrow();
 rmSync(f.path);expect(()=>selectDeletedAccounts(f.dir,f.key,b,['a','b'])).toThrow();
}finally{f.close();}});
it('recusa permissões alargadas, links e escrita concorrente não coordenada',()=>{const f=fixture();try{
 const a=initializeDeletionJournal(f.dir,f.key);chmodSync(f.path,0o644);expect(()=>appendDeletion(f.dir,f.key,a,'a',1)).toThrow();
 chmodSync(f.path,0o600);linkSync(f.path,join(f.dir,'alias'));expect(()=>appendDeletion(f.dir,f.key,a,'a',1)).toThrow();rmSync(join(f.dir,'alias'));
 writeFileSync(f.path+'.lock','', {mode:0o600});expect(()=>appendDeletion(f.dir,f.key,a,'a',1)).toThrow();rmSync(f.path+'.lock');
 rmSync(f.path);writeFileSync(join(f.dir,'alvo'),'');symlinkSync(join(f.dir,'alvo'),f.path);expect(()=>selectDeletedAccounts(f.dir,f.key,a,[])).toThrow();
}finally{f.close();}});

it('v2 distingue preparação e confirmação: nunca seleciona uma intenção para replay',()=>{const f=fixture();try{
 let a=initializeErasureLifecycle(f.dir,f.key);expect(planErasureRecovery(f.dir,f.key,a,['a'])).toEqual({readyForReplay:true,confirmedInBackup:[]});
 expect(()=>confirmErasure(f.dir,f.key,a,'a',1)).toThrow();
 a=prepareErasure(f.dir,f.key,a,'a',5);expect(a.count).toBe(1);
 expect(prepareErasure(f.dir,f.key,a,'a',6)).toEqual(a);
 expect(()=>confirmErasure(f.dir,f.key,a,'a',4)).toThrow();
 expect(planErasureRecovery(f.dir,f.key,a,['a','b'])).toEqual({readyForReplay:false,pendingCount:1,pendingInBackup:['a']});
 const old=a;a=confirmErasure(f.dir,f.key,a,'a',6);
 expect(()=>planErasureRecovery(f.dir,f.key,old,['a'])).toThrow();
 expect(confirmErasure(f.dir,f.key,a,'a',7)).toEqual(a);
 expect(planErasureRecovery(f.dir,f.key,a,['a','a','b'])).toEqual({readyForReplay:true,confirmedInBackup:['a']});
 a=prepareErasure(f.dir,f.key,a,'ausente-da-copia',20);
 expect(planErasureRecovery(f.dir,f.key,a,['a','b'])).toEqual({readyForReplay:false,pendingCount:1,pendingInBackup:[]});
 expect(readFileSync(join(f.dir,'erasure.v2'),'utf8')).not.toContain('ausente-da-copia');
 expect(()=>initializeErasureLifecycle(f.dir,f.key)).toThrow();
}finally{f.close();}});
it('v2 rejeita âncora v1, fase adulterada, cauda truncada e chave incorreta',()=>{const f=fixture();try{
 const original=initializeErasureLifecycle(f.dir,f.key),a=prepareErasure(f.dir,f.key,original,'a',1),b=confirmErasure(f.dir,f.key,a,'a',2);
 const path=join(f.dir,'erasure.v2'),raw=readFileSync(path);const old=initializeDeletionJournal(f.dir,f.key);
 expect(()=>planErasureRecovery(f.dir,f.key,old,['a'])).toThrow();
 expect(()=>planErasureRecovery(f.dir,randomBytes(32),b,['a'])).toThrow();
 const tampered=Buffer.from(raw);tampered[0]=67;writeFileSync(path,tampered);
 expect(()=>planErasureRecovery(f.dir,f.key,b,['a'])).toThrow();
 writeFileSync(path,raw.subarray(0,-1));expect(()=>planErasureRecovery(f.dir,f.key,b,['a'])).toThrow();
}finally{f.close();}});


it('diagnostica a janela de falha entre apêndice e âncora sem promover nem permitir replay',()=>{
 const f=fixture();try{
  const genesis=initializeErasureLifecycle(f.dir,f.key);
  expect(diagnoseErasureAnchor(f.dir,f.key,genesis)).toEqual({state:'coincide',pendingCount:0});
  const a=prepareErasure(f.dir,f.key,genesis,'id-sintetico',1),path=join(f.dir,'erasure.v2');
  const bytes=readFileSync(path);
  expect(diagnoseErasureAnchor(f.dir,f.key,genesis)).toEqual({state:'adiantado',unanchoredCount:1,pendingCount:1,singlePhase:'preparacao'});
  expect(()=>planErasureRecovery(f.dir,f.key,genesis,['id-sintetico'])).toThrow();
  expect(()=>confirmErasure(f.dir,f.key,genesis,'id-sintetico',2)).toThrow();
  expect(readFileSync(path)).toEqual(bytes);
  const c=confirmErasure(f.dir,f.key,a,'id-sintetico',2);
  expect(diagnoseErasureAnchor(f.dir,f.key,a)).toEqual({state:'adiantado',unanchoredCount:1,pendingCount:0,singlePhase:'confirmacao'});
  expect(diagnoseErasureAnchor(f.dir,f.key,genesis)).toEqual({state:'adiantado',unanchoredCount:2,pendingCount:0});
  expect(()=>planErasureRecovery(f.dir,f.key,a,['id-sintetico'])).toThrow();
  expect(diagnoseErasureAnchor(f.dir,f.key,c)).toEqual({state:'coincide',pendingCount:0});
 }finally{f.close();}
});

it('o diagnóstico recusa rollback, bifurcação válida mas distinta, cauda parcial e âncora inválida',()=>{
 const f=fixture(),other=fixture();try{
  const genesis=initializeErasureLifecycle(f.dir,f.key),a=prepareErasure(f.dir,f.key,genesis,'a',1);
  const g=initializeErasureLifecycle(other.dir,f.key),b=prepareErasure(other.dir,f.key,g,'b',1);
  expect(()=>diagnoseErasureAnchor(f.dir,f.key,b)).toThrow();
  const c=confirmErasure(f.dir,f.key,a,'a',2),path=join(f.dir,'erasure.v2');
  const all=readFileSync(path);
  expect(()=>diagnoseErasureAnchor(f.dir,f.key,{count:-1,last:c.last})).toThrow();
  writeFileSync(path,all.subarray(0,-1));expect(()=>diagnoseErasureAnchor(f.dir,f.key,a)).toThrow();
  writeFileSync(path,all.toString().split('\n')[0]+'\n');expect(()=>diagnoseErasureAnchor(f.dir,f.key,c)).toThrow();
  writeFileSync(path+'.lock','',{mode:0o600});expect(()=>diagnoseErasureAnchor(f.dir,f.key,genesis)).toThrow();
 }finally{other.close();f.close();}
});
