// @vitest-environment node
// Synthetic production-mode app, separate storage, modeled same-origin gateway.
// Does not connect to a VPS, external email/authority or Android device.
import { randomBytes } from 'node:crypto';
import { createServer,request } from 'node:http';
import { mkdtempSync,mkdirSync,rmSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterAll,beforeAll,expect,it,vi } from 'vitest';
import { assertReady,beginReviewWorkspace,createReviewSecrets,FIXTURES,helperPath,openFixtureHelper,openReviewSocket,provisionReviewWorkspace,readReviewSecrets,reviewConfig } from './reviewWorkspace';
const fixture=()=>createReviewSecrets(),root=mkdtempSync(join(tmpdir(),'lusorae-review-runtime-')),secret=()=>randomBytes(24).toString('hex');
const creds={review:fixture(),ordinary:fixture()},gate={review:'Basic '+Buffer.from('fixture-gate:'+secret()).toString('base64'),ordinary:'Basic '+Buffer.from('ordinary-gate:'+secret()).toString('base64')};
type Run=Awaited<ReturnType<typeof beginReviewWorkspace>>;
let review:Run,ordinary:Run,helper:Awaited<ReturnType<typeof openFixtureHelper>>,origin:string;
const proxy=createServer((q,r)=>{
 const isHelper=q.url?.split('?')[0]===helperPath;
 const realm=q.headers.authorization===gate.review?'review':q.headers.authorization===gate.ordinary?'ordinary':undefined;
 if(!realm){r.writeHead(401,{'www-authenticate':'Basic realm="Synthetic fixture"','cache-control':'no-store'});r.end();return}
 if(isHelper&&realm!=='review'){r.writeHead(403);r.end();return}
 const headers={...q.headers,host:'lusorae.pt','x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1'};
 delete headers.authorization;delete (headers as Record<string,unknown>)['x-lusorae-review-helper'];delete (headers as Record<string,unknown>)['x-forwarded-user'];
 if(isHelper)(headers as Record<string,unknown>)['x-lusorae-review-helper']=creds.review.helperToken;
 const upstream=request({hostname:'127.0.0.1',port:isHelper?helper.port:realm==='review'?review.app.port:ordinary.app.port,path:q.url,method:q.method,headers},res=>{r.writeHead(res.statusCode??502,res.headers);res.pipe(r)});
 upstream.on('error',()=>{r.writeHead(502);r.end()});q.pipe(upstream);
});
function client(realm:keyof typeof gate,priorCookie=''){
 let cookie=priorCookie;
 const send=async(path:string,body?:unknown,override:Record<string,string>={})=>{
  const res=await fetch(origin+path,{method:body===undefined?'GET':'POST',headers:{origin:'https://lusorae.pt',authorization:gate[realm],cookie,...(body===undefined?{}:{'content-type':'application/json'}),...override},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const sc=res.headers.getSetCookie().at(-1);if(sc)cookie=sc.split(';')[0]!;
  return res;
 };
 return {send,auth:(n:string,b:unknown={})=>send('/api/auth/'+n,b),rpc:(n:string,b:unknown={})=>send('/api/rpc/'+n,b),cookie:()=>cookie};
}
beforeAll(async()=>{
 const web=join(root,'web');mkdirSync(web);writeFileSync(join(web,'index.html'),'<!doctype html><title>Lusorae fixture same release</title>');
 review=await beginReviewWorkspace({dir:join(root,'review'),web,secrets:creds.review,port:0});await provisionReviewWorkspace(review,creds.review);await assertReady(review,creds.review);
 ordinary=await beginReviewWorkspace({dir:join(root,'ordinary'),web,secrets:creds.ordinary,port:0});await provisionReviewWorkspace(ordinary,creds.ordinary);await assertReady(ordinary,creds.ordinary);
 helper=await openFixtureHelper(review,creds.review,0);await new Promise<void>((ok,no)=>{proxy.once('error',no);proxy.listen(0,'127.0.0.1',ok)});
 origin='http://127.0.0.1:'+(proxy.address() as {port:number}).port;
},45_000);
afterAll(async()=>{vi.restoreAllMocks();await new Promise<void>(ok=>proxy.close(()=>ok()));await helper?.close();await review?.app.stop();await ordinary?.app.stop();rmSync(root,{recursive:true,force:true})});
it('independent encrypted fixture config and private secrets',()=>{
 const path=join(root,'secrets.json');writeFileSync(path,JSON.stringify(creds.review),{mode:0o600});expect(readReviewSecrets(path)).toEqual(creds.review);
 const cfg=reviewConfig(join(root,'other'),join(root,'web'),creds.review,0);
 expect(cfg).toMatchObject({production:true,adultBetaOnly:true,limits:true,allowFirstAdmin:false,bindHost:'127.0.0.1',url:'https://lusorae.pt',database:undefined,smtp:undefined,ice:[{urls:'stun:stun.l.google.com:19302'}]});
 expect(()=>reviewConfig(join(root,'web'),join(root,'web'),creds.review,0)).toThrow();
 expect(()=>reviewConfig(join(root,'other'),join(root,'web'),{...creds.review,totpKey:creds.review.otpKey},0)).toThrow();
});
it('authenticated synthetic reviewers can inspect the complete labelled forecast; anonymous users cannot',async()=>{
 const main=client('review');expect((await main.rpc('getWeather',{city:'Lisboa'})).status).toBe(401);
 expect((await main.auth('login',{who:FIXTURES.principal.handle,password:creds.review.passwords.principal})).status).toBe(200);
 const response=await main.rpc('getWeather',{city:'Lisboa'});expect(response.status).toBe(200);
 const weather=await response.json();expect(weather).toMatchObject({city:'Lisboa',by:'Synthetic review fixture'});
 expect(weather.slots).toHaveLength(8);expect(weather.days).toHaveLength(9);
 expect((await main.auth('logout',{all:true})).status).toBe(200);
});
it('review access is reusable, synthetic staff has MFA and ordinary user cannot reach it',async()=>{
 const realNow=Date.now.bind(Date);let extra=31_000;vi.spyOn(Date,'now').mockImplementation(()=>realNow()+extra);
 const main=client('review'),peer=client('ordinary');
 expect((await main.send('/entrar',undefined,{authorization:'Basic invalid'})).status).toBe(401);
 expect(await (await main.send('/entrar')).text()).toContain('Lusorae fixture same release');
 expect((await main.rpc('getMe')).status).toBe(401);
 for(let i=0;i<2;i++){
  const fresh=client('review');expect((await fresh.auth('login',{who:FIXTURES.principal.handle,password:creds.review.passwords.principal})).status).toBe(200);
  expect(await (await fresh.rpc('getMe')).json()).toMatchObject({handle:FIXTURES.principal.handle,role:'pessoa'});
  expect((await fresh.rpc('getPanel',{days:7})).status).toBe(403);
  expect((await client('ordinary',fresh.cookie()).rpc('getMe')).status).toBe(401);
  expect((await fresh.auth('logout',{all:true})).status).toBe(200);
 }
 expect((await peer.auth('login',{who:FIXTURES.principal.handle,password:creds.review.passwords.principal})).status).toBe(403);
 expect((await peer.auth('login',{who:FIXTURES.principal.handle,password:creds.ordinary.passwords.principal})).status).toBe(200);
 expect((await client('review',peer.cookie()).rpc('getMe')).status).toBe(401);
 expect((await peer.send(helperPath,undefined,{'x-lusorae-review-helper':creds.review.helperToken,'x-forwarded-user':'fixture-gate'})).status).toBe(403);
 expect((await fetch('http://127.0.0.1:'+helper.port+helperPath)).status).toBe(403);
 expect((await main.send(helperPath+'?who=not-fixture')).status).not.toBe(200); // app refuses private helper variant
 for(let i=0;i<2;i++){
  const s=client('review'),l=await s.auth('login',{who:FIXTURES.equipa.handle,password:creds.review.passwords.equipa});expect(l.status).toBe(200);
  const challenge=await l.json();expect(challenge.need).toBe('codigo');expect((await s.rpc('getPanel',{days:7})).status).toBe(401);
  const page=await s.send(helperPath);expect(page.status).toBe(200);expect(page.headers.get('cache-control')).toContain('no-store');
  const body=await page.text(),code=body.match(/Staff MFA \(refresh if unavailable\): (\d{6})/)?.[1];expect(code).toMatch(/^\d{6}$/);
  expect(body).not.toContain(creds.review.passwords.equipa);expect(body).not.toContain(creds.review.totpKey);
  expect((await s.auth('second',{flow:challenge.flow,code})).status).toBe(200);
  expect((await s.rpc('getPanel',{days:7})).status).toBe(200);
  const list=await (await s.rpc('getAccounts',{q:'',show:'todas',sort:'novas',take:50})).json();
  const foreign=ordinary.app.db.users.by('handle',FIXTURES.principal.handle)[0]!;
  expect(JSON.stringify(list)).not.toContain(foreign.id);
  expect((await s.rpc('setRole',{who:foreign.id,role:'admin'})).status).not.toBe(200);
  expect((await client('ordinary',s.cookie()).rpc('getPanel',{days:7})).status).toBe(401);
  expect((await s.auth('logout',{all:true})).status).toBe(200);
  extra+=31_000;
 }
 vi.restoreAllMocks();
},45_000);
// Local cloud sandbox denies AF_UNIX listen (EPERM); standard Linux CI executes this test.
it.runIf(process.env.CI==='true'||process.env.LUSORAE_TEST_UNIX_SOCKET==='1')('unix relay exposes the same entry point without exposing a host port',async()=>{
 const gid=process.getgid?.();if(gid===undefined)throw Error('POSIX group required.');
 const path=join(root,'review.sock'),relay=await openReviewSocket(path,review.app.port,gid);
 try{
  const result=await new Promise<{status:number;body:string}>((ok,no)=>{
   const q=request({socketPath:path,path:'/entrar',method:'GET',headers:{host:'lusorae.pt','x-forwarded-proto':'https'}},res=>{
    let body='';res.setEncoding('utf8');res.on('data',s=>body+=s);res.on('end',()=>ok({status:res.statusCode!,body}));
   });q.on('error',no);q.end();
  });
  expect(result).toMatchObject({status:200});expect(result.body).toContain('Lusorae fixture same release');
 }finally{await relay.close();}
});
it('disposable deletion cannot delete other workspace or the persistent reviewer',async()=>{
 const d=client('review');expect((await d.auth('login',{who:FIXTURES.apagavel.handle,password:creds.review.passwords.apagavel})).status).toBe(200);
 expect((await d.auth('deleteAccount',{handle:FIXTURES.principal.handle,proof:creds.review.passwords.apagavel})).status).toBe(400);
 expect((await d.auth('deleteAccount',{handle:FIXTURES.apagavel.handle,proof:creds.review.passwords.apagavel})).status).toBe(200);
 expect((await client('review').auth('login',{who:FIXTURES.apagavel.handle,password:creds.review.passwords.apagavel})).status).toBe(403);
 expect((await client('ordinary').auth('login',{who:FIXTURES.apagavel.handle,password:creds.ordinary.passwords.apagavel})).status).toBe(200);
 expect((await client('review').auth('login',{who:FIXTURES.principal.handle,password:creds.review.passwords.principal})).status).toBe(200);
 await assertReady(review,creds.review);
 await expect(provisionReviewWorkspace(review,creds.review)).rejects.toThrow('Refusing to overwrite');
},25_000);

it('fixture identity and credentials survive a clean restart without reprovisioning',async()=>{
 await helper.close();await review.app.stop();
 review=await beginReviewWorkspace({dir:join(root,'review'),web:join(root,'web'),secrets:creds.review,port:0});
 await assertReady(review,creds.review);helper=await openFixtureHelper(review,creds.review,0);
 const fresh=client('review');expect((await fresh.auth('login',{who:FIXTURES.principal.handle,password:creds.review.passwords.principal})).status).toBe(200);
 expect(await (await fresh.rpc('getMe')).json()).toMatchObject({handle:FIXTURES.principal.handle,role:'pessoa'});
 expect((await client('ordinary',fresh.cookie()).rpc('getMe')).status).toBe(401);
 expect((await client('review').auth('login',{who:FIXTURES.apagavel.handle,password:creds.review.passwords.apagavel})).status).toBe(403);
},25_000);
