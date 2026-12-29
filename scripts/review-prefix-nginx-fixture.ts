// Standalone, unprivileged HTTPS Nginx fixture. Copy into scripts/ only in a local
// candidate checkout. Never read or edit installed configs, accounts, or services.
import {createServer,request as httpRequest} from 'node:http';
import {request as httpsRequest} from 'node:https';
import {createServer as netServer} from 'node:net';
import {randomBytes,createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync,mkdirSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {WebSocket} from 'ws';
import assert from 'node:assert/strict';
import {beginReviewWorkspace,createReviewSecrets,FIXTURES,openFixtureHelper,openReviewSocket} from '../server/reviewWorkspace';
import {openReviewPrefixGateway,prefixReviewEntry,prefixReviewExit} from '../server/reviewPrefixGateway';
import {assertPrefixRelease} from '../server/reviewPrefixInstallation';
import {isolatedReviewWeather} from '../server/reviewWeather';
import {start} from '../server/app';
import {REVIEW_BASE,REVIEW_RESERVED} from '../core/reviewPrefix';
import {TERMS} from '../core/terms';
import {assessOpenPrefixPhase,openPhaseChecks} from './public-prefix-phase.mjs';
const binary=['/usr/sbin/nginx','/usr/bin/nginx','/usr/local/sbin/nginx'].find(p=>existsSync(p));
if(!binary)throw Error('Nginx binary unavailable; run on an isolated authorized fixture host only.');
if(process.getuid?.()===0)throw Error('Run this fixture as an unprivileged user.');
const normalWeb=resolve(process.argv[2]??''),reviewWeb=resolve(process.argv[3]??'');
if(process.argv.length!==4||normalWeb===reviewWeb)throw Error('Two distinct built fixture directories required.');
assertPrefixRelease(reviewWeb);
const dir=mkdtempSync(join(tmpdir(),'lusorae-nginx-proof-')),normalSecrets=createReviewSecrets(),reviewSecrets=createReviewSecrets(),entry=randomBytes(32).toString('hex');
const basicPassword=randomBytes(24).toString('hex'),basic='Basic '+Buffer.from('fixture-entry:'+basicPassword).toString('base64');
const canonical='https://lusorae.pt',fixtureHost='fixture.example.invalid';
const digest=(s:Buffer|string)=>createHash('sha256').update(s).digest('hex');
let normal:Awaited<ReturnType<typeof beginReviewWorkspace>>|undefined,review:typeof normal,normalClosed:Awaited<ReturnType<typeof start>>|undefined;
let helper:Awaited<ReturnType<typeof openFixtureHelper>>|undefined,gateway:Awaited<ReturnType<typeof openReviewPrefixGateway>>|undefined,relay:Awaited<ReturnType<typeof openReviewSocket>>|undefined;
let normalFront:ReturnType<typeof createServer>|undefined,nginx:ReturnType<typeof spawn>|undefined;
async function enroll(rt:NonNullable<typeof normal>,password:string,label:string){
 let cookie='';
 const call=async(path:string,body:unknown)=>{
  const response=await fetch('http://127.0.0.1:'+rt.app.port+'/api/auth/'+path,{method:'POST',headers:{host:'lusorae.pt',origin:canonical,'x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1',cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  const sc=response.headers.getSetCookie().at(-1);if(sc)cookie=sc.split(';')[0]!;assert.equal(response.status,200,'fixture enrollment '+path);
 };
 const contact=FIXTURES.principal.handle+'@example.invalid';
 await call('register',{name:label,handle:FIXTURES.principal.handle,birth:'1990-01-01',contact,password,termsVersion:TERMS});
 await call('contactConfirm',{to:contact,code:rt.inbox.code('principal')});await call('logout',{all:true});
}
async function ephemeralPort(){
 const s=netServer();await new Promise<void>((ok,no)=>{s.once('error',no);s.listen(0,'127.0.0.1',ok)});
 const port=(s.address() as {port:number}).port;await new Promise<void>(ok=>s.close(()=>ok()));return port;
}
const landing='<!doctype html><meta name="robots" content="noindex,nofollow"><title>Synthetic institutional fixture</title>';
const docs=new Map<string,string>([['/',landing],['/.well-known/assetlinks.json','[]']]);
const manifest:Record<string,string>={landingSha256:digest(landing),dalSha256:digest('[]')};
for(const c of openPhaseChecks)if(c.name.startsWith('legal:')){const body='<!doctype html><title>Synthetic '+c.name+'</title>';docs.set(c.path,body);manifest[c.name]=digest(body);}
try{
 normal=await beginReviewWorkspace({dir:join(dir,'normal'),web:normalWeb,secrets:normalSecrets,port:0});
 review=await beginReviewWorkspace({dir:join(dir,'review'),web:reviewWeb,secrets:reviewSecrets,port:0,prefixMode:true});
 await enroll(normal,normalSecrets.passwords.principal,'Normal synthetic account');await enroll(review,reviewSecrets.passwords.principal,'Review synthetic account');
 // Existing synthetic account remains usable, new registrations closed by config.
 await normal.app.stop();const closedCfg={...normal.cfg,port:0,registrationClosedByConfig:true};
 normalClosed=await start(closedCfg,{deliver:async()=>{},weather:isolatedReviewWeather(closedCfg)});
 helper=await openFixtureHelper(review,reviewSecrets,0);
 gateway=await openReviewPrefixGateway({appPort:review.app.port,helperPort:helper.port,entryToken:entry,helperToken:reviewSecrets.helperToken});
 const socketPath=join(dir,'gateway.sock');relay=await openReviewSocket(socketPath,gateway.port,process.getgid!());
 assert.equal(lstatSync(socketPath).mode&0o777,0o660);
 // Model institutional/legal/DAL bytes only; actual publicRoot selection and
 // live legal/DAL hashes are independently required, not established here.
 normalFront=createServer((q,r)=>{
  const p=q.url??'';const body=docs.get(p);if(body!==undefined){r.writeHead(200,{'content-type':p.endsWith('.json')?'application/json':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; frame-ancestors 'none'"});r.end(body);return;}
  const up=httpRequest({hostname:'127.0.0.1',port:normalClosed!.port,path:p,method:q.method,headers:q.headers},res=>{r.writeHead(res.statusCode??503,res.headers);res.pipe(r);});
  up.on('error',()=>{if(!r.headersSent)r.writeHead(503);r.end();});q.pipe(up);
 });
 normalFront.on('upgrade',(q,socket,head)=>{
  const up=httpRequest({hostname:'127.0.0.1',port:normalClosed!.port,path:q.url,method:'GET',headers:q.headers});
  up.on('response',res=>{res.resume();socket.end('HTTP/1.1 '+(res.statusCode??503)+' Denied\r\nConnection: close\r\n\r\n')});
  up.on('upgrade',(res,next,extra)=>{socket.write('HTTP/1.1 101 Switching Protocols\r\n'+res.rawHeaders.reduce((a,v,i)=>a+(i%2?v+'\r\n':v+': '),'')+'\r\n');if(extra.length)socket.write(extra);if(head.length)next.write(head);socket.pipe(next);next.pipe(socket);});
  up.on('error',()=>socket.destroy());up.end();
 });
 await new Promise<void>((ok,no)=>{normalFront!.once('error',no);normalFront!.listen(0,'127.0.0.1',ok)});
 const port=await ephemeralPort(),normalPort=(normalFront.address() as {port:number}).port;
 const cert=join(dir,'cert.pem'),key=join(dir,'key.pem'),ht=join(dir,'fixture.htpasswd'),common=join(dir,'common.conf'),entryFile=join(dir,'entry.conf');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN='+fixtureHost,'-addext','subjectAltName=DNS:'+fixtureHost,'-keyout',key,'-out',cert],{stdio:'ignore'});
 const hash=execFileSync('openssl',['passwd','-apr1',basicPassword],{encoding:'utf8'}).trim();writeFileSync(ht,'fixture-entry:'+hash+'\n',{mode:0o600});
 writeFileSync(entryFile,'proxy_set_header X-Lusorae-Review-Entry-Proof "'+entry+'";\n',{mode:0o600});
 const modelDir=resolve('ops/public-entry-prefix-candidate');
 writeFileSync(common,readFileSync(join(modelDir,'common-headers.conf.example'),'utf8')+'\nproxy_hide_header Cache-Control;\nproxy_hide_header Strict-Transport-Security;\nproxy_hide_header X-Robots-Tag;\n');
 let config=readFileSync(join(modelDir,'nginx-loopback.conf.example'),'utf8');
 for(const [marker,value] of Object.entries({'@NORMAL_PORT@':normalPort,'@NGINX_PORT@':port,'@GATEWAY_SOCKET@':socketPath,'@FIXTURE_HTPASSWD@':ht,'@FIXTURE_COMMON_HEADERS@':common,'@FIXTURE_ENTRY_HEADER@':entryFile}))config=config.replaceAll(marker,String(value));
 config=config.replaceAll('listen 127.0.0.1:'+port,'listen 127.0.0.1:'+port+' ssl');
 config=config.replace('http {','http {\n ssl_certificate '+cert+';\n ssl_certificate_key '+key+';\n client_body_temp_path '+join(dir,'body')+';\n proxy_temp_path '+join(dir,'proxy')+';\n fastcgi_temp_path '+join(dir,'fastcgi')+';\n uwsgi_temp_path '+join(dir,'uwsgi')+';\n scgi_temp_path '+join(dir,'scgi')+';\n add_header Cache-Control "no-store" always;\n add_header Strict-Transport-Security "max-age=604800" always;\n add_header X-Robots-Tag "noindex, nofollow" always;');
 for(const n of ['body','proxy','fastcgi','uwsgi','scgi','logs'])mkdirSync(join(dir,n));
 const conf=join(dir,'nginx.conf');writeFileSync(conf,config,{mode:0o600});
 execFileSync(binary,['-p',dir+'/', '-c',conf,'-t'],{stdio:'ignore'});
 nginx=spawn(binary,['-p',dir+'/', '-c',conf,'-g','daemon off;'],{stdio:'ignore'});
 const ca=readFileSync(cert);
 const headersOf=(r:any)=>'HTTP/1.1 '+r.statusCode+'\r\n'+r.rawHeaders.reduce((a:string,v:string,i:number)=>a+(i%2?v+'\r\n':v+': '),'');
 const req=(path:string,method='GET',headers:Record<string,string>={},body?:unknown)=>new Promise<{status:number;headers:string;raw:string[];body:Buffer;tlsVerified:boolean}>((ok,no)=>{
  const q=httpsRequest({host:'127.0.0.1',port,servername:fixtureHost,ca,rejectUnauthorized:true,path,method,headers:{host:fixtureHost,...headers,...(body===undefined?{}:{'content-type':'application/json'})}},r=>{const parts:Buffer[]=[],tlsVerified=(r.socket as import('node:tls').TLSSocket).authorized===true;r.on('data',c=>parts.push(c));r.on('error',no);r.on('end',()=>ok({status:r.statusCode??0,headers:headersOf(r),raw:r.headers['set-cookie']??[],body:Buffer.concat(parts),tlsVerified}));});
  q.setTimeout(5000,()=>q.destroy(Error('fixture timeout')));q.once('error',no);q.end(body===undefined?undefined:JSON.stringify(body));
 });
 let ready=false;for(let i=0;i<30;i++){try{ready=(await req('/')).status===200;if(ready)break;}catch{/* startup */}await wait(100);}
 assert(ready,'Nginx fixture startup');
 const observeWs=()=>new Promise<{headers:string;tlsVerified:boolean}>((ok,no)=>{
  const w=new WebSocket('wss://127.0.0.1:'+port+'/api/vivo',{servername:fixtureHost,ca,rejectUnauthorized:true,origin:canonical,headers:{host:fixtureHost}});
  const timer=setTimeout(()=>{w.terminate();no(Error('fixture WS timeout'));},5000);
  w.once('unexpected-response',(_q,res)=>{clearTimeout(timer);const observation={headers:headersOf(res),tlsVerified:(res.socket as import('node:tls').TLSSocket).authorized};res.once('end',()=>{if(w.readyState===WebSocket.CONNECTING)w.terminate();});res.resume();ok(observation);});
  w.once('open',()=>{clearTimeout(timer);w.terminate();no(Error('Unexpected anonymous WS'));});w.once('error',e=>{clearTimeout(timer);no(e);});
 });
 const observations:Record<string,unknown>={};
 for(const c of openPhaseChecks){
  if(c.method==='WS'){observations[c.name]=await observeWs();continue;}
  const r=await req(c.path,c.method,c.method==='POST'?{origin:canonical}:{},c.method==='POST'?{}:undefined);
  const rec:Record<string,unknown>={headers:r.headers,tlsVerified:r.tlsVerified,...(c.hash?{bodySha256:digest(r.body)}:{})};
  if(c.noAccounts){const state=JSON.parse(r.body.toString());Object.assign(rec,{anonymousAccounts:Array.isArray(state.accounts)?state.accounts.length:-1,anonymousMeAbsent:state.me===undefined,registrationClosed:state.registrationClosed===true,adultBetaOnly:state.methods?.adultBetaOnly===true});}
  observations[c.name]=rec;
 }
 const result=assessOpenPrefixPhase('open-review-prefix',observations,manifest);assert.equal(result.verdict,'anonymous-observations-consistent',JSON.stringify(result.results.filter((r:any)=>r.issues.length)));
 // Positive review broker and no-fallback under actual Nginx/Unix.
 const form=await req(prefixReviewEntry,'GET',{authorization:basic});assert.equal(form.status,200);
 const proof=await req(prefixReviewEntry,'POST',{authorization:basic,origin:canonical},{});assert.equal(proof.status,303);
 const cookie=proof.raw[0]?.split(';')[0];assert(cookie);
 assert.equal((await req(REVIEW_BASE+'entrar','GET',{cookie})).status,200);
 assert.equal((await req(REVIEW_RESERVED+'codes','GET',{cookie})).status,200);
 assert.equal((await req(REVIEW_BASE+'saude','GET',{cookie})).status,404);
 const entered=await req(REVIEW_BASE+'api/auth/login','POST',{cookie,origin:canonical},{who:FIXTURES.principal.handle,password:reviewSecrets.passwords.principal});assert.equal(entered.status,200);
 const account=entered.raw[0]?.split(';')[0];assert(account);
 const both=cookie+'; '+account;assert.equal((await req(REVIEW_BASE+'api/rpc/getMe','POST',{cookie:both,origin:canonical},{})).status,200);
 assert.equal((await req(prefixReviewExit,'POST',{cookie:both,origin:canonical},{})).status,303);
 assert.equal((await req(REVIEW_BASE,'GET',{cookie:both})).status,403);
 await relay.close();relay=undefined;
 assert.equal((await req(REVIEW_BASE,'GET')).status,502);assert.equal((await req('/entrar','GET')).status,200);
 console.log('Nginx TLS fixture: '+openPhaseChecks.length+' anonymous observations consistent, positive isolated review login/helper, exit revocation, Unix stop no fallback. Synthetic hashes only.');
}finally{
 if(nginx&&nginx.exitCode===null&&nginx.signalCode===null){const exited=new Promise<void>(ok=>nginx!.once('exit',()=>ok()));nginx.kill('SIGTERM');await Promise.race([exited,wait(3000)]);if(nginx.exitCode===null&&nginx.signalCode===null){nginx.kill('SIGKILL');await exited;}}
 if(normalFront){normalFront.closeAllConnections();await new Promise<void>(ok=>normalFront!.close(()=>ok()));}
 await relay?.close();await gateway?.close();await helper?.close();await normalClosed?.stop();if(!normalClosed)await normal?.app.stop();await review?.app.stop();
 rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
