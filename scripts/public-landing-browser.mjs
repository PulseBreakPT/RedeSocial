// Actual layout and keyboard proof for the public HTML, not a deployment.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,existsSync,readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';
import {validateLanding} from './public-landing-contract.mjs';
import {trackBrowserClose,removeBrowserFixture} from './browser-fixture-cleanup.mjs';

const chromePath=[process.env.CHROME_PATH,'/opt/pw-browsers/chromium','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>p&&existsSync(p));
if(!chromePath)throw Error('Chromium unavailable.');
const html=resolve('docs/seguranca/assets/lusorae-public-landing.html');validateLanding(readFileSync(html));
const url=pathToFileURL(html).href,dir=mkdtempSync(join(tmpdir(),'lusorae-landing-layout-'));
const denied=createServer((_q,r)=>{r.writeHead(403);r.end();});denied.on('connect',(_q,socket)=>socket.destroy());
let chrome,ws,stopBrowser,originalFailure;
try {
 await new Promise((ok,no)=>{denied.once('error',no);denied.listen(0,'127.0.0.1',ok);});
 const port=denied.address().port;
 chrome=spawn(chromePath,['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--proxy-server=http://127.0.0.1:'+port,'--user-data-dir='+join(dir,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe']});
 stopBrowser=trackBrowserClose(chrome);
 const endpoint=await new Promise((ok,no)=>{let all='';const timer=setTimeout(()=>no(Error('Chromium startup timeout.')),15000);chrome.stderr.on('data',d=>{all+=d;const m=/ws:\/\/[^\s/]+/.exec(all);if(m){clearTimeout(timer);ok(m[0].replace('ws:','http:'));}});chrome.once('error',()=>{clearTimeout(timer);no(Error('Chromium unavailable.'));});chrome.once('exit',()=>{clearTimeout(timer);no(Error('Chromium stopped.'));});});
 const [tab]=(await (await fetch(endpoint+'/json/list')).json()).filter(t=>t.type==='page');assert(tab);
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no;});
 let id=0;const waiting=new Map(),external=new Set();
 ws.onmessage=e=>{const m=JSON.parse(String(e.data));if(m.id){const p=waiting.get(m.id);waiting.delete(m.id);if(m.error)p?.no(Error('CDP command failed.'));else p?.ok(m.result);}else if(m.method==='Network.requestWillBeSent'&&/^(https?|wss?):/.test(m.params.request.url))external.add(new URL(m.params.request.url).origin);};
 const cdp=(method,params={})=>new Promise((ok,no)=>{const n=++id,t=setTimeout(()=>{waiting.delete(n);no(Error('CDP command timeout.'));},15000);waiting.set(n,{ok:v=>{clearTimeout(t);ok(v)},no:v=>{clearTimeout(t);no(v)}});ws.send(JSON.stringify({id:n,method,params}));});
 const run=async(expression)=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error('Landing browser assertion failed.');return r.result.value;};
 const key=async(key,code,v,text)=>{const event={key,code,windowsVirtualKeyCode:v,nativeVirtualKeyCode:v};await cdp('Input.dispatchKeyEvent',{type:text===undefined?'rawKeyDown':'keyDown',...event,...(text!==undefined&&{text,unmodifiedText:text})});await cdp('Input.dispatchKeyEvent',{type:'keyUp',...event});};
 const until=async(expression,label='page')=>{const end=Date.now()+10000;while(Date.now()<end){if(await run(expression).catch(()=>false))return;await wait(80);}throw Error('Landing browser readiness timeout: '+label);};
 await cdp('Page.enable');await cdp('Network.enable');await cdp('Network.setBlockedURLs',{urls:['http://*','https://*','ws://*','wss://*']});
 for(const [width,height,scheme] of [[320,640,'dark'],[390,760,'light'],[390,760,'dark'],[1440,900,'light'],[1440,900,'dark']]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:scheme},{name:'prefers-reduced-motion',value:'reduce'}]});
  await cdp('Page.navigate',{url:'about:blank'});await until('location.href==="about:blank"');
  await cdp('Page.navigate',{url});await until('document.readyState==="complete" && !!document.querySelector(".entrada")');
  // Native details may retain descendant geometry while content-visibility skips painting.
  // Check visibility and the space allocated to the disclosure itself independently.
  const layout=await run(`(()=>{const q=s=>document.querySelector(s),box=e=>e.getBoundingClientRect(),cta=box(q('.button'));return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,ctaHeight:cta.height,ctaBottom:cta.bottom,legal:[...document.querySelectorAll('nav a')].map(e=>box(e).height),open:q('details').open,articleVisible:q('article').checkVisibility(),disclosureHeight:box(q('details')).height,summaryHeight:box(q('summary')).height,bg:getComputedStyle(document.body).backgroundColor}})()`);
  assert.equal(layout.width,width);assert.equal(layout.overflow,false);assert(layout.ctaHeight>=44&&layout.ctaBottom<=height,'CTA outside initial viewport');assert.deepEqual(layout.legal,[44,44,44,44]);assert.equal(layout.open,false);assert.equal(layout.articleVisible,false);assert.equal(layout.disclosureHeight,layout.summaryHeight,'collapsed example occupies extra height');assert.equal(layout.bg,scheme==='dark'?'rgb(16, 16, 16)':'rgb(255, 255, 255)');
  const rendered=await cdp('Page.captureScreenshot',{format:'png'});assert(Buffer.from(rendered.data,'base64').length>1000,'empty layout rendering');
  await key('Tab','Tab',9);assert.equal(await run('document.activeElement.getAttribute("href")'),'/entrar');
  for(let n=0;n<5;n++)await key('Tab','Tab',9);
  assert.equal(await run('document.activeElement.tagName'),'SUMMARY');
  // Space and Enter are printable key events; the raw keydown alone has no generated text.
  await key(' ','Space',32,' ');await until('document.querySelector("details").open','Space opens summary');
  await key('Enter','Enter',13,'\r');await until('!document.querySelector("details").open','Enter closes summary');
  await key('Enter','Enter',13,'\r');await until('document.querySelector("details").open','Enter opens summary');
  assert.equal(await run('document.querySelector("article").checkVisibility()'),true);
  assert(await run('document.querySelector("details").getBoundingClientRect().height>document.querySelector("summary").getBoundingClientRect().height'));
  assert.equal(await run('document.documentElement.scrollWidth>innerWidth'),false);
  assert.equal(await run(`(()=>{document.querySelector('label[for=historia]').click();const h=document.getElementById('historia').checked&&getComputedStyle(document.querySelector('.noite-texto')).display!=='none';document.querySelector('.exemplo>label[for=mensagens]').click();const m=document.getElementById('mensagens').checked&&getComputedStyle(document.querySelector('.conversa')).display==='grid';document.querySelector('label[for=publicacao]').click();document.querySelector('label[for=gosto]').click();return h&&m&&document.getElementById('gosto').checked;})()`),true);
  assert.equal(await run(`(()=>{document.getElementById('gosto').click();return !document.getElementById('gosto').checked;})()`),true);
  console.log(`Landing Chromium ${width}×${height} ${scheme}: CTA inicial, legais 44px, sem overflow, demo recolhida e acessível por teclado.`);
 }
 assert.equal(external.size,0,'unexpected outbound browser destination');
} catch(error){ originalFailure=error;throw error; }
finally {
 try {
  ws?.close();
  // Wait for the process and its streams before removing its disposable profile.
  try { await stopBrowser?.(); }
  finally { denied.closeAllConnections();await new Promise(ok=>denied.close(()=>ok())); }
  await removeBrowserFixture(dir);
 } catch(error) {
  if(originalFailure)throw new AggregateError([originalFailure,error],'Landing assertion and fixture cleanup both failed.');
  throw error;
 }
}
