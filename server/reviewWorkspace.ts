// An explicitly selected, synthetic workspace. Never imported by server/main.ts.
// Same application and security controls; no real delivery provider or shared database.
import { createServer, type Server } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { chmodSync, chownSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createServer as createStreamServer, connect as connectStream, type Socket } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { start } from './app';
import type { Config } from './config';
import { TERMS } from '../core/terms';
import { totp } from '../core/auth';
import { protectTotp } from './totpProtection';
import { verify } from './services';
import { isolatedReviewWeather } from './reviewWeather';

export const FIXTURES = Object.freeze({
  principal: {handle:'ensaio.principal',label:'Main test account',role:'pessoa'},
  parceiro: {handle:'ensaio.parceiro',label:'Companion test account',role:'pessoa'},
  apagavel: {handle:'ensaio.apagavel',label:'Disposable deletion test account',role:'pessoa'},
  equipa: {handle:'ensaio.equipa',label:'Synthetic staff account',role:'admin'},
} as const);
export type Fixture = keyof typeof FIXTURES;
const names = Object.keys(FIXTURES) as Fixture[];
const contact = (fixture:Fixture)=>FIXTURES[fixture].handle+'@example.invalid';
export type ReviewSecrets = {version:1; otpKey:string; totpKey:string; helperToken:string; passwords:Record<Fixture,string>};
const material=()=>randomBytes(32).toString('hex');
const isMaterial=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export const createReviewSecrets=():ReviewSecrets=>({version:1,otpKey:material(),totpKey:material(),helperToken:material(),passwords:Object.fromEntries(names.map(k=>[k,'T3st!'+material()])) as Record<Fixture,string>});
export function validateReviewSecrets(raw:unknown):ReviewSecrets{
  const v=raw as ReviewSecrets;
  if(!v||v.version!==1||!isMaterial(v.otpKey)||!isMaterial(v.totpKey)||!isMaterial(v.helperToken)||!v.passwords||names.some(k=>typeof v.passwords[k]!=='string'||!/^T3st![a-f0-9]{64}$/.test(v.passwords[k]))||new Set([v.otpKey,v.totpKey,v.helperToken,...Object.values(v.passwords)]).size!==names.length+3||Object.keys(v.passwords).length!==names.length)throw Error('Invalid synthetic fixture credentials.');
  return v;
}
export function readReviewSecrets(path:string):ReviewSecrets{
  const s=lstatSync(path);if(!s.isFile()||s.nlink!==1||(s.mode&0o077)!==0||(typeof process.getuid==='function'&&s.uid!==process.getuid()))throw Error('Fixture secrets must be a private regular file owned by the synthetic process.');
  return validateReviewSecrets(JSON.parse(readFileSync(path,'utf8')));
}
export function reviewConfig(dir:string,web:string,secrets:ReviewSecrets,port:number,prefixMode=false):Config{
  validateReviewSecrets(secrets);
  if(!Number.isSafeInteger(port)||port<0||port>65535)throw Error('Invalid isolated port.');
  if(resolve(dir)===resolve(web))throw Error('Data and release paths must differ.');
  return {
    production:true,nudity:true,reviseEvery:undefined,adultBetaOnly:true,registrationClosedByConfig:false,...(prefixMode&&{reviewPrefix:true as const}),trustedProxyIPs:['127.0.0.1','::1'],proxyPrivate:false,
    port,bindHost:'127.0.0.1',url:'https://lusorae.pt',extraOrigins:[],site:'Lusorae',
    dir,web,trustProxy:true,database:undefined,expectedDatabaseBackend:'sqlite',databaseSsl:true,mediaInDb:false,media:join(dir,'media'),
    maxUpload:100*1024*1024,quota:2000*1024*1024,backupDir:undefined,backupKey:undefined,otpKey:secrets.otpKey,totpKey:secrets.totpKey,
    admin:contact('equipa'),allowFirstAdmin:false,limits:true,smtp:undefined,from:'',twilio:undefined,google:undefined,apple:undefined,ai:undefined,ice:[{urls:'stun:stun.l.google.com:19302'}],turn:undefined,
  };
}
// Reserved RFC 2606 example.invalid identities only. Nothing is sent outside this process.
// We intentionally keep only the latest six-digit verification code per known fixture for <=10m.
function fixtureInbox(now=Date.now){
  const codes=new Map<Fixture,{code:string;expires:number}>();
  return {
    async deliver(to:string,_subject:string,body:string){
      const name=names.find(k=>contact(k)===to);
      const code=body.match(/(?:^|\n)Código: (\d{6})(?:\n|$)/)?.[1];
      if(name&&code)codes.set(name,{code,expires:now()+10*60_000});
    },
    code(k:Fixture){const v=codes.get(k);return v&&v.expires>now()?v.code:undefined;},
    clear(k:Fixture){codes.delete(k);},
  };
}
type App=Awaited<ReturnType<typeof start>>;
type Inbox=ReturnType<typeof fixtureInbox>;
type Runtime={app:App;inbox:Inbox;cfg:Config};
export async function beginReviewWorkspace(opts:{dir:string;web:string;secrets:ReviewSecrets;port:number;prefixMode?:boolean}):Promise<Runtime>{
 const cfg=reviewConfig(opts.dir,opts.web,opts.secrets,opts.port,opts.prefixMode),inbox=fixtureInbox();
 // PrivateNetwork remains mandatory: only visibly labelled, deterministic forecast fixtures.
 // No real weather source, geolocation, external email or remote push delivery is contacted.
 const app=await start(cfg,{deliver:inbox.deliver,weather:isolatedReviewWeather(cfg)});
 return {app,inbox,cfg};
}
// Provision by the real HTTP registration/contact confirmation/MFA flows, never direct privilege writes.
function provisionClient(app:App){
 let cookie='';
 const call=async(path:string,body:unknown)=>{
  const result=await fetch('http://127.0.0.1:'+app.port+path,{method:'POST',headers:{host:'lusorae.pt',origin:'https://lusorae.pt','x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1',cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  const sc=result.headers.getSetCookie();if(sc.length)cookie=sc[0]!.split(';')[0]!;
  if(!result.ok)throw Error('Fixture provisioning failed at '+path+' ('+result.status+').');
  return result.json();
 };
 return {auth:(operation:string,body:unknown={})=>call('/api/auth/'+operation,body),rpc:(operation:string,body:unknown={})=>call('/api/rpc/'+operation,body)};
}
export async function provisionReviewWorkspace(runtime:Runtime,secrets:ReviewSecrets){
 const {app,inbox}=runtime;validateReviewSecrets(secrets);
 if(app.db.users.size!==0||app.vault.creds.size!==0)throw Error('Refusing to overwrite an existing review workspace. Inspect it and recover explicitly.');
 for(const name of names){
  const info=FIXTURES[name],password=secrets.passwords[name],client=provisionClient(app);
  const registered=await client.auth('register',{name:'Synthetic fixture '+info.label,handle:info.handle,birth:'1990-01-01',contact:contact(name),password,termsVersion:TERMS});
  const code=inbox.code(name);if(!code||!registered.user)throw Error('Synthetic contact workflow unavailable.');
  await client.auth('contactConfirm',{to:contact(name),code});inbox.clear(name);
  if((await client.rpc('getMe')).role!==info.role)throw Error('Unexpected fixture role.');
  if(name==='equipa'){
    const setup=await client.auth('totpStart',{proof:password});
    const step=Math.floor(Date.now()/30_000);
    await client.auth('totpOn',{code:await totp(setup.key,step)});
    // The usual MFA activation marks the current session verified. No recovery codes exported.
    await client.rpc('getPanel',{days:7});
  }
  await client.auth('logout',{all:true});
 }
 await app.settle();
}
export async function assertReady(runtime:Runtime,secrets:ReviewSecrets){
 const {app}=runtime;
 for(const name of names){
   const info=FIXTURES[name],cred=app.vault.creds.by('email',contact(name))[0],row=cred&&app.db.users.get(cred.id);
   // Disposable account may have been deliberately deleted by testers; never recreate automatically.
   if(!row&&!cred&&name==='apagavel')continue;
   if(!row||!cred?.emailOk||!cred.hash||row.handle!==info.handle||row.role!==info.role||row.status==='desativada')throw Error('Required synthetic fixture is not ready.');
   if(!await verify(secrets.passwords[name],cred.hash))throw Error('Required synthetic fixture password changed. Recover explicitly.');
   if(name==='equipa'&&(!cred.totpOn||!cred.totp||!protectTotp(secrets.totpKey,[secrets.otpKey]).open(cred.totp,'credential:'+cred.id)))throw Error('Staff fixture MFA not ready.');
 }
}
const tokenEqual=(a:unknown,b:string)=>typeof a==='string'&&isMaterial(a)&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export const helperPath='/__lusorae_review/codes';
// A distinct loopback listener behind the review-only nginx auth file. No arbitrary accounts,
// no seed/recovery-code/password export, no contact to third parties, no prod fallback or cookie.
export async function openFixtureHelper(runtime:Runtime,secrets:ReviewSecrets,port:number){
 const send=(res:import('node:http').ServerResponse,status:number,text:string)=>{
  res.writeHead(status,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store, private, max-age=0','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'referrer-policy':'no-referrer','x-frame-options':'DENY'});res.end(text);
 };
 const server=createServer(async(req,res)=>{
  try{
   if(!tokenEqual(req.headers['x-lusorae-review-helper'],secrets.helperToken))return send(res,403,'Forbidden.');
   if(req.method!=='GET'||req.url!==helperPath)return send(res,404,'Not found.');
   const {app,inbox}=runtime,info=FIXTURES.equipa,cred=app.vault.creds.by('email',contact('equipa'))[0],row=cred&&app.db.users.get(cred.id);
   const step=Math.floor(Date.now()/30_000);
   let current='unavailable';
   if(row?.role===info.role&&row.handle===info.handle&&cred?.emailOk&&cred.totpOn&&cred.totp){
    const seed=protectTotp(secrets.totpKey,[secrets.otpKey]).open(cred.totp,'credential:'+cred.id);
    // If already consumed, wait for the next window; do not generate future or reusable MFA codes.
    if(seed&&step>(cred.step??0))current=await totp(seed,step);
   }
   const lines=names.map(k=>FIXTURES[k].label+' ('+contact(k)+'): '+(inbox.code(k)??'no active code'));
   return send(res,200,['Lusorae: isolated synthetic review fixture codes','No actual email is sent. These codes are valid only in the isolated workspace.','Staff MFA (refresh if unavailable): '+current,'Time remaining in MFA window: '+Math.ceil((30_000-Date.now()%30_000)/1000)+' s',...lines,'Never use real accounts or personal data in this workspace.'].join('\n'));
  }catch{return send(res,500,'Fixture helper unavailable.');}
 });
 await new Promise<void>((ok,no)=>{server.once('error',no);server.listen(port,'127.0.0.1',ok)});
 return {server,port:(server.address() as {port:number}).port,close:()=>closeHelper(server)};
}
function closeHelper(server:Server){return new Promise<void>((ok,no)=>server.close(e=>e?no(e):ok()));}
// The service runs inside PrivateNetwork; Nginx can reach it only via these Unix sockets.
// This relay transparently preserves HTTP streams, upgrades and WebSockets while denying access
// to the host's network namespace or any real loopback service.
export async function openReviewSocket(path:string,targetPort:number,proxyGid:number){
 const parent=lstatSync(dirname(path));
 if(!parent.isDirectory()||parent.isSymbolicLink()||parent.uid!==process.getuid?.()||!Number.isSafeInteger(proxyGid)||proxyGid<0||!process.getgroups?.().includes(proxyGid))throw Error('Invalid synthetic runtime socket directory or group.');
 if(!Number.isSafeInteger(targetPort)||targetPort<1||targetPort>65535)throw Error('Invalid synthetic target port.');
 const sockets=new Set<Socket>();
 const server=createStreamServer(client=>{
  sockets.add(client);client.once('close',()=>sockets.delete(client));
  const upstream=connectStream({host:'127.0.0.1',port:targetPort});sockets.add(upstream);upstream.once('close',()=>sockets.delete(upstream));
  client.on('error',()=>upstream.destroy());upstream.on('error',()=>client.destroy());
  client.pipe(upstream);upstream.pipe(client);
 });
 server.maxConnections=256;
 await new Promise<void>((ok,no)=>{server.once('error',no);server.listen(path,ok)});
 try{chownSync(path,-1,proxyGid);chmodSync(path,0o660);}catch(e){server.close();throw e;}
 return {server,close:()=>new Promise<void>((ok,no)=>{for(const socket of sockets)socket.destroy();server.close(e=>e?no(e):ok());})};
}
export function assertInstalledReviewPaths(root:string,web:string){
 if(realpathSync(root)!=='/var/lib/lusorae-review')throw Error('Synthetic service requires its fixed, isolated state directory.');
 if(!realpathSync(web).startsWith('/opt/lusorae-review/'))throw Error('Synthetic release must be independently installed under /opt/lusorae-review.');
}
