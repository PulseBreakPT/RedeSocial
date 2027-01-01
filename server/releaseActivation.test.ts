// @vitest-environment node
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, symlinkSync, linkSync, unlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { start } from './app';
import { config } from './config';
import { releaseActivated } from './releaseActivation';

const sha='a'.repeat(40);
describe('ativação explícita de release incompatível com rollback antigo',()=>{
  it('recusa ausência, SHA errado, hard/soft links e permissões de escrita não autorizadas',()=>{
    const dir=mkdtempSync(join(tmpdir(),'release-marker-')),path=join(dir,'active'),stage={sha,path};
    const uid=process.getuid!();
    try{
      expect(releaseActivated(stage,uid)).toBe(false);
      writeFileSync(path,'b'.repeat(40)+'\n',{mode:0o644});expect(releaseActivated(stage,uid)).toBe(false);
      writeFileSync(path,sha+'\n');expect(releaseActivated(stage,uid)).toBe(true);
      chmodSync(path,0o666);expect(releaseActivated(stage,uid)).toBe(false);
      chmodSync(path,0o644);expect(releaseActivated(stage,uid+1)).toBe(false);
      linkSync(path,join(dir,'hard'));expect(releaseActivated(stage,uid)).toBe(false);unlinkSync(join(dir,'hard'));
      symlinkSync(path,join(dir,'link'));expect(releaseActivated({sha,path:join(dir,'link')},uid)).toBe(false);
      writeFileSync(path,sha+'\nextra');expect(releaseActivated(stage,uid)).toBe(false);
    }finally{rmSync(dir,{recursive:true,force:true});}
  });
  it.each([false,true])('não grava, não entrega e não admite API até ativar (%s)',async(commit)=>{
    const dir=mkdtempSync(join(tmpdir(),'release-stage-')),web=join(dir,'web'),data=join(dir,'data'),origin='http://stage.test';
    mkdirSync(web);writeFileSync(join(web,'index.html'),'<!doctype html><title>Sintético</title>');
    const cfg={...config,production:false,port:0,bindHost:'127.0.0.1',url:origin,dir:data,web,media:join(dir,'media'),database:undefined,mediaInDb:false,smtp:undefined,childSafetyAlerts:false,allowFirstAdmin:false,releaseStage:{sha,path:join(dir,'active')}};
    let ready=false,sent=0;
    let app:Awaited<ReturnType<typeof start>>|undefined;
    function rows(){const db=new DatabaseSync(join(data,'rede.db'),{readOnly:true});try{return (db.prepare('SELECT count(*) n FROM linhas').get() as {n:number}).n;}finally{db.close();}}
    try{
      app=await start(cfg,{releaseReady:()=>ready,deliver:async()=>{sent++;}});
      const base='http://127.0.0.1:'+app.port;
      expect((await fetch(base+'/entrar')).status).toBe(200);
      const h=await fetch(base+'/saude');expect(h.status).toBe(503);expect(await h.json()).toEqual({ok:false,staged:true});
      const post=()=>fetch(base+'/api/auth/state',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}'});
      expect((await post()).status).toBe(503);
      expect((await fetch(base+'/media/unknown')).status).toBe(503);
      expect((await fetch(base+'/transparencia.json')).status).toBe(503);
      await app.settle();expect(rows()).toBe(0);expect(sent).toBe(0);
      if(commit){
        ready=true;
        await expect.poll(async()=> (await fetch(base+'/saude')).status,{timeout:3000,interval:100}).toBe(200);
        expect(rows()).toBeGreaterThan(0);
        expect((await post()).status).toBe(200);
        expect(sent).toBe(0);
      }
      await app.stop();app=undefined;
      if(!commit)expect(rows()).toBe(0);
    }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
  },15000);
});

describe.skipIf(!process.env.TEST_DATABASE_URL)('PostgreSQL descartável: fase sem escrita',()=>{
  it('conserva todas as linhas durante validação e paragem sem ativação',async()=>{
    const url=new URL(process.env.TEST_DATABASE_URL!);
    if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.pathname!=='/largo_test')throw Error('A base tem de ser descartável e local.');
    const {default:pg}=await import('pg');
    const pool=new pg.Pool({connectionString:url.href});
    const dir=mkdtempSync(join(tmpdir(),'release-stage-pg-')),web=join(dir,'web'),origin='http://stage.test';
    mkdirSync(web);writeFileSync(join(web,'index.html'),'<!doctype html><title>Sintético</title>');
    const cfg={...config,production:false,port:0,bindHost:'127.0.0.1',url:origin,dir,web,media:join(dir,'media'),database:url.href,databaseSsl:false,expectedDatabaseBackend:'postgresql',mediaInDb:true,smtp:undefined,childSafetyAlerts:false,allowFirstAdmin:false,releaseStage:{sha,path:join(dir,'active')}};
    let app:Awaited<ReturnType<typeof start>>|undefined;
    const digest=async()=> (await pool.query("SELECT count(*)::text AS count,md5(coalesce(string_agg(tabela||':'||id||':'||dados::text,E'\\n' ORDER BY tabela,id),'')) AS fingerprint FROM linhas")).rows[0];
    try{
      // O palco utiliza o motor real e só as tabelas genéricas existentes.
      await pool.query('CREATE TABLE IF NOT EXISTS linhas (tabela text NOT NULL,id text NOT NULL,dados jsonb NOT NULL,PRIMARY KEY(tabela,id))');
      const before=await digest();
      app=await start(cfg,{releaseReady:()=>false,deliver:async()=>{throw Error('Transporte interdito nesta fase');}});
      expect((await fetch('http://127.0.0.1:'+app.port+'/saude')).status).toBe(503);
      await app.settle();expect(await digest()).toEqual(before);
      await app.stop();app=undefined;
      expect(await digest()).toEqual(before);
    }finally{await app?.stop();await pool.end();rmSync(dir,{recursive:true,force:true});}
  },20000);
});
