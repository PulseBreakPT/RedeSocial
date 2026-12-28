// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { config } from './config';
import { postgres } from './storage';
const url=process.env.TEST_DATABASE_URL;
function isolated(){const target=new URL(url!); if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||target.pathname!=='/largo_test')throw Error('Base descartável local largo_test obrigatória.');return postgres({...config,database:url,databaseSsl:false,production:false});}
describe.skipIf(!url)('PostgreSQL: campo JSON de marca em ida e volta',()=>{
 it('reinicia e guarda campos novos sem conversão, conservando outros dados',async()=>{
  const id=randomUUID(), table='brandingRollbackSynthetic', value={id,floor:29,tone:12,theme:'esplanada',bio:'original'};
  let db=await isolated();
  try {
   await db.store.save([{table,id,json:JSON.stringify(value)}]); await db.store.close(); db=await isolated();
   let loaded:typeof value|undefined; await db.store.load((t,r)=>{if(t===table&&r.id===id)loaded=r as typeof value;}); expect(loaded).toEqual(value);
   const changed={...loaded!,bio:'alterado'}; await db.store.save([{table,id,json:JSON.stringify(changed)}]); await db.store.close(); db=await isolated();
   loaded=undefined; await db.store.load((t,r)=>{if(t===table&&r.id===id)loaded=r as typeof value;}); expect(loaded).toEqual({...value,bio:'alterado'});
  } finally {await db.store.save([{table,id,json:null}]);await db.store.close();}
 },20000);
});
