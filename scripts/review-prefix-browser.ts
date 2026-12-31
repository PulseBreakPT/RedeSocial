// Standalone Chromium fixture. Build normal/review separately, bundle with
// esbuild and pass their dirs. No production config, browser profile or data.
import {createServer as httpsServer} from 'node:https';
import {createServer as httpServer,request,type OutgoingHttpHeaders} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {beginReviewWorkspace,createReviewSecrets,FIXTURES,openFixtureHelper} from '../server/reviewWorkspace';
import {openReviewPrefixGateway,ENTRY_MARKER,prefixReviewEntry} from '../server/reviewPrefixGateway';
import {assertPrefixRelease} from '../server/reviewPrefixInstallation';
import {REVIEW_BASE,REVIEW_RESERVED} from '../core/reviewPrefix';
import {TERMS} from '../core/terms';
import assert from 'node:assert/strict';
import {cdpCommandError} from './cdp-command-error.mjs';
import {trackBrowserClose,removeBrowserFixture,finishReviewFixture} from './browser-fixture-cleanup.mjs';
const normalWeb=resolve(process.argv[2]??''),reviewWeb=resolve(process.argv[3]??'');
if(process.argv.length!==4||normalWeb===reviewWeb)throw Error('Two distinct built fixture directories required.');
assertPrefixRelease(reviewWeb);
const chromePath=[process.env.CHROME_PATH,'/opt/pw-browsers/chromium','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>p&&existsSync(p));
if(!chromePath)throw Error('Chromium unavailable.');
const dir=mkdtempSync(join(tmpdir(),'lusorae-browser-proof-'));
const normalSecrets=createReviewSecrets(),reviewSecrets=createReviewSecrets(),marker=randomBytes(32).toString('hex');
const basic='Basic '+Buffer.from('fixture-entry:'+randomBytes(32).toString('hex')).toString('base64');
const canonical='https://lusorae.pt';
let normal:Awaited<ReturnType<typeof beginReviewWorkspace>>|undefined,review:typeof normal,helper:Awaited<ReturnType<typeof openFixtureHelper>>|undefined,gateway:Awaited<ReturnType<typeof openReviewPrefixGateway>>|undefined;
let denyProxy:ReturnType<typeof httpServer>|undefined;
let proxy:ReturnType<typeof httpsServer>|undefined,chrome:ReturnType<typeof spawn>|undefined,ws:WebSocket|undefined;
let stopBrowser:ReturnType<typeof trackBrowserClose>|undefined,originalFailure:unknown;
const equal=(a:unknown,b:string)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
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
let localOrigin='';
try{
 normal=await beginReviewWorkspace({dir:join(dir,'normal'),web:normalWeb,secrets:normalSecrets,port:0});
 review=await beginReviewWorkspace({dir:join(dir,'review'),web:reviewWeb,secrets:reviewSecrets,port:0,prefixMode:true});
 await enroll(normal,normalSecrets.passwords.principal,'Normal synthetic account');await enroll(review,reviewSecrets.passwords.principal,'Review synthetic account');
 helper=await openFixtureHelper(review,reviewSecrets,0);
 gateway=await openReviewPrefixGateway({appPort:review.app.port,helperPort:helper.port,entryToken:marker,helperToken:reviewSecrets.helperToken});
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',join(dir,'k.pem'),'-out',join(dir,'c.pem')],{stdio:'ignore'});
 proxy=httpsServer({key:readFileSync(join(dir,'k.pem')),cert:readFileSync(join(dir,'c.pem'))},(q,r)=>{
  const path=q.url??'',reserved=path.startsWith(REVIEW_RESERVED);
  if(['/saude','/transparencia.json',REVIEW_RESERVED.slice(0,-1)].includes(path)){r.writeHead(404);r.end();return;}
  const incoming=q.headers.origin;if(incoming&&incoming!==localOrigin){r.writeHead(403);r.end();return;}
  // Explicit local-origin translation is fixture-only. It is not a production proxy config.
  const headers:OutgoingHttpHeaders={...q.headers,host:'lusorae.pt','x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1',...(incoming&&{origin:canonical})};
  delete headers[ENTRY_MARKER];delete headers.authorization;
  if(path===prefixReviewEntry){
   if(!equal(q.headers.authorization,basic)){r.writeHead(401,{'www-authenticate':'Basic realm="Synthetic browser review"'});r.end();return;}
   headers[ENTRY_MARKER]=marker;
  }
  const up=request({hostname:'127.0.0.1',port:reserved?gateway!.port:normal!.app.port,path,method:q.method,headers},res=>{r.writeHead(res.statusCode??503,res.headers);res.pipe(r);});
  up.on('error',()=>{if(!r.headersSent)r.writeHead(503);r.end();});q.pipe(up);
 });
 // Actual WS revoke/expiry is exercised separately. No external WS in browser fixture.
 proxy.on('upgrade',(_q,socket)=>socket.destroy());
 await new Promise<void>((ok,no)=>{proxy!.once('error',no);proxy!.listen(0,'127.0.0.1',ok)});
 localOrigin='https://localhost:'+(proxy.address() as {port:number}).port;
 // Browser HTTP(S) traffic outside localhost is sent to a deny-only local proxy.
 denyProxy=httpServer((_q,r)=>{r.writeHead(403);r.end();});denyProxy.on('connect',(_q,socket)=>socket.destroy());
 await new Promise<void>((ok,no)=>{denyProxy!.once('error',no);denyProxy!.listen(0,'127.0.0.1',ok)});
 const deniedProxyPort=(denyProxy.address() as {port:number}).port;
 chrome=spawn(chromePath,['--headless=new','--no-sandbox','--disable-gpu','--ignore-certificate-errors','--remote-debugging-port=0','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost','--proxy-server=http://127.0.0.1:'+deniedProxyPort,'--proxy-bypass-list=localhost;127.0.0.1','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--window-size=390,844','--user-data-dir='+join(dir,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe']});
 stopBrowser=trackBrowserClose(chrome);
 const endpoint=await new Promise<string>((ok,no)=>{let all='';const timer=setTimeout(()=>no(Error('Chromium startup timeout.')),15000);chrome!.stderr!.on('data',d=>{all+=d;const m=/ws:\/\/[^\s/]+/.exec(all);if(m){clearTimeout(timer);ok(m[0].replace('ws:','http:'));}});chrome!.once('error',()=>{clearTimeout(timer);no(Error('Chromium unavailable.'));});chrome!.once('exit',()=>{clearTimeout(timer);no(Error('Chromium stopped.'));});});
 const [tab]=(await (await fetch(endpoint+'/json/list')).json() as {type:string;webSocketDebuggerUrl:string}[]).filter(t=>t.type==='page');
 assert(tab);ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise<void>((ok,no)=>{ws!.onopen=()=>ok();ws!.onerror=no;});
 let id=0;const waiting=new Map<number,{method:string;ok:(v:any)=>void;no:(v:unknown)=>void}>();const external=new Set<string>();
 ws.onmessage=e=>{const m=JSON.parse(String(e.data));if(m.id){const p=waiting.get(m.id);waiting.delete(m.id);if(m.error&&p)p.no(cdpCommandError(p.method,m.error));else p?.ok(m.result);}else if(m.method==='Network.requestWillBeSent'){const u=new URL(m.params.request.url);if(['http:','https:','ws:','wss:'].includes(u.protocol)&&u.host!==new URL(localOrigin).host)external.add(u.origin);}};
 const cdp=(method:string,params:unknown={})=>new Promise<any>((ok,no)=>{const n=++id;const timeout=setTimeout(()=>{waiting.delete(n);no(Error('CDP command timeout.'));},20000);waiting.set(n,{method,ok:v=>{clearTimeout(timeout);ok(v)},no:v=>{clearTimeout(timeout);no(v)}});ws!.send(JSON.stringify({id:n,method,params}));});
 const run=async(expression:string)=>{const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error('Synthetic browser assertion failed.');return r.result.value;};
 const until=async(expression:string)=>{const end=Date.now()+20000;while(Date.now()<end){if(await run(expression).catch(()=>false))return;await wait(100);}throw Error('Synthetic browser readiness timeout.');};
 const visit=async(path:string)=>{await cdp('Page.navigate',{url:localOrigin+path});await until('document.readyState==="complete" && location.pathname==='+JSON.stringify(path));};
 // A app recarrega-se sozinha quando a sessão acaba (aviso «saiu»), o que corta um
 // pedido a meio. Quem termina sessões e confirma o resultado fá-lo numa página parada.
 const still=()=>visit('/robots.txt');
 const post=(path:string,data:unknown,headers:Record<string,string>={})=>run('fetch('+JSON.stringify(path)+',{method:"POST",headers:'+JSON.stringify({'content-type':'application/json',...headers})+',body:'+JSON.stringify(JSON.stringify(data))+'}).then(async r=>({status:r.status,body:await r.text()}))');
 const login=(prefix:string,password:string)=>post(prefix+'api/auth/login',{who:FIXTURES.principal.handle,password});
 const account=async(prefix:string)=>{const result=await post(prefix+'api/rpc/getMe',{});return result.status;};
 await cdp('Page.enable');await cdp('Network.enable');
 await cdp('Network.setBlockedURLs',{urls:['*://lusorae.pt/*','*://*.lusorae.pt/*','*://tile.openstreetmap.org/*','*://*.google.com/*']});
 // O registo é o da própria aplicação: Trusted Types recusa endereços e HTML em texto solto.
 await visit('/entrar');await until('!!navigator.serviceWorker.controller');
 assert.equal(await run('(()=>{try{document.createElement("div").innerHTML="<b>x</b>";return "aceite";}catch(e){return e.name;}})()'),'TypeError');
 assert.equal((await login('/',normalSecrets.passwords.principal)).status,200);assert.equal(await account('/'),200);
 await visit('/');await until('!!localStorage.getItem("largo:dentro")');
 // The actual Stories chrome is the reported Android selection target. Touch metrics
 // are local to Chromium; they do not claim to emulate the native Android shell.
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await until('matchMedia("(hover: none) and (pointer: coarse)").matches && !!document.querySelector(".j-topo [data-ui-chrome]")');
 const storiesSelector='.j-topo strong, .j-topo button[aria-pressed=true]';
 assert.equal(await run('getComputedStyle(document.querySelector('+JSON.stringify(storiesSelector)+')).userSelect'),'none');
 const point=await run('(()=>{const e=document.querySelector('+JSON.stringify(storiesSelector)+');e.scrollIntoView({block:"center",behavior:"instant"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
 await run('getSelection()?.removeAllRanges(); true');
 await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await wait(800);await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await run('getSelection()?.toString()'),'');
 // A controlled fixture on the real app stylesheet exercises editable descendants
 // and copyable content without creating a real publication or message.
 await run(`(()=>{const box=document.createElement('section');box.id='selection-fixture';box.style.cssText='position:fixed;inset:auto 10px 12px;z-index:9999;background:white;color:black;padding:10px';const el=(tag,props,...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(props))e.setAttribute(k,v);e.append(...kids);return e;};box.append(el('button',{'data-ui-chrome':'',id:'selection-action'},'Ação'),el('article',{},el('h2',{id:'selection-title'},'Título copiável'),el('p',{id:'selection-text'},'Texto copiável'),el('a',{id:'selection-link',href:'#selection-text'},'Ligação copiável')),el('div',{'data-ui-chrome':''},el('input',{id:'selection-input',value:'texto editável'}),el('textarea',{id:'selection-area'},'rascunho editável'),el('span',{id:'selection-editable',contenteditable:'plaintext-only'},'Texto editável')));document.body.append(box);return true;})()`);
 const scoped=await run(`(()=>{const css=id=>getComputedStyle(document.getElementById(id)).userSelect;return {action:css('selection-action'),content:['selection-title','selection-text','selection-link','selection-input','selection-area','selection-editable'].map(css)};})()`);
 assert.equal(scoped.action,'none');assert(scoped.content.every(v=>v!=='none'));
 await run('document.getElementById("selection-input").focus(); true');
 const inputKey=async(key:string,code:string,n:number,modifiers=0,text?:string)=>{const props={key,code,windowsVirtualKeyCode:n,nativeVirtualKeyCode:n,modifiers};await cdp('Input.dispatchKeyEvent',{type:text===undefined?'rawKeyDown':'keyDown',...props,...(text!==undefined&&{text,unmodifiedText:text})});await cdp('Input.dispatchKeyEvent',{type:'keyUp',...props});};
 await inputKey('a','KeyA',65,2);assert.equal(await run('document.getElementById("selection-input").selectionEnd-document.getElementById("selection-input").selectionStart'),await run('document.getElementById("selection-input").value.length'));
 await run('document.getElementById("selection-action").addEventListener("click",()=>document.getElementById("selection-action").dataset.clicked="yes",{once:true});document.getElementById("selection-action").focus();true');
 await inputKey(' ','Space',32,0,' ');assert.equal(await run('document.getElementById("selection-action").dataset.clicked'),'yes');
 await cdp('Emulation.setTouchEmulationEnabled',{enabled:false});await cdp('Emulation.clearDeviceMetricsOverride');
 await until('!matchMedia("(hover: none) and (pointer: coarse)").matches');
 assert.notEqual(await run('getComputedStyle(document.getElementById("selection-action")).userSelect'),'none');
 assert.notEqual(await run('getComputedStyle(document.querySelector('+JSON.stringify(storiesSelector)+')).userSelect'),'none');
 const textPoint=await run('(()=>{const e=document.getElementById("selection-text");const r=document.createRange();r.setStart(e.firstChild,0);r.setEnd(e.firstChild,5);const b=r.getBoundingClientRect();getSelection()?.removeAllRanges();return {x:b.x+b.width/2,y:b.y+b.height/2};})()');
 await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...textPoint,button:'left',clickCount:2});await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...textPoint,button:'left',clickCount:2});
 assert.equal((await run('getSelection()?.toString()')).trim(),'Texto');
 await run('getSelection()?.removeAllRanges();document.getElementById("selection-fixture").remove();scrollTo(0,0);true');
 console.log('Chromium UI selection: Stories touch long press, chrome CSS only, content/editable/keyboard and desktop selection retained.');
 assert.equal(await run('fetch('+JSON.stringify(REVIEW_BASE)+').then(r=>r.status)'),403);
 assert.equal((await post(prefixReviewEntry,{}, {authorization:basic})).status,200); // 303 followed to review shell
 await visit(REVIEW_BASE+'entrar');assert.equal((await login(REVIEW_BASE,reviewSecrets.passwords.principal)).status,200);
 await visit(REVIEW_BASE);await until('!!localStorage.getItem("lusorae-review:largo:dentro")');
 assert.equal(await account(REVIEW_BASE),200);assert.equal(await account('/'),200);
 const cookies=(await cdp('Network.getAllCookies')).cookies as {name:string;path:string;httpOnly:boolean;secure:boolean}[];
 assert(cookies.some(c=>c.name==='__Host-contas'&&c.path==='/'&&c.httpOnly&&c.secure));
 assert(cookies.some(c=>c.name==='__Secure-lusorae-review-contas'&&c.path===REVIEW_BASE&&c.httpOnly&&c.secure));
 assert(cookies.some(c=>c.name==='__Secure-lusorae-review-proof'&&c.path===REVIEW_RESERVED&&c.httpOnly&&c.secure));
 assert.equal(await run('Array.from(document.querySelectorAll("a[href]")).filter(a=>a.origin===location.origin && !a.pathname.startsWith('+JSON.stringify(REVIEW_BASE)+')).length'),0);
 await cdp('Page.reload',{ignoreCache:true});await until('document.readyState==="complete"');assert.equal(await account(REVIEW_BASE),200);
 await still();assert.equal((await post(REVIEW_BASE+'api/auth/logout',{all:true})).status,200);
 assert.equal(await account(REVIEW_BASE),401);assert.equal(await account('/'),200);
 // Re-enter the synthetic application account, then exercise the separate
 // proof exit action without following into the intentional Basic prompt.
 await visit(REVIEW_BASE+'entrar');assert.equal((await login(REVIEW_BASE,reviewSecrets.passwords.principal)).status,200);
 await visit(REVIEW_BASE+'definicoes/aplicacao');
 await until('!!document.querySelector('+JSON.stringify('form[action="/__lusorae_review/exit"] button[type=submit]')+')');
 await still();await run('fetch("/__lusorae_review/exit",{method:"POST",redirect:"manual"}).then(()=>true)');
 assert.equal(await account(REVIEW_BASE),403);assert.equal(await account('/'),200);
 const remaining=(await cdp('Network.getAllCookies')).cookies as {name:string}[];
 assert(!remaining.some(c=>c.name.startsWith('__Secure-lusorae-review-')));
 await visit('/');await until('!!localStorage.getItem("largo:dentro")');await still();assert.equal((await post('/api/auth/logout',{all:true})).status,200);assert.equal(await account('/'),401);
 assert.equal(external.size,0,'unexpected outbound browser destination');
 console.log('Chromium synthetic review fixture: root SW active, independent cookies/storage, routes, refresh and logout; no external browser destination.');
}catch(error){originalFailure=error;throw error;}
finally{
 // Close the browser and its streams before removal; independent fixtures still
 // close even when Chromium did not close in time.
 await finishReviewFixture([
  ()=>ws?.close(),()=>stopBrowser?.(),
  async()=>{if(proxy){proxy.closeAllConnections();await new Promise<void>(ok=>proxy!.close(()=>ok()));}},
  async()=>{if(denyProxy){denyProxy.closeAllConnections();await new Promise<void>(ok=>denyProxy!.close(()=>ok()));}},
  ()=>gateway?.close(),()=>helper?.close(),()=>normal?.app.stop(),()=>review?.app.stop(),
 ],()=>removeBrowserFixture(dir),originalFailure);
}
