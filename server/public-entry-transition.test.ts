// @vitest-environment node
// A transição proposta não instala nem executa Nginx. Servidores reais da app
// em loopback, origens .invalid, diretórios descartáveis e nenhuma entrega real.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { config } from './config';
import { start } from './app';
import { TERMS } from '../core/terms';

const dir=mkdtempSync(join(tmpdir(),'lusorae-entry-model-'));
const origin='https://public.example.invalid',reviewOrigin='https://review.example.invalid';
const secret=()=>randomBytes(32).toString('hex');
const password='Fixture!'+secret(),reviewPassword='Fixture!'+secret();
type App=Awaited<ReturnType<typeof start>>;
let normal:App|undefined,review:App|undefined;
const registration=(handle:string,pass:string)=>({name:'Pessoa sintética '+handle,handle,birth:'1990-01-01',contact:handle+'@example.invalid',password:pass,termsVersion:TERMS});
async function isolated(name:string,url:string){
 const data=join(dir,name),web=join(data,'web');mkdirSync(web,{recursive:true});
 writeFileSync(join(web,'index.html'),'moldura sintética '+name);mkdirSync(join(web,'assets'));writeFileSync(join(web,'assets','sample-a.js'),'// fixture');
 const app=await start({...config,production:true,adultBetaOnly:true,port:0,bindHost:'127.0.0.1',url,extraOrigins:[],trustProxy:true,trustedProxyIPs:['127.0.0.1','::1'],proxyPrivate:false,
   dir:data,media:join(data,'media'),web,database:undefined,expectedDatabaseBackend:'sqlite',mediaInDb:false,backupDir:undefined,backupKey:undefined,otpKey:secret(),totpKey:secret(),
   admin:undefined,allowFirstAdmin:false,limits:true,smtp:undefined,from:'',twilio:undefined,google:undefined,apple:undefined,ai:undefined,ice:[],turn:undefined,childSafetyAlerts:false},
   {deliver:async()=>{},weather:async()=>({city:'synthetic',lost:true})});
 return app;
}
function browser(app:App,url:string){
 let cookie='';
 async function send(path:string,body?:unknown,opts:{origin?:string;cookie?:string;method?:string}={}){
  const result=await fetch('http://127.0.0.1:'+app.port+path,{redirect:'manual',method:opts.method??(body===undefined?'GET':'POST'),headers:{host:new URL(url).host,origin:opts.origin??url,'x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1',cookie:opts.cookie??cookie,...(body!==undefined&&{'content-type':'application/json'})},...(body!==undefined&&{body:JSON.stringify(body)})});
  const next=result.headers.getSetCookie().find(c=>c.startsWith('__Host-contas='));if(next)cookie=next.split(';')[0]!;
  return result;
 }
 return {send,auth:(n:string,b:unknown=null)=>send('/api/auth/'+n,b),rpc:(n:string,b:unknown=null)=>send('/api/rpc/'+n,b),cookie:()=>cookie};
}
beforeAll(async()=>{
 normal=await isolated('public',origin);review=await isolated('review',reviewOrigin);
 expect((await browser(normal,origin).auth('register',registration('fixturepublica',password))).status).toBe(200);
 expect((await browser(review,reviewOrigin).auth('register',registration('fixturerevisao',reviewPassword))).status).toBe(200);
 // Estado sintético equivalente à pausa administrativa sem prazo; não mexe
 // na interface, não executa uma alteração administrativa em produção.
 normal.db.site.put({id:'contas',text:'Inscrições em pausa neste ensaio.',at:Date.now(),by:'fixture'});await normal.settle();
});
afterAll(async()=>{try{await Promise.all([normal?.stop(),review?.stop()]);}finally{rmSync(dir,{recursive:true,force:true});}});

it('entrada pública normal não desafia Basic; apenas a sessão legítima abre a API',async()=>{
 const visitor=browser(normal!,origin);
 const entry=await visitor.send('/entrar');expect(entry.status).toBe(200);expect(entry.headers.has('www-authenticate')).toBe(false);expect(await entry.text()).toContain('moldura sintética public');
 expect((await visitor.send('/')).status).toBe(200);expect((await visitor.send('/assets/sample-a.js')).status).toBe(200);
 const initial=await visitor.auth('state');expect(initial.status).toBe(200);expect(initial.headers.get('cache-control')).toBe('no-store');const state=await initial.json();expect(state.me).toBeUndefined();expect(state.accounts).toEqual([]);expect(state.registrationClosed).toBe(true);
 const denied=await visitor.rpc('getMe');expect(denied.status).toBe(401);expect(denied.headers.has('www-authenticate')).toBe(false);expect(denied.headers.get('cache-control')).toBe('no-store');
 const media=await visitor.send('/media/fixture-inexistente');expect(media.status).toBe(404);expect(media.headers.get('cache-control')).toBe('no-store');
 // Estes dois endpoints têm resposta própria sem sessão na aplicação. O
 // modelo Nginx reserva-os; este teste não executa nem abre essa rota real.
 expect((await visitor.send('/saude')).status).toBe(200);expect((await visitor.send('/transparencia.json')).status).toBe(200);
 expect((await visitor.send('/api/auth/state',null,{origin:reviewOrigin})).status).toBe(403);
 expect((await visitor.auth('login',{who:'fixturepublica',password})).status).toBe(200);expect(visitor.cookie()).toContain('__Host-contas=');
 expect(await (await visitor.rpc('getMe')).json()).toMatchObject({handle:'fixturepublica',role:'pessoa'});
 expect((await visitor.rpc('getPanel',{days:7})).status).toBe(403);
 expect((await visitor.auth('logout')).status).toBe(200);expect((await visitor.rpc('getMe')).status).toBe(401);
});
it('travão permanente impede inscrições novas sem impedir entrada de conta existente',async()=>{
 const visitor=browser(normal!,origin),before=normal!.db.users.size;
 const result=await visitor.auth('register',registration('fixturebloqueada','Fixture!'+secret()));
 expect(result.status).toBe(403);expect((await result.json()).error).toMatch(/pausa/);expect(normal!.db.users.size).toBe(before);
 expect((await visitor.auth('login',{who:'fixturepublica',password})).status).toBe(200);
 expect(normal!.db.site.get('contas')?.until).toBeUndefined();
});
it('origens e bases independentes: a sessão de revisão não se torna sessão real',async()=>{
 const real=browser(normal!,origin),test=browser(review!,reviewOrigin);
 expect((await (await test.auth('state')).json()).registrationClosed).toBe(false);
 expect((await real.auth('login',{who:'fixturepublica',password})).status).toBe(200);
 expect((await test.auth('login',{who:'fixturerevisao',password:reviewPassword})).status).toBe(200);
 expect(await (await test.rpc('getMe')).json()).toMatchObject({handle:'fixturerevisao',role:'pessoa'});
 expect((await test.send('/api/rpc/getMe',null,{cookie:real.cookie()})).status).toBe(401);
 expect((await real.send('/api/rpc/getMe',null,{cookie:test.cookie()})).status).toBe(401);
 expect((await test.send('/api/auth/state',null,{origin, cookie:''})).status).toBe(403);
 expect(normal!.db.users.by('handle','fixturerevisao')).toHaveLength(0);
 expect(review!.db.users.by('handle','fixturepublica')).toHaveLength(0);
});
