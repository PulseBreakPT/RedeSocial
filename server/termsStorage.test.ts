// @vitest-environment node
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import {modern} from '../core/antigo';
import {HELD_TERMS_DUE,TERMS} from '../core/terms';
import {config} from './config';
import {sqlite,postgres,type Store} from './storage';

const now=Date.UTC(2026,11,27), originalDue=now-60_000;
async function roundtrip(open:()=>Promise<Store>){
  const id=randomUUID(),legacyId=randomUUID();
  const user={id,termsAccepted:{v:TERMS,at:now}}, held={id,chat:'synthetic',from:id,at:originalDue,due:HELD_TERMS_DUE,termsHold:true}, legacy={id:legacyId,chat:'synthetic',from:id,at:now,due:now};
  let store=await open();try{
    await store.save([{table:'users',id,json:JSON.stringify(user)},{table:'messages',id,json:JSON.stringify(held)},{table:'messages',id:legacyId,json:JSON.stringify(legacy)}]);
    await store.close();store=await open();
    const rows=new Map<string,unknown>();await store.load((table,row)=>{if(row.id===id||row.id===legacyId)rows.set(table+':'+row.id,modern(table,row));});
    expect(rows.get('users:'+id)).toEqual(user);expect(rows.get('messages:'+id)).toEqual(held);expect(rows.get('messages:'+legacyId)).toEqual(legacy);
    // O escalonador antigo avalia due <= agora sem ler termsHold. Não libertar em rollback.
    const previousReader=rows.get('messages:'+id) as typeof held;
    expect(previousReader.at).toBe(originalDue);expect(previousReader.due<=now).toBe(false);
  }finally{await store.save([{table:'users',id,json:null},{table:'messages',id,json:null},{table:'messages',id:legacyId,json:null}]);await store.close();}
}
it('SQLite: campos opcionais JSON persistem e o horário retido é seguro para leitura anterior',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'largo-terms-'));
  try{await roundtrip(()=>sqlite(dir));}finally{rmSync(dir,{recursive:true,force:true});}
});
it.skipIf(!process.env.TEST_DATABASE_URL)('PostgreSQL descartável: campos opcionais JSONB preservados sem migração',async()=>{
  const url=process.env.TEST_DATABASE_URL!,target=new URL(url);
  if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||target.pathname!=='/largo_test')throw new Error('Base descartável local largo_test obrigatória.');
  await roundtrip(async()=>(await postgres({...config,database:url,databaseSsl:false,production:false})).store);
});
