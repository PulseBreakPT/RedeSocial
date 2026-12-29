// LOCAL CANDIDATE. Do not start from main/reviewMain. In a future deployment
// this loopback service must be inside the existing review PrivateNetwork and
// reached only via its protected Unix relay. Entry marker is generated ONLY
// after dedicated Basic authentication by a trusted proxy, never by a browser.
import {createServer,request,type IncomingMessage,type ServerResponse,type OutgoingHttpHeaders} from 'node:http';
import type {Duplex} from 'node:stream';
import {timingSafeEqual} from 'node:crypto';
import {REVIEW_BASE,REVIEW_RESERVED} from '../core/reviewPrefix';
import {requestTarget,ipAddress} from './webSecurity';
import {ReviewProofs} from './reviewProof';
const ORIGIN='https://lusorae.pt',ENTRY=REVIEW_RESERVED+'entry',EXIT=REVIEW_RESERVED+'exit',HELPER=REVIEW_RESERVED+'codes';
export const GATE_PROOF='__Secure-lusorae-review-proof';
export const ENTRY_MARKER='x-lusorae-review-entry-proof';
const ACCOUNT='__Secure-lusorae-review-contas',OAUTH='__Secure-lusorae-review-ida';
const tokenFormat=/^[a-f0-9]{64}$/;
export const prefixReviewEntry=ENTRY,prefixReviewExit=EXIT;
const safeCsp="default-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const NO_STORE={'cache-control':'private, no-store, max-age=0','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const uniqueCookie=(q:IncomingMessage,name:string)=>{
 const matches=(q.headers.cookie??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(name+'=')).map(v=>v.slice(name.length+1));return matches.length===1?matches[0]:undefined;
};
const exact=(a:unknown,b:string)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const proofCookie=(token:string,age:number)=>GATE_PROOF+'='+token+'; Path='+REVIEW_RESERVED+'; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
const reply=(q:IncomingMessage,r:ServerResponse,status:number,text:string,extra:OutgoingHttpHeaders={})=>{
 r.writeHead(status,{...NO_STORE,'content-security-policy':safeCsp,'content-type':'text/plain; charset=utf-8',...extra});r.end(q.method==='HEAD'?undefined:text);
};
const denied='Revisão indisponível. Volta à entrada reservada.';
function denyProof(q:IncomingMessage,r:ServerResponse,navigation:boolean){
 if(navigation&&(q.method==='GET'||q.method==='HEAD')&&q.headers['sec-fetch-mode']==='navigate'&&String(q.headers.accept??'').includes('text/html')){
  return reply(q,r,403,'<!doctype html><html lang="pt-PT"><meta charset="utf-8"><title>Revisão indisponível</title><p>A prova de acesso à revisão falta ou expirou.</p><p><a href="'+ENTRY+'">Voltar à entrada reservada</a></p></html>',{'content-type':'text/html; charset=utf-8'});
 }
 return reply(q,r,403,denied);
}
function selected(q:IncomingMessage){
 const {path,url}=requestTarget(q.url,ORIGIN);
 if(path===ENTRY&&q.url===ENTRY)return {kind:'entry' as const,path};
 if(path===EXIT&&q.url===EXIT)return {kind:'exit' as const,path};
 if(path===HELPER&&q.url===HELPER)return {kind:'helper' as const,path};
 // Require the literal prefix on the wire and the validated decoded path.
 if(!q.url?.startsWith(REVIEW_BASE)||!path.startsWith(REVIEW_BASE))return;
 const inner=path.slice(REVIEW_BASE.length-1);
 // Keep infrastructure-only routes and nested reserved routes private, even with proof.
 if(['/saude','/transparencia.json'].includes(inner)||inner===REVIEW_RESERVED.slice(0,-1)||inner.startsWith(REVIEW_RESERVED))return;
 return {kind:'app' as const,path:url.pathname.slice(REVIEW_BASE.length-1)+url.search};
}
function forwarded(q:IncomingMessage,helperToken?:string,ws=false):OutgoingHttpHeaders {
 const headers:OutgoingHttpHeaders={host:'lusorae.pt','x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1'};
 // The future protected Unix relay must overwrite these proxy headers.
 const forwardedIp=q.headers['x-forwarded-for'];if(typeof forwardedIp==='string'&&ipAddress(forwardedIp))headers['x-forwarded-for']=forwardedIp;
 for(const name of ['origin','user-agent','accept','accept-encoding','content-type','content-length','range','x-largo-account','access-control-request-method','access-control-request-headers']){
  const value=q.headers[name];if(typeof value==='string')headers[name]=value;
 }
 if(helperToken){headers['x-lusorae-review-helper']=helperToken;return headers;}
 const cookies=[ACCOUNT,OAUTH].flatMap(name=>{const value=uniqueCookie(q,name);return value!==undefined?[name+'='+value]:[];});
 if(cookies.length)headers.cookie=cookies.join('; ');
 if(ws){headers.connection='Upgrade';headers.upgrade='websocket';for(const name of ['sec-websocket-key','sec-websocket-version','sec-websocket-protocol','sec-websocket-extensions']){const value=q.headers[name];if(typeof value==='string')headers[name]=value;}}
 return headers;
}
function reviewCookies(values:string[]|undefined){
 for(const value of values??[]){
  const [pair,...attrs]=value.split(';').map(v=>v.trim()),name=pair?.split('=')[0],lower=attrs.map(v=>v.toLowerCase());
  if(![ACCOUNT,OAUTH].includes(name??'')||!lower.includes('path='+REVIEW_BASE)||!lower.includes('secure')||!lower.includes('httponly')||lower.some(x=>x.startsWith('domain=')))throw Error('Unexpected review cookie.');
 }
 return values;
}
function responseHeaders(up:IncomingMessage):OutgoingHttpHeaders{
 const out:OutgoingHttpHeaders={...NO_STORE};
 for(const [key,value] of Object.entries(up.headers)){
  if(value===undefined||['connection','transfer-encoding','keep-alive','upgrade','trailer','proxy-authenticate','proxy-authorization','www-authenticate','set-cookie','cache-control','etag','last-modified','server'].includes(key))continue;
  if(key==='location'){
   if(typeof value!=='string')throw Error('Unexpected review redirect.');
   const target=new URL(value,ORIGIN);if(target.origin!==ORIGIN||!target.pathname.startsWith(REVIEW_RESERVED))throw Error('Unexpected review redirect.');
  }
  out[key]=value;
 }
 const cookies=reviewCookies(up.headers['set-cookie']);if(cookies?.length)out['set-cookie']=cookies;
 out['cache-control']=NO_STORE['cache-control'];out['x-robots-tag']=NO_STORE['x-robots-tag'];out['referrer-policy']='no-referrer';
 const vary=typeof up.headers.vary==='string'?up.headers.vary.split(',').map(s=>s.trim()):[];if(!vary.some(x=>x.toLowerCase()==='cookie'))vary.push('Cookie');out.vary=vary.join(', ');
 return out;
}
const refuse=(socket:Duplex,code:number)=>socket.end('HTTP/1.1 '+code+' Denied\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n');
export async function openReviewPrefixGateway(opts:{appPort:number;helperPort:number;entryToken:string;helperToken:string;ttl?:number;capacity?:number}){
 if([opts.appPort,opts.helperPort].some(p=>!Number.isSafeInteger(p)||p<1||p>65535)||opts.appPort===opts.helperPort||!tokenFormat.test(opts.entryToken)||!tokenFormat.test(opts.helperToken)||opts.entryToken===opts.helperToken)throw Error('Invalid isolated gateway configuration.');
 const proofs=new ReviewProofs(opts.ttl,opts.capacity);
 const server=createServer((q,r)=>{
  try{
   const target=selected(q);if(!target)return reply(q,r,404,'Not found.');
   if(target.kind==='entry'){
    // This marker is meaningful ONLY on the protected Unix relay, created by
    // the dedicated authenticated reverse-proxy location. No other listener.
    if(!exact(q.headers[ENTRY_MARKER],opts.entryToken))return reply(q,r,403,denied);
    if(q.method==='GET'||q.method==='HEAD')return reply(q,r,200,'<!doctype html><html lang="pt-PT"><meta charset="utf-8"><title>Revisão reservada</title><p>Ambiente sintético. Não introduzas dados reais.</p><form method="post" action="'+ENTRY+'"><button>Aceder à revisão</button></form></html>',{'content-type':'text/html; charset=utf-8'});
    if(q.method!=='POST'||q.headers.origin!==ORIGIN||Number(q.headers['content-length']??0)>1024||q.headers['transfer-encoding'])return reply(q,r,403,denied);
    q.resume();const next=proofs.issue(uniqueCookie(q,GATE_PROOF));if(!next)return reply(q,r,503,denied);
    return reply(q,r,303,'Review entry.',{location:REVIEW_BASE,'set-cookie':proofCookie(next.token,next.maxAge)});
   }
   const token=uniqueCookie(q,GATE_PROOF),key=proofs.authenticate(token);if(!key)return denyProof(q,r,target.kind==='app'&&!/^\/(api|media|assets|fonts)(?:\/|$)/.test(target.path));
   if(target.kind==='exit'){
    if(q.method!=='POST'||q.headers.origin!==ORIGIN)return reply(q,r,403,denied);
    q.resume();proofs.revoke(token);return reply(q,r,303,'Review ended.',{location:ENTRY,'set-cookie':[proofCookie('',0),...([ACCOUNT,OAUTH].map(name=>name+'=; Max-Age=0; Path='+REVIEW_BASE+'; HttpOnly; Secure; SameSite=Lax'))]});
   }
   if(target.kind==='helper'&&q.method!=='GET')return reply(q,r,404,'Not found.');
   const upstream=request({hostname:'127.0.0.1',port:target.kind==='helper'?opts.helperPort:opts.appPort,path:target.path,method:q.method,headers:forwarded(q,target.kind==='helper'?opts.helperToken:undefined)},up=>{
    if(!proofs.stillValid(key)){up.destroy();if(!r.headersSent)reply(q,r,403,denied);else r.destroy();return;}
    try{r.writeHead(up.statusCode??503,responseHeaders(up));up.on('error',()=>r.destroy());up.pipe(r);}catch{up.destroy();if(!r.headersSent)reply(q,r,503,denied);else r.destroy();}
   });
   upstream.on('error',()=>{if(!r.headersSent&&!r.destroyed)reply(q,r,503,denied);else r.destroy();});
   const release=proofs.bind(key,()=>{upstream.destroy();r.destroy();});if(!release){upstream.destroy();return reply(q,r,403,denied);}
   r.once('close',()=>{release();upstream.destroy();});r.once('finish',release);q.once('aborted',()=>upstream.destroy());
   q.pipe(upstream);
  }catch{if(!r.headersSent)reply(q,r,403,denied);else r.destroy();}
 });
 server.on('upgrade',(q,socket,head)=>{
  try{
   const target=selected(q),key=proofs.authenticate(uniqueCookie(q,GATE_PROOF));
   if(!key||target?.kind!=='app'||target.path!=='/api/vivo'||q.headers.origin!==ORIGIN)return refuse(socket,403);
   let peer:Duplex|undefined;
   const upstream=request({hostname:'127.0.0.1',port:opts.appPort,path:target.path,method:'GET',headers:forwarded(q,undefined,true)});
   const release=proofs.bind(key,()=>{peer?.destroy();upstream.destroy();socket.destroy();});
   if(!release){upstream.on('error',()=>{});upstream.destroy();return refuse(socket,403);}
   socket.once('close',()=>{release();peer?.destroy();upstream.destroy();});socket.on('error',()=>socket.destroy());
   upstream.on('upgrade',(res,next,upHead)=>{
    peer=next;if(!proofs.stillValid(key)){next.destroy();socket.destroy();return;}
    const names=['upgrade','connection','sec-websocket-accept','sec-websocket-protocol','sec-websocket-extensions'];
    const headers=names.flatMap(name=>typeof res.headers[name]==='string'?[name+': '+res.headers[name]]:[]).join('\r\n');
    socket.write('HTTP/1.1 101 Switching Protocols\r\n'+headers+'\r\n\r\n');
    if(upHead.length)socket.write(upHead);if(head.length)next.write(head);
    next.once('close',()=>socket.destroy());next.on('error',()=>socket.destroy());socket.pipe(next);next.pipe(socket);
   });
   upstream.on('response',res=>{res.resume();release();refuse(socket,res.statusCode===401?401:403);});
   upstream.on('error',()=>{release();if(!socket.destroyed)refuse(socket,503);});upstream.end();
  }catch{refuse(socket,403);}
 });
 server.requestTimeout=5*60_000;server.headersTimeout=15_000;server.keepAliveTimeout=5_000;server.maxHeadersCount=100;
 await new Promise<void>((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});
 return {port:(server.address() as {port:number}).port,close:()=>new Promise<void>(ok=>{proofs.close();server.close(()=>ok());server.closeAllConnections();})};
}
