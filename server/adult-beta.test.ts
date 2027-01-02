// @vitest-environment node
import { afterAll, beforeAll, expect, it } from 'vitest';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { TERMS } from '../core/terms';
import { start } from './app';
import { config } from './config';

const dir=mkdtempSync(join(tmpdir(),'lusorae-adult-beta-')),origin='http://rede.test';
let app:Awaited<ReturnType<typeof start>>;
beforeAll(async()=>{mkdirSync(join(dir,'web'));writeFileSync(join(dir,'web','index.html'),'entrada');app=await start({...config,url:origin,port:0,bindHost:'127.0.0.1',production:false,adultBetaOnly:true,database:undefined,mediaInDb:false,dir,web:join(dir,'web'),media:join(dir,'media'),allowFirstAdmin:false,limits:false});});
afterAll(async()=>{await app?.stop();rmSync(dir,{recursive:true,force:true});});
function browser(){let cookie='';const send=async(path:string,body:unknown)=>{const r=await fetch('http://127.0.0.1:'+app.port+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)});for(const c of r.headers.getSetCookie())cookie=c.split(';')[0]!;return {status:r.status,data:await r.json()};};return {auth:(name:string,body:unknown={})=>send('/api/auth/'+name,body),rpc:(name:string,body:unknown={})=>send('/api/rpc/'+name,body),cookie:()=>cookie};}
const birth=(years:number)=>{const now=new Date(); now.setUTCFullYear(now.getUTCFullYear()-years);return now.toISOString().slice(0,10);};
const register=(handle:string,date:string)=>({name:'Pessoa Teste',handle,birth:date,contact:handle+'@example.invalid',password:'credencial-sintetica-forte-987654',termsVersion:TERMS});
it('recusa menores e datas inválidas antes de criar conta ou sessão; aceita precisamente 18 anos',async()=>{
 const b=browser();expect((await b.auth('state')).data.methods.adultBetaOnly).toBe(true);
 for(const [handle,date] of [['menor',birth(17)],['invalida','2001-02-31'],['futura','2999-01-01']]){expect(await b.auth('register',register(handle!,date!))).toMatchObject({status:403});}
 expect(app.db.users.size).toBe(0);expect(app.vault.creds.size).toBe(0);expect(b.cookie()).toBe('');
 expect(await b.auth('register',register('menor',birth(20)))).toMatchObject({status:403});expect(app.db.users.size).toBe(0);
 const kept=app.vault.codes.all().filter(k=>k.id.startsWith('idade:'));expect(JSON.stringify(kept)).not.toContain('menor@');
 const adult=await b.auth('register',register('adulta',birth(18)));expect(adult.status).toBe(200);expect((await b.rpc('getMe')).data.age).toBe(18);
});
it('contas anteriores mantêm autenticação, apoio, exportação e apagamento mas não funcionalidades sociais nem WebSocket',async()=>{
 const b=browser(),r=await b.auth('register',register('anterior',birth(20)));expect(r.status).toBe(200);const id=r.data.user;
 // Apenas um fixture descartável: simula uma conta preexistente antes da mudança de política.
 app.db.users.patch(id,{birth:birth(17)});
 expect((await b.rpc('getMe')).data.minor).toBe(true);
 expect((await b.rpc('getPeople')).status).toBe(403);expect((await b.rpc('getFeed',{scope:'inicio'})).status).toBe(403);
 expect((await b.auth('matchContacts',{})).status).toBe(403);expect((await b.rpc('exportData')).status).toBe(200);
 expect((await b.rpc('getMyHelpRequests')).status).toBe(200);expect((await b.auth('security')).status).toBe(200);
 const ws=new WebSocket('ws://127.0.0.1:'+app.port+'/api/vivo',{origin,headers:{cookie:b.cookie()}});
 await expect(new Promise((resolve,reject)=>{ws.once('unexpected-response',(_request,res)=>{res.resume();resolve(res.statusCode);});ws.once('open',()=>{ws.close();reject(new Error('WebSocket não bloqueado'));});ws.once('error',reject);})).resolves.toBe(401);
 await b.auth('logout');expect((await b.auth('login',{who:'anterior',password:'credencial-sintetica-forte-987654'})).status).toBe(200);
 expect((await b.rpc('getFeed',{scope:'inicio'})).status).toBe(403);expect((await b.auth('deleteAccount',{handle:'anterior',proof:'credencial-sintetica-forte-987654'})).status).toBe(200);expect(app.db.users.get(id)).toBeUndefined();
});
