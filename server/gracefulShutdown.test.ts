// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { start } from './app';
import { config } from './config';
import { TERMS } from '../core/terms';

describe('encerramento controlado do servidor',()=>{
  it.each([false,true])('conclui uma publicação em curso, mesmo se o cliente se desligar (%s), e conserva a alteração após reinício',async(disconnect)=>{
    const dir=mkdtempSync(join(tmpdir(),'lusorae-shutdown-')),origin='http://shutdown.test';
    const cfg={...config,production:false,port:0,bindHost:'127.0.0.1',url:origin,dir,web:join(dir,'web'),media:join(dir,'media'),database:undefined,mediaInDb:false,smtp:undefined,childSafetyAlerts:false,allowFirstAdmin:false};
    let entered!:()=>void,release!:()=>void;
    const arrived=new Promise<void>(ok=>{entered=ok;}),wait=new Promise<void>(ok=>{release=ok;});
    const services={deliver:async()=>{},preview:async(url:string)=>{entered();await wait;return {url,title:'Exemplo sintético',site:'Teste'};}};
    let app:Awaited<ReturnType<typeof start>>|undefined,stopping:Promise<void>|undefined;
    let sending:Promise<Response|Error>|undefined;
    try{
      app=await start(cfg,services);
      const base='http://127.0.0.1:'+app.port;
      const post=(path:string,data:unknown,cookie='',signal?:AbortSignal)=>fetch(base+path,{method:'POST',headers:{origin,'content-type':'application/json',cookie,connection:'close'},body:JSON.stringify(data),signal});
      const created=await post('/api/auth/register',{termsVersion:TERMS,name:'Pessoa sintética',handle:'shutdown_test',birth:'1990-01-01',contact:'shutdown@example.invalid',password:'credencial-sintetica-forte-987'});
      expect(created.status).toBe(200);
      const cookie=created.headers.getSetCookie().find(c=>c.startsWith('contas='))!.split(';')[0]!;
      const {user}=await created.json() as {user:string};
      const controller=new AbortController();
      sending=post('/api/rpc/publish',{text:'Publicação https://example.invalid/sintetico',audience:'amigos',media:[]},cookie,controller.signal).catch((e:Error)=>e);
      await arrived;
      if(disconnect){controller.abort();expect(await sending).toBeInstanceOf(Error);}
      stopping=app.stop();
      // This call is intentionally from a fresh connection, not the in-flight request.
      await expect(fetch(base+'/saude',{headers:{connection:'close'}})).rejects.toThrow();
      const repeated=app.stop();void repeated.catch(()=>{});expect(repeated).toBe(stopping);
      // A ligação pode já ter desaparecido; o armazenamento não deve fechar enquanto a operação está bloqueada.
      const state=await Promise.race([stopping.then(()=> 'stopped'),new Promise<string>(ok=>setTimeout(()=>ok('waiting'),50))]);
      expect(state).toBe('waiting');
      release();
      const result=await sending;
      if(!disconnect){expect(result).toBeInstanceOf(Response);expect((result as Response).status).toBe(200);}

      await stopping;
      app=undefined;stopping=undefined;
      app=await start(cfg,services);
      expect(app.db.posts.by('author',user)).toHaveLength(1);
      expect(app.db.posts.by('author',user)[0]?.text).toContain('Publicação');
    }finally{
      release();
      await sending?.catch(()=>{});
      if(stopping)await stopping.catch(()=>{});
      else await app?.stop();
      rmSync(dir,{recursive:true,force:true});
    }
  },15000);
});
