// @vitest-environment node
// Real review app / helper on loopback; a synthetic reverse proxy models the
// protected Unix relay + Basic location. No production config/credentials/data.
import {afterAll,beforeAll,expect,it} from 'vitest';
import {createServer,request} from 'node:http';
import {mkdtempSync,mkdirSync,lstatSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {WebSocket} from 'ws';
import {beginReviewWorkspace,createReviewSecrets,FIXTURES,openFixtureHelper,openReviewSocket} from './reviewWorkspace';
import {openReviewPrefixGateway,GATE_PROOF,ENTRY_MARKER,prefixReviewEntry,prefixReviewExit} from './reviewPrefixGateway';
import {ReviewProofs} from './reviewProof';
import {REVIEW_BASE,REVIEW_RESERVED} from '../core/reviewPrefix';
import {TERMS} from '../core/terms';
const root=mkdtempSync(join(tmpdir(),'lusorae-real-gateway-')),secrets=createReviewSecrets(),entryToken=randomBytes(32).toString('hex'),basic='Basic '+Buffer.from('fixture-gate:'+randomBytes(32).toString('hex')).toString('base64');
const origin='https://lusorae.pt';
let review:Awaited<ReturnType<typeof beginReviewWorkspace>>,helper:Awaited<ReturnType<typeof openFixtureHelper>>,gateway:Awaited<ReturnType<typeof openReviewPrefixGateway>>,proxyOrigin:string;
let proxy:ReturnType<typeof createServer>;
const equal=(a:unknown,b:string)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
beforeAll(async()=>{
 const web=join(root,'web');mkdirSync(web);writeFileSync(join(web,'index.html'),'<!doctype html><title>Synthetic review</title>');review=await beginReviewWorkspace({dir:join(root,'data'),web,secrets,port:0,prefixMode:true});
 // Provision one fixture through actual authentication, no direct privilege writes.
 let cookie='';const rpc=async(n:string,input:unknown)=>{const r=await fetch('http://127.0.0.1:'+review.app.port+'/api/auth/'+n,{method:'POST',headers:{host:'lusorae.pt',origin,'x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1',cookie,'content-type':'application/json'},body:JSON.stringify(input)});const sc=r.headers.getSetCookie().at(-1);if(sc)cookie=sc.split(';')[0]!;expect(r.status).toBe(200);};
 const email=FIXTURES.principal.handle+'@example.invalid';
 await rpc('register',{name:'Pessoa sintética',handle:FIXTURES.principal.handle,birth:'1990-01-01',contact:email,password:secrets.passwords.principal,termsVersion:TERMS});
 await rpc('contactConfirm',{to:email,code:review.inbox.code('principal')});await rpc('logout',{all:true});
 helper=await openFixtureHelper(review,secrets,0);
 gateway=await openReviewPrefixGateway({appPort:review.app.port,helperPort:helper.port,entryToken,helperToken:secrets.helperToken,ttl:10_000});
 proxy=createServer((q,r)=>{
  // This is a test-only trust boundary; not an installed Nginx configuration.
  const path=q.url??'';if(!path.startsWith(REVIEW_RESERVED)){r.writeHead(200,{'content-type':'text/plain'});r.end('public synthetic marker');return;}
  const headers={...q.headers};delete headers[ENTRY_MARKER];delete headers.authorization;
  if(path===prefixReviewEntry){
   if(!equal(q.headers.authorization,basic)){r.writeHead(401,{'www-authenticate':'Basic realm="Synthetic review entry"'});r.end();return;}
   headers[ENTRY_MARKER]=entryToken;
  }
  const up=request({hostname:'127.0.0.1',port:gateway.port,path,method:q.method,headers},res=>{r.writeHead(res.statusCode??503,res.headers);res.pipe(r);});
  up.on('error',()=>{r.writeHead(503);r.end();});q.pipe(up);
 });
 await new Promise<void>((ok,no)=>{proxy.once('error',no);proxy.listen(0,'127.0.0.1',ok);});proxyOrigin='http://127.0.0.1:'+(proxy.address() as {port:number}).port;
});
afterAll(async()=>{try{if(proxy)await new Promise<void>(ok=>proxy.close(()=>ok()));await gateway?.close();await helper?.close();await review?.app.stop();}finally{rmSync(root,{recursive:true,force:true});}});
function client(){
 const cookies=new Map<string,string>();const cookie=()=>[...cookies].map(([k,v])=>k+'='+v).join('; ');
 const send=async(path:string,body?:unknown,opts:{basic?:boolean;headers?:Record<string,string>;cookie?:string;entry?:boolean}={})=>{
  const r=await fetch(proxyOrigin+path,{redirect:'manual',method:body===undefined?'GET':'POST',headers:{origin,cookie:opts.cookie??cookie(),...(opts.basic&&{authorization:basic}),...opts.headers,...(body!==undefined&&{'content-type':'application/json'})},...(body!==undefined&&{body:JSON.stringify(body)})});
  for(const sc of r.headers.getSetCookie()){const pair=sc.split(';')[0]!,i=pair.indexOf('=');if(pair.slice(i+1))cookies.set(pair.slice(0,i),pair.slice(i+1));else cookies.delete(pair.slice(0,i));}
  return r;
 };
 return {send,cookie,async enter(){const form=await send(prefixReviewEntry,undefined,{basic:true});expect(form.status).toBe(200);expect(form.headers.has('set-cookie')).toBe(false);const r=await send(prefixReviewEntry,{},{basic:true});expect(r.status).toBe(303);expect(r.headers.get('location')).toBe(REVIEW_BASE);expect(r.headers.getSetCookie()[0]).toMatch(new RegExp('^'+GATE_PROOF+'='));expect(r.headers.getSetCookie()[0]).toContain('; Path='+REVIEW_RESERVED+'; HttpOnly; Secure; SameSite=Strict');},async login(){const r=await send(REVIEW_BASE+'api/auth/login',{who:FIXTURES.principal.handle,password:secrets.passwords.principal});expect(r.status).toBe(200);expect(r.headers.getSetCookie()[0]).toContain('; Path='+REVIEW_BASE+'; HttpOnly; Secure');},exit:()=>send(prefixReviewExit,{})};
}
it('provas opacas limitadas, rotacionadas e revogadas fecham operações; não há token reutilizável',()=>{
 let now=0;const store=new ReviewProofs(1000,1,()=>now),a=store.issue()!;expect(store.issue()).toBeUndefined();const key=store.authenticate(a.token)!;const closed:string[]=[];store.bind(key,()=>closed.push('closed'));
 const b=store.issue(a.token)!;expect(closed).toEqual(['closed']);expect(store.authenticate(a.token)).toBeUndefined();now=1001;expect(store.authenticate(b.token)).toBeUndefined();store.close();
});
it('gateway não aceita entrada não autenticada nem marker fornecido pelo cliente e nunca encaminha ecrãs normais',async()=>{
 const b=client();
 expect((await b.send('/entrar',undefined,{basic:true})).headers.has('www-authenticate')).toBe(false);
 const forged=await b.send(prefixReviewEntry,undefined,{headers:{[ENTRY_MARKER]:entryToken}});expect(forged.status).toBe(401);expect(forged.headers.has('set-cookie')).toBe(false);
 for(const path of [REVIEW_BASE,REVIEW_BASE+'entrar',REVIEW_BASE+'api/auth/state',REVIEW_BASE+'media/missing',REVIEW_RESERVED+'codes']){
  const denied=await b.send(path);expect(denied.status).toBe(403);expect(denied.headers.has('www-authenticate')).toBe(false);
 }
 // Node fetch synthesizes sec-fetch-mode:cors; a raw fixture HTTP request
 // models the browser navigation headers without pretending it is Chromium.
 const navRequest=(path:string)=>new Promise<{status:number;type:string;body:string}>((ok,no)=>{const q=request(proxyOrigin+path,{headers:{'sec-fetch-mode':'navigate',accept:'text/html'}},res=>{let body='';res.setEncoding('utf8');res.on('data',chunk=>body+=chunk);res.on('end',()=>ok({status:res.statusCode??0,type:String(res.headers['content-type']??''),body}));});q.once('error',no);q.end();});
 const nav=await navRequest(REVIEW_BASE+'entrar');expect(nav.status).toBe(403);expect(nav.type).toContain('text/html');expect(nav.body).toContain('href="'+prefixReviewEntry+'"');
 const noApiLink=await navRequest(REVIEW_BASE+'api/auth/state');expect(noApiLink.type).toContain('text/plain');
 expect((await fetch('http://127.0.0.1:'+gateway.port+'/')).status).toBe(404);
});
it('prova real e sessão real review preservam rotas/media/helper; cookies e redirects não escapam',async()=>{
 const b=client();await b.enter();
 const shell=await b.send(REVIEW_BASE+'entrar');expect(shell.status).toBe(200);expect(shell.headers.get('cache-control')).toContain('no-store');expect(await shell.text()).toContain('Synthetic review');
 const state=await b.send(REVIEW_BASE+'api/auth/state',{});expect(state.status).toBe(200);expect(await state.json()).toMatchObject({accounts:[]});
 expect((await b.send(REVIEW_BASE+'api/rpc/getMe',{})).status).toBe(401);
 expect((await b.send(REVIEW_BASE+'media/missing')).status).toBe(404);
 const codes=await b.send(REVIEW_RESERVED+'codes');expect(codes.status).toBe(200);expect(await codes.text()).toContain('isolated synthetic');
 await b.login();expect((await b.send(REVIEW_BASE+'api/rpc/getMe',{})).status).toBe(200);
 for(const path of ['saude','s%61ude','transparencia.json','transparencia%2Ejson','__lusorae_review/codes'])expect((await b.send(REVIEW_BASE+path)).status).toBe(404);
 const before=b.cookie();const exited=await b.exit();expect(exited.status).toBe(303);expect(exited.headers.getSetCookie()).toHaveLength(3);expect(exited.headers.getSetCookie().every(c=>c.includes('Max-Age=0'))).toBe(true);expect(b.cookie()).toBe('');expect((await b.send(REVIEW_BASE+'api/rpc/getMe',{}, {cookie:before})).status).toBe(403);
});
async function openSocket(b:ReturnType<typeof client>){
 // Direct loopback is test-only; the future protected Unix relay preserves upgrades.
 const ws=new WebSocket('ws://127.0.0.1:'+gateway.port+REVIEW_BASE+'api/vivo',{origin,headers:{cookie:b.cookie()}});
 const closed=new Promise<number>((ok,no)=>{ws.once('close',code=>ok(code));ws.once('error',no);});
 await new Promise<void>((ok,no)=>{ws.once('open',ok);ws.once('error',no);});
 return {ws,closed};
}
it('revogação de prova fecha efetivamente WebSocket já estabelecido e impede novo pedido',async()=>{
 const b=client();await b.enter();await b.login();const {closed}=await openSocket(b);const previous=b.cookie();
 expect((await b.exit()).status).toBe(303);expect(await closed).toBe(1006);
 expect((await b.send(REVIEW_BASE+'api/rpc/getMe',{}, {cookie:previous})).status).toBe(403);
});
it('expiração real fecha WebSocket ativo sem fallback',async()=>{
 const b=client();await b.enter();await b.login();const {closed}=await openSocket(b);
 expect(await closed).toBe(1006);expect((await b.send(REVIEW_BASE+'api/rpc/getMe',{})).status).toBe(403);
},20_000);

it.runIf(process.env.CI==='true'||process.env.LUSORAE_TEST_UNIX_SOCKET==='1')('fixture gateway relay is a private Unix socket, proof denied without entry',async()=>{
 const p=join(root,'gateway.sock'),gid=process.getgid!();
 const relay=await openReviewSocket(p,gateway.port,gid);
 try{
  const st=lstatSync(p);expect(st.isSocket()).toBe(true);expect(st.mode&0o777).toBe(0o660);
  const statuses=await Promise.all([REVIEW_BASE,REVIEW_RESERVED+'codes',prefixReviewEntry].map(path=>new Promise<number>((ok,no)=>{
   const q=request({socketPath:p,path,method:'GET',headers:{host:'lusorae.pt'}},r=>{r.resume();ok(r.statusCode??0);});q.once('error',no);q.end();
  })));
  expect(statuses).toEqual([403,403,403]);
 }finally{await relay.close();}
});
