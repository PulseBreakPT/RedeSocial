// @vitest-environment node
// Disposable loopback regression; uses real auth and a synthetic database, no network providers.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { TERMS } from '../core/terms';
import { config } from './config';
import { start } from './app';
const dir = mkdtempSync(join(tmpdir(), 'lusorae-closed-signup-test-')), origin = 'http://rede.test';
let app: Awaited<ReturnType<typeof start>>;
beforeAll(async () => { const web=join(dir,'web'); mkdirSync(web); writeFileSync(join(web,'index.html'),'entrada sintética'); app=await start({...config,production:false,adultBetaOnly:true,url:origin,port:0,bindHost:'127.0.0.1',extraOrigins:[],trustProxy:false,trustedProxyIPs:[],proxyPrivate:false,dir,web,media:join(dir,'media'),database:undefined,mediaInDb:false,backupDir:undefined,backupKey:undefined,otpKey:undefined,totpKey:undefined,admin:undefined,allowFirstAdmin:false,limits:true,smtp:undefined,from:'',twilio:undefined,google:undefined,apple:undefined,ai:undefined,ice:[],turn:undefined},{weather:async()=>({city:'synthetic',lost:true})}); });
afterAll(async()=>{ await app?.stop(); rmSync(dir,{recursive:true,force:true}); });
const pw='Synthetic-only!938574-no-production';
const registration=(handle:string)=>({name:'Pessoa fictícia',handle,birth:'1990-01-01',contact:handle+'@example.invalid',password:pw,termsVersion:TERMS});
const browser=()=>{let cookie='';return {async post(path:string,input:unknown=null){const r=await fetch('http://127.0.0.1:'+app.port+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(input)}); const next=r.headers.getSetCookie().at(-1); if(next) cookie=next.split(';')[0]!; return {status:r.status,headers:r.headers,data:await r.json()};}, cookie:()=>cookie};};
it('sem Basic no servidor local, o travão existente impede inscrição mas preserva login existente e fronteiras da app',async()=>{
 const old=browser(), anon=browser();
 const registered=await old.post('/api/auth/register',registration('fixtureantiga')); expect(registered.status).toBe(200);
 const existing=registered.data.user;
 // Seed exactly the operational brake record, synthetic isolated database only.
 app.db.site.put({id:'contas',text:'Inscrições temporariamente fechadas.',by:existing,at:Date.now()}); await app.settle();
 const page=await fetch('http://127.0.0.1:'+app.port+'/entrar');expect(page.status).toBe(200);expect(page.headers.has('www-authenticate')).toBe(false);await page.text();
 const before=app.db.users.size, creds=app.vault.creds.size;
 const denied=await anon.post('/api/auth/register',registration('fixturebloqueada'));expect(denied.status).toBe(403);expect(denied.data.error).toContain('Inscrições temporariamente fechadas');
 expect(app.db.users.size).toBe(before);expect(app.vault.creds.size).toBe(creds);
 expect(anon.cookie()).toBe('');
 const state=await anon.post('/api/auth/state');expect(state.status).toBe(200);expect(state.data.me).toBeUndefined();expect(state.data.methods.adultBetaOnly).toBe(true);
 expect(state.data.registrationClosed).toBe(true);
 expect(state.data).not.toHaveProperty('brake');expect(JSON.stringify(state.data)).not.toContain('Inscrições temporariamente fechadas.');
 const privateResult=await anon.post('/api/rpc/getMe');expect(privateResult.status).toBe(401);expect(privateResult.headers.has('www-authenticate')).toBe(false);
 const media=await fetch('http://127.0.0.1:'+app.port+'/media/ficheiro-sintetico-inexistente');expect(media.status).toBe(404);await media.text();
 const ws=new WebSocket('ws://127.0.0.1:'+app.port+'/api/vivo',{origin});
 await expect(new Promise((resolve,reject)=>{ws.once('unexpected-response',(_request,res)=>{res.resume();resolve(res.statusCode);});ws.once('open',()=>{ws.close();reject(new Error('WebSocket não bloqueado'));});ws.once('error',reject);})).resolves.toBe(401);
 await old.post('/api/auth/logout');const entered=await old.post('/api/auth/login',{who:'fixtureantiga',password:pw});expect(entered.status).toBe(200);
 expect((await old.post('/api/rpc/getMe')).data.handle).toBe('fixtureantiga');
 expect((await old.post('/api/auth/state')).data.registrationClosed).toBe(true);
 app.db.site.del('contas');await app.settle();
 expect((await anon.post('/api/auth/state')).data.registrationClosed).toBe(false);
}, 45000);
