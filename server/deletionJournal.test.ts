// @vitest-environment node
import { chmodSync, linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { expect,it } from 'vitest';
import { appendDeletion, initializeDeletionJournal, selectDeletedAccounts } from './deletionJournal';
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
