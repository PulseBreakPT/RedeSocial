// Anonymous observations only, no cookies, credentials, redirects or user URLs.
// No operation changes registration, account, media, Nginx or the selected phase.
import {request} from 'node:https';
import {randomBytes,createHash} from 'node:crypto';
import {openPhaseChecks,assessOpenPrefixPhase} from './public-prefix-phase.mjs';
import {readEntryPhase,readOpenManifest} from './entry-phase.mjs';
const origin='https://lusorae.pt',max=128*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const rawHeaders=r=>'HTTP/1.1 '+r.statusCode+'\r\n'+r.rawHeaders.reduce((a,v,i)=>a+(i%2?v+'\r\n':v+': '),'');
function observeHttp(check,remainingMs=10000){
 return new Promise((resolve,reject)=>{
  let timer;const ok=v=>{clearTimeout(timer);resolve(v);},no=e=>{clearTimeout(timer);reject(e);};
  const post=check.method==='POST',ws=check.method==='WS';
  const headers={...((post||check.name==='normal-state-get-denied')&&{Origin:origin}),...(post&&{'Content-Type':'application/json','Content-Length':'2'}),...(ws&&{Origin:origin,Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':randomBytes(16).toString('base64')})};
  const q=request(origin+check.path,{method:ws?'GET':check.method,headers,rejectUnauthorized:true,agent:false},r=>{
   const parts=[];let n=0,tlsVerified=r.socket.authorized===true;
   r.on('data',c=>{n+=c.length;if(n>max){r.destroy();q.destroy(Error('Resposta demasiado grande.'));return;}parts.push(c);});
   r.on('error',no);r.on('end',()=>ok({headers:rawHeaders(r),tlsVerified,body:Buffer.concat(parts)}));
  });
  // An unexpected anonymous upgrade is failed and immediately disconnected;
  // no WebSocket frames, subscription, or data are exchanged.
  q.on('upgrade',(r,socket)=>{const observation={headers:rawHeaders(r),tlsVerified:socket.authorized===true,body:Buffer.alloc(0)};socket.destroy();ok(observation);});
  timer=setTimeout(()=>q.destroy(Error('Prazo absoluto excedido.')),Math.min(10000,remainingMs));timer.unref?.();
  q.setTimeout(8000,()=>q.destroy(Error('Tempo de verificação excedido.')));q.on('error',no);q.end(post?'{}':undefined);
 });
}
export async function collectOpenPrefixObservations(transport=observeHttp){
 const entries=[];let stopped=false;const deadline=Date.now()+45000;
 // Pace sequentially; these are ordinary anonymous reads or read-only RPCs.
 for(const check of openPhaseChecks){
  const remaining=deadline-Date.now();if(stopped||remaining<=0){entries.push([check.name,null]);continue;}
  try{
   const r=await transport(check,remaining);
   if(!r||typeof r.headers!=='string'||!Buffer.isBuffer(r.body)||r.body.length>max)throw Error('Observação inválida.');
   const record={headers:r.headers,tlsVerified:r.tlsVerified===true};
   if(check.hash)record.bodySha256=hash(r.body);
   if(check.noAccounts){
    const value=JSON.parse(r.body.toString('utf8'));
    record.anonymousAccounts=Array.isArray(value.accounts)?value.accounts.length:-1;
    record.anonymousMeAbsent=!Object.hasOwn(value,'me');
    record.registrationClosed=value.registrationClosed===true;
    record.adultBetaOnly=value.methods?.adultBetaOnly===true;
   }
   entries.push([check.name,record]);
  }catch{entries.push([check.name,null]);stopped=true;}
 }
 return Object.fromEntries(entries);
}
export async function inspectOpenPrefixPhase({phase=readEntryPhase(),manifest,expectedLandingSha256,transport}={}){
 if(phase.phase!=='open-review-prefix')throw Error('Fase de abertura não selecionada.');
 const approved=manifest??readOpenManifest(phase);
 if(expectedLandingSha256!==undefined&&(!/^[a-f0-9]{64}$/.test(expectedLandingSha256)||approved.landingSha256!==expectedLandingSha256))throw Error('Hash institucional esperado não corresponde.');
 const observations=await collectOpenPrefixObservations(transport);
 // Only statuses and issue labels leave this function, never response bodies,
 // account records, cookies, credentials, actual header values or user data.
 return assessOpenPrefixPhase(phase.phase,observations,approved);
}
