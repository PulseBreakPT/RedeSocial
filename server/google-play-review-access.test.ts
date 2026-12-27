// @vitest-environment node
// Ensaio local das duas barreiras; não é uma configuração Nginx nem uma conta de revisão real.
import { createServer, request } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { TERMS } from '../core/terms';
import { start } from './app';
import { config } from './config';

let app: Awaited<ReturnType<typeof start>> | undefined;
const data=mkdtempSync(join(tmpdir(),'lusorae-review-synthetic-'));
const secret=()=>randomBytes(24).toString('hex');
const gate=`Basic ${Buffer.from(`synthetic-review:${secret()}`).toString('base64')}`;
const proxy=createServer((q,r)=>{
  // Modelo da raiz pública da demonstração e de /entrar protegido. Não seguir redirects.
  if(q.url==='/'&&(q.method==='GET'||q.method==='HEAD')){r.writeHead(302,{location:'https://demo.lusorae.pt/','cache-control':'no-store'});r.end();return;}
  if(q.headers.authorization!==gate){r.writeHead(401,{'www-authenticate':'Basic realm="Lusorae - Beta privada"','cache-control':'no-store'});r.end();return;}
  if(!app){r.writeHead(503);r.end();return;}
  // A credencial Basic não chega à app, tal como o proxy de produção deve assegurar.
  const headers={...q.headers};delete headers.authorization;
  const upstream=request({hostname:'127.0.0.1',port:app.port,path:q.url,method:q.method,headers},res=>{r.writeHead(res.statusCode??502,res.headers);res.pipe(r);});
  upstream.on('error',()=>{r.writeHead(502);r.end();});q.pipe(upstream);
});
let origin='';
beforeAll(async()=>{
  await new Promise<void>((ok,no)=>{proxy.once('error',no);proxy.listen(0,'127.0.0.1',ok);});
  const addr=proxy.address();if(!addr||typeof addr==='string')throw Error('Proxy local indisponível.');
  origin=`http://127.0.0.1:${addr.port}`;
  const web=join(data,'web');mkdirSync(web);writeFileSync(join(web,'index.html'),'fixture sintética');
  app=await start({...config,production:false,port:0,bindHost:'127.0.0.1',url:origin,extraOrigins:[],trustProxy:false,trustedProxyIPs:[],proxyPrivate:false,
    dir:data,media:join(data,'media'),web,database:undefined,mediaInDb:false,backupDir:undefined,backupKey:undefined,otpKey:undefined,totpKey:undefined,
    admin:undefined,allowFirstAdmin:false,limits:true,smtp:undefined,from:'',twilio:undefined,google:undefined,apple:undefined,ai:undefined,ice:[],turn:undefined},
    {deliver:async()=>{},weather:async()=>({city:'synthetic',lost:true})});
});
afterAll(async()=>{try{await app?.stop();}finally{await new Promise<void>(ok=>proxy.close(()=>ok()));rmSync(data,{recursive:true,force:true});}});
function client(){
  let cookie='';
  async function send(path:string,body?:unknown,useGate=true){
    const r=await fetch(origin+path,{redirect:'manual',method:body===undefined?'GET':'POST',headers:{origin,...(useGate&&{authorization:gate}),...(cookie&&{cookie}),...(body!==undefined&&{'content-type':'application/json'})},...(body!==undefined&&{body:JSON.stringify(body)})});
    const next=r.headers.getSetCookie().at(-1);if(next)cookie=next.split(';')[0]!;return r;
  }
  return {send,auth:(n:string,b:unknown=null)=>send('/api/auth/'+n,b),rpc:(n:string,b:unknown=null)=>send('/api/rpc/'+n,b)};
}
const registration=(handle:string,password:string)=>({termsVersion:TERMS,name:'Pessoa sintética '+handle,handle,birth:'1990-01-01',contact:`${handle}@example.invalid`,password});
it('entrada do wrapper, Basic e conta normal são independentes; login de revisão reutilizável não dá admin',async()=>{
  const primary=client(),password='Teste!'+secret(),handle='testerevisor';
  const root=await primary.send('/',undefined,false);expect(root.status).toBe(302);expect(root.headers.get('location')).toBe('https://demo.lusorae.pt/');
  const denied=await primary.send('/entrar',undefined,false);expect(denied.status).toBe(401);expect(denied.headers.get('www-authenticate')).toContain('Basic');
  expect((await primary.send('/entrar')).status).toBe(200);
  const appDenied=await primary.rpc('getMe');expect(appDenied.status).toBe(401);expect(appDenied.headers.has('www-authenticate')).toBe(false);
  expect((await primary.auth('register',registration(handle,password))).status).toBe(200);
  expect(await (await primary.rpc('getMe')).json()).toMatchObject({handle,role:'pessoa',verified:false});
  expect((await primary.rpc('getPanel',{days:7})).status).toBe(403);
  expect((await primary.send('/api/rpc/getMe',null,false)).status).toBe(401);
  expect((await primary.auth('logout')).status).toBe(200);
  expect((await primary.rpc('getMe')).status).toBe(401);
  for(let i=0;i<2;i++){
    const fresh=client();expect((await fresh.auth('login',{who:handle,password})).status).toBe(200);
    expect(await (await fresh.rpc('getMe')).json()).toMatchObject({handle,role:'pessoa'});
    expect((await fresh.rpc('getPanel',{days:7})).status).toBe(403);
    expect((await fresh.auth('logout')).status).toBe(200);
  }
  // Conta descartável própria para demonstrar a eliminação sem perder a de revisão.
  const disposable=client(),disposablePassword='Teste!'+secret(),other='testeapagar';
  expect((await disposable.auth('register',registration(other,disposablePassword))).status).toBe(200);
  expect((await disposable.auth('deleteAccount',{handle,proof:disposablePassword})).status).toBe(400);
  expect((await disposable.auth('deleteAccount',{handle:other,proof:disposablePassword})).status).toBe(200);
  expect((await client().auth('login',{who:other,password:disposablePassword})).status).toBe(403);
  expect((await client().auth('login',{who:handle,password})).status).toBe(200);
});
