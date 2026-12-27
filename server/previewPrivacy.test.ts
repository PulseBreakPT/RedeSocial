// @vitest-environment node
import { EventEmitter } from 'node:events';
import https from 'node:https';
import http from 'node:http';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TERMS } from '../core/terms';
import { start } from './app';
import { config } from './config';
import { preview, previewTarget } from './services';

afterEach(()=>vi.restoreAllMocks());

describe('privacidade das ligações externas',()=>{
 it('exige HTTPS/443 e recusa credenciais, query, fragmentos inclusive vazios',()=>{
  for(const raw of ['http://example.invalid/','https://example.invalid:80/','https://example.invalid:8443/','https://ana:secret@example.invalid/','https://example.invalid/path?secret=1','https://example.invalid/path?','https://example.invalid/path#s','https://example.invalid/path#'])
   expect(previewTarget(new URL(raw)),raw).toBe(false);
  for(const raw of ['https://example.invalid/','https://example.invalid:443/path']) expect(previewTarget(new URL(raw)),raw).toBe(true);
 });

 it('não toca sequer no transporte para destinos recusados',async()=>{
  const requested=vi.spyOn(https,'get').mockImplementation(()=>{throw Error('rede não autorizada no teste');});
  for(const raw of ['http://example.invalid/','https://example.invalid:80/','https://ana:secret@example.invalid/','https://example.invalid/path?secret=1','https://example.invalid/path#s','https://127.0.0.1/','https://[::1]/'])
   expect(await preview(raw)).toBeUndefined();
  expect(requested).not.toHaveBeenCalled();
 });

 it('não segue redirecionamentos para HTTP, query, credenciais ou fragmento',async()=>{
  const destinations=['http://example.invalid/','https://example.invalid/?segredo=1','https://a:b@example.invalid/','/path#segredo'];
  let at=0;
  // Só um objeto de resposta sintético: nunca se abre uma ligação ou resolve DNS.
  const requested=vi.spyOn(https,'get').mockImplementation(((...args:unknown[])=>{
   const callback=args.at(-1) as (r:unknown)=>void;
   const request=new EventEmitter() as EventEmitter & {destroy:()=>void};
   request.destroy=()=>request.emit('close');
   const target=destinations[at++]!;
   queueMicrotask(()=>{callback({statusCode:302,headers:{location:target},destroy:()=>{request.emit('close');}});});
   return request;
  }) as typeof https.get);
  for(let i=0;i<destinations.length;i++)expect(await preview('https://redirect.example.invalid/'+i)).toBeUndefined();
  expect(requested).toHaveBeenCalledTimes(destinations.length);
 });

 it('arranque normal guarda somente cartão local, inclusive em rascunho e link privado, sem pedido externo',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'lusorae-preview-privacy-')),web=join(dir,'web');mkdirSync(web,{mode:0o700});
  const externalHttps=vi.spyOn(https,'get').mockImplementation(()=>{throw Error('rede não autorizada no teste');});
  const externalHttp=vi.spyOn(http,'get').mockImplementation(()=>{throw Error('rede não autorizada no teste');});
  const origin='http://rede.test';
  let app:Awaited<ReturnType<typeof start>>|undefined;
  try {
   // SQLite descartável, não apontar a configuração da máquina para uma DB real.
   app=await start({...config,production:false,port:0,bindHost:'127.0.0.1',url:origin,dir,web,media:join(dir,'media'),database:undefined,mediaInDb:false,trustProxy:false,limits:false},{deliver:async()=>{}});
   let cookie='';
   const post=async(path:string,input:unknown)=>{const response=await fetch('http://127.0.0.1:'+app!.port+path,{method:'POST',headers:{origin,'content-type':'application/json',cookie},body:JSON.stringify(input)});
    for(const c of response.headers.getSetCookie())cookie=c.split(';')[0]!;
    expect(response.status,path).toBe(200);return response.json();
   };
   await post('/api/auth/register',{termsVersion:TERMS,name:'Pessoa sintética',handle:'previewteste',birth:'1990-01-01',contact:'previewteste@example.invalid',password:'segredo-forte-fiavel-sintetico'});
   const urls=['https://privado.example.invalid/path','https://privado.example.invalid/path?token=sintetico','http://privado.example.invalid/path'];
   for(let i=0;i<urls.length;i++)await post('/api/rpc/publish',{text:'Ligação '+urls[i]!,audience:'amigos',media:[],...(i===1&&{draft:true})});
   const links=app.db.posts.all().map(p=>p.link);
   expect(links).toEqual(urls.map(url=>({url,title:'privado.example.invalid',site:'privado.example.invalid'})));
   expect(app.db.posts.all().some(p=>p.status==='rascunho')).toBe(true);
   expect(externalHttps).not.toHaveBeenCalled();expect(externalHttp).not.toHaveBeenCalled();
  }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
 });
});
