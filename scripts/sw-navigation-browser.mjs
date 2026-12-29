// Real Chromium fixture: local HTTP only, fresh profile, no account, secrets or production requests.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';

const chromium=[process.env.CHROME_PATH,'/opt/pw-browsers/chromium','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(f=>f&&existsSync(f));
if(!chromium)throw Error('Chromium indisponível para verificar recuperação.');
const dir=mkdtempSync(join(tmpdir(),'lusorae-sw-navigation-'));
const sw=readFileSync(new URL('../public/sw.js',import.meta.url));
const calls=[];let failure='none',chrome,ws;
const page=(id,text)=>`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"></head><body><main id="${id}">${text}</main></body></html>`;
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  calls.push({url:req.url,method:req.method});
  const html=(status,id,text)=>{res.writeHead(status,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(page(id,text));};
  if(path==='/sw.js'){res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});return res.end(sw);}
  if(path==='/ficheiros.json'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});return res.end('[]');}
  if(path==='/setup')return html(200,'setup','Teste local.');
  if(path==='/api/auth/state')return html(401,'auth','Acesso reservado.');
  if(path==='/__lusorae_review/app/entrar')return html(503,'review-unavailable','Revisão reservada.');
  if(path==='/perfil/fixture'){
    if(failure==='network')return req.socket.destroy();
    if(['404','401','403','429','503'].includes(failure))return html(Number(failure),'raw','Falha sintética.');
    return html(200,'recovered','Ligação recuperada.');
  }
  html(404,'unknown','Não encontrado.');
});
async function until(description,predicate,ms=12_000){
  const end=Date.now()+ms;while(Date.now()<end){if(await predicate().catch(()=>false))return;await wait(100);}
  throw Error('Não confirmado: '+description);
}
try{
  await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});
  const origin='http://localhost:'+server.address().port;
  chrome=spawn(chromium,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=localhost;127.0.0.1','--window-size=390,844','--remote-debugging-port=0','--user-data-dir='+join(dir,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe']});
  const endpoint=await new Promise((ok,no)=>{
    let output='';const timer=setTimeout(()=>no(Error('Chromium startup timeout.')),15_000);
    chrome.stderr.on('data',d=>{output+=d;const m=/ws:\/\/[^\s/]+/.exec(output);if(m){clearTimeout(timer);ok(m[0].replace('ws:','http:'));}});
    chrome.once('error',e=>{clearTimeout(timer);no(e);});
    chrome.once('exit',()=>{clearTimeout(timer);no(Error('Chromium stopped.'));});
  });
  const tab=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');
  assert.ok(tab);ws=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no;});
  let id=0;const waiting=new Map(),external=new Set();
  ws.onmessage=e=>{const m=JSON.parse(String(e.data));if(m.id){const p=waiting.get(m.id);waiting.delete(m.id);if(m.error)p?.no(Error(m.error.message));else p?.ok(m.result);}else if(m.method==='Network.requestWillBeSent'){
    const u=new URL(m.params.request.url);if(['http:','https:','ws:','wss:'].includes(u.protocol)&&u.origin!==origin)external.add(u.origin);
  }};
  const cdp=(method,params={})=>new Promise((ok,no)=>{
    const n=++id,t=setTimeout(()=>{waiting.delete(n);no(Error('CDP timeout: '+method));},15_000);
    waiting.set(n,{ok:v=>{clearTimeout(t);ok(v)},no:v=>{clearTimeout(t);no(v)}});ws.send(JSON.stringify({id:n,method,params}));
  });
  const run=async expression=>{const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error('Browser evaluation failed.');return r.result.value;};
  await cdp('Page.enable');await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  const initial=await cdp('Page.navigate',{url:origin+'/setup'});
  assert.ok(!initial.errorText,'Navegação local de configuração: '+(initial.errorText??''));
  try { await until('documento de configuração',()=>run('!!document.querySelector("#setup")')); } catch(e) { console.log('Setup fixture:',await run('({url:location.href,ready:document.readyState,title:document.title})').catch(()=>null),'pedidos locais:',calls);throw e; }
  await run('navigator.serviceWorker.register("/sw.js").then(()=>navigator.serviceWorker.ready).then(()=>true)');
  await until('service worker controla a página',()=>run('!!navigator.serviceWorker.controller'));
  const network=offline=>cdp('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  async function retry(label,{mode,fragment='',offline=false}){
    const path='/perfil/fixture?case='+label,url=origin+path+fragment;
    failure=mode;
    if(offline){await network(true);await until('navegador offline',()=>run('navigator.onLine===false'));}
    await cdp('Page.navigate',{url});
    await until(label+' fallback',()=>run('!!document.querySelector("#unavailable-title")'));
    assert.equal(await run('location.href'),url);
    assert.equal(await run('document.querySelector("main a").textContent.trim()'),'Tentar novamente');
    const appearance=await run('(()=>{const a=document.querySelector("main a");return {height:a.getBoundingClientRect().height,background:getComputedStyle(a).backgroundColor,live:document.getElementById("retry-status")?.getAttribute("role")};})()');
    assert.ok(appearance.height>=44&&appearance.background==='rgb(42, 92, 234)'&&appearance.live==='status','CSP CSS e estado acessível ativos em Chromium');
    const before=calls.filter(c=>c.url===path).length;
    failure='none';if(offline){await network(false);await until('navegador online',()=>run('navigator.onLine===true'));}
    const pos=await run('(()=>{const a=document.querySelector("main a"),r=a.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
    await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x:pos.x,y:pos.y,button:'left',clickCount:1});
    await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:pos.x,y:pos.y,button:'left',clickCount:1});
    await until(label+' resposta novamente obtida da rede',()=>run('!!document.querySelector("#recovered")'));
    assert.equal(await run('location.href'),url,label+' deve preservar caminho, query e fragmento');
    assert.ok(calls.filter(c=>c.url===path).length>before,label+' deve efetuar novo GET');
    assert.ok(calls.filter(c=>c.url===path).every(c=>c.method==='GET'),label+' não deve reenviar POST');
    console.log('ok   Chromium recuperação '+label+' — novo GET, URL preservado');
  }
  await retry('http503',{mode:'503'});
  await retry('network',{mode:'network',offline:true});
  await retry('fragment',{mode:'503',fragment:'#lugar'});
  // Auto-reconnect only the failed synthetic GET, preserving the original fragment and draft.
  await run('sessionStorage.setItem("fixture-draft","preserved")');
  const autoPath='/perfil/fixture?case=auto',autoUrl=origin+autoPath+'#lugar';
  failure='network';await network(true);await cdp('Page.navigate',{url:autoUrl});
  await until('auto fallback offline',()=>run('!!document.querySelector("#unavailable-title")&&navigator.onLine===false'));
  const autoBefore=calls.filter(c=>c.url===autoPath).length;
  failure='none';await network(false);
  await until('recuperação automática online',()=>run('!!document.querySelector("#recovered")'));
  assert.equal(await run('location.href'),autoUrl);
  assert.ok(calls.filter(c=>c.url===autoPath).length>autoBefore);
  assert.equal(await run('sessionStorage.getItem("fixture-draft")'),'preserved');
  console.log('ok   Chromium reconexão automática — novo GET, URL e rascunho sintético preservados');

  // Reset only the fixture's own counter to test three subsequent persistent attempts.
  await run('sessionStorage.removeItem("lusorae:network-recovery-v1")');
  const capPath='/perfil/fixture?case=cap',capUrl=origin+capPath+'#lugar';
  failure='503';await cdp('Page.navigate',{url:capUrl});
  await until('três tentativas e pausa',()=>run('document.getElementById("retry-status")?.textContent.includes("estão em pausa")'),30_000);
  const attempts=calls.filter(c=>c.url===capPath);
  assert.equal(attempts.length,4,'pedido inicial + no máximo 3 tentativas automáticas');
  assert.ok(attempts.every(c=>c.method==='GET'));
  await wait(2500);assert.equal(calls.filter(c=>c.url===capPath).length,attempts.length,'sem ciclo adicional');
  assert.equal(await run('sessionStorage.getItem("fixture-draft")'),'preserved');
  failure='none';
  const capPos=await run('(()=>{const r=document.getElementById("retry-link").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x:capPos.x,y:capPos.y,button:'left',clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:capPos.x,y:capPos.y,button:'left',clickCount:1});
  await until('retry manual após pausa',()=>run('!!document.querySelector("#recovered")'));
  assert.equal(await run('location.href'),capUrl);
  console.log('ok   Chromium limite persistente de 3 tentativas e recuperação manual após pausa');

  await run('sessionStorage.removeItem("lusorae:network-recovery-v1")');
  const notFoundPath='/perfil/fixture?case=notfound';
  failure='404';await cdp('Page.navigate',{url:origin+notFoundPath});
  await until('404 fallback neutro',()=>run('!!document.querySelector("#unavailable-title")'));
  const notFoundBefore=calls.filter(c=>c.url===notFoundPath).length;
  await wait(2500);assert.equal(calls.filter(c=>c.url===notFoundPath).length,notFoundBefore,'não repetir 404');
  for(const status of ['401','403','429']){
    failure=status;await cdp('Page.navigate',{url:origin+'/perfil/fixture?auth='+status});
    await until('estado HTTP original '+status,()=>run('!!document.querySelector("#raw")'));
    assert.equal(await run('!!document.querySelector("#unavailable-title")'),false);
  }
  failure='none';
  await cdp('Page.navigate',{url:origin+'/api/auth/state'});await until('401 original',()=>run('!!document.querySelector("#auth")'));
  await cdp('Page.navigate',{url:origin+'/__lusorae_review/app/entrar'});await until('503 review original',()=>run('!!document.querySelector("#review-unavailable")'));
  assert.equal(await run('!!document.querySelector("#unavailable-title")'),false);
  assert.equal(external.size,0,'nenhum pedido externo');
  console.log('ok   Chromium preserva 401 da API e prefixo reservado de revisão');
}finally{
  ws?.close();chrome?.kill();await wait(300);server.closeAllConnections();await new Promise(ok=>server.close(()=>ok()));
  rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
