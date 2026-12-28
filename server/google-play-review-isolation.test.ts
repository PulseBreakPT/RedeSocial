// @vitest-environment node
// Dois servidores 100% sintéticos, mesmo origin, duas identidades de gateway distintas.
// Não usa a VPS, não autoriza produção, não reproduz o Nginx nem cria contas externas.
import { createServer, request } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { totp } from '../core/auth';
import { TERMS } from '../core/terms';
import { start } from './app';
import { config } from './config';

const secret=()=>randomBytes(24).toString('hex');
const root=mkdtempSync(join(tmpdir(),'lusorae-review-isolation-'));
const gates={normal:'Basic '+Buffer.from('fixture-normal:'+secret()).toString('base64'),review:'Basic '+Buffer.from('fixture-review:'+secret()).toString('base64')};
type App=Awaited<ReturnType<typeof start>>;
const apps:Partial<Record<keyof typeof gates,App>>={},mail:Map<string,string>=new Map();
const proxy=createServer((q,r)=>{
 const key=q.headers.authorization===gates.normal?'normal':q.headers.authorization===gates.review?'review':undefined;
 if(!key){r.writeHead(401,{'www-authenticate':'Basic realm="Lusorae fixture"','cache-control':'no-store'});r.end();return;}
 const target=apps[key];if(!target){r.writeHead(503);r.end();return;}
 const headers={...q.headers};delete headers.authorization;delete headers['x-forwarded-user'];delete headers['x-review'];
 const upstream=request({hostname:'127.0.0.1',port:target.port,path:q.url,method:q.method,headers},res=>{r.writeHead(res.statusCode??502,res.headers);res.pipe(r);});
 upstream.on('error',()=>{r.writeHead(502);r.end();});q.pipe(upstream);
});
let origin='';
beforeAll(async()=>{
 await new Promise<void>((ok,no)=>{proxy.once('error',no);proxy.listen(0,'127.0.0.1',ok);});
 const address=proxy.address();if(!address||typeof address==='string')throw Error('Gateway não disponível.');origin='http://127.0.0.1:'+address.port;
 for(const name of ['normal','review'] as const){
  const dir=join(root,name),web=join(dir,'web');mkdirSync(web,{recursive:true});writeFileSync(join(web,'index.html'),'mesma release sintética');
  apps[name]=await start({...config,production:false,adultBetaOnly:true,port:0,bindHost:'127.0.0.1',url:origin,extraOrigins:[],trustProxy:false,trustedProxyIPs:[],proxyPrivate:false,
   dir,media:join(dir,'media'),web,database:undefined,mediaInDb:false,backupDir:undefined,backupKey:undefined,otpKey:undefined,totpKey:undefined,
   admin:name==='review'?'stafffixture@example.invalid':undefined,allowFirstAdmin:false,limits:true,smtp:undefined,from:'',twilio:undefined,google:undefined,apple:undefined,ai:undefined,ice:[],turn:undefined},
   {deliver:async(to,_subject,body)=>{const code=body.match(/Código: (\d{6})/)?.[1];if(code&&name==='review')mail.set(to,code);},weather:async()=>({city:'synthetic',lost:true})});
 }
});
afterAll(async()=>{try{for(const app of Object.values(apps))await app?.stop();}finally{await new Promise<void>(ok=>proxy.close(()=>ok()));rmSync(root,{recursive:true,force:true});}});
function client(realm:keyof typeof gates,initialCookie=''){
 let cookie=initialCookie;
 const send=async(path:string,body:unknown,extra:Record<string,string>={})=>{
  const res=await fetch(origin+path,{method:'POST',headers:{origin,authorization:gates[realm],cookie,'content-type':'application/json',...extra},body:JSON.stringify(body)});
  for(const c of res.headers.getSetCookie())cookie=c.split(';')[0]!;return {status:res.status,data:res.headers.get('content-type')?.includes('json')?await res.json():undefined};
 };
 return {send,auth:(n:string,b:unknown={})=>send('/api/auth/'+n,b),rpc:(n:string,b:unknown={})=>send('/api/rpc/'+n,b),cookie:()=>cookie};
}
const registration=(handle:string,password:string)=>({name:'Pessoa sintética '+handle,handle,contact:handle+'@example.invalid',birth:'1990-01-01',password,termsVersion:TERMS});
it('o staff de revisão com 2FA mantém os privilégios apenas no ambiente sintético separado',async()=>{
 const normal=client('normal'),userPassword='Fixture!'+secret(),normalReg=await normal.auth('register',registration('fixtureinterna',userPassword));
 expect(normalReg.status).toBe(200);const normalID=normalReg.data.user;
 const staff=client('review'),staffPassword='Fixture!'+secret(),staffReg=await staff.auth('register',registration('stafffixture',staffPassword));expect(staffReg.status).toBe(200);
 expect((await staff.rpc('getPanel',{days:7})).status).toBe(403);
 const code=mail.get('stafffixture@example.invalid');expect(code).toMatch(/^\d{6}$/);expect((await staff.auth('contactConfirm',{to:'stafffixture@example.invalid',code})).status).toBe(200);
 expect((await staff.rpc('getMe')).data.role).toBe('admin');expect((await staff.rpc('getPanel',{days:7})).status).toBe(403);
 const setup=await staff.auth('totpStart',{proof:staffPassword});expect(setup.status).toBe(200);
 const enabled=await staff.auth('totpOn',{code:await totp(setup.data.key,Math.floor(Date.now()/30000))});expect(enabled.status).toBe(200);
 const reviewUser=client('review'),reviewReg=await reviewUser.auth('register',registration('fixturepublica','Fixture!'+secret()));expect(reviewReg.status).toBe(200);
 expect((await reviewUser.rpc('getPanel',{days:7})).status).toBe(403);
 expect((await staff.rpc('getPanel',{days:7})).data.people).toBe(2);
 const list=await staff.rpc('getAccounts',{q:'',show:'todas',sort:'novas',take:50});expect(list.status).toBe(200);expect(JSON.stringify(list.data)).not.toContain('fixtureinterna');expect(JSON.stringify(list.data)).toContain('fixturepublica');
 expect((await staff.rpc('setRole',{who:normalID,role:'admin'})).status).not.toBe(200);
 // Cookie, conta ou cabeçalho de outro ambiente nunca concede acesso, nem eleva permissões.
 expect((await client('normal',staff.cookie()).rpc('getPanel',{days:7})).status).toBe(401);
 expect((await client('review',normal.cookie()).rpc('getMe')).status).toBe(401);
 expect((await normal.send('/api/rpc/getPanel',{days:7},{'x-review':'true','x-forwarded-user':'stafffixture'})).status).toBe(403);
 expect((await client('normal').auth('login',{who:'stafffixture',password:staffPassword})).status).toBe(403);
 expect((await client('review').auth('login',{who:'fixtureinterna',password:userPassword})).status).toBe(403);
 expect(apps.normal?.db.users.get(normalID)?.role).toBe('pessoa');expect(apps.normal?.db.users.all()).toHaveLength(1);
 expect((await staff.auth('logout')).status).toBe(200);
 const fresh=client('review'),login=await fresh.auth('login',{who:'stafffixture',password:staffPassword});expect(login.data.need).toBe('codigo');expect((await fresh.rpc('getPanel',{days:7})).status).toBe(401);
 expect((await fresh.auth('second',{flow:login.data.flow,code:enabled.data.codes[0]})).status).toBe(200);expect((await fresh.rpc('getPanel',{days:7})).data.people).toBe(2);
});
