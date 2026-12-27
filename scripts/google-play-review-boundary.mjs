// Verificação offline de observações fornecidas explicitamente pelo operador.
// Não faz pedidos, não altera Nginx e não autoriza exposição de rotas.
import { assess, parseOriginHeaders } from './private-beta-check.mjs';
const prefix='/informacao-publica/';
export { PUBLIC_LEGAL_FILES as legalFiles } from './public-legal-files.mjs';
import { PUBLIC_LEGAL_FILES as legalFiles } from './public-legal-files.mjs';
export const reviewBoundaryChecks=Object.freeze([
 ...legalFiles.flatMap(file=>['GET','HEAD'].map(method=>({name:'legal:'+file+':'+method,path:prefix+file,method,kind:'legal',file}))),
 ...legalFiles.flatMap(file=>['GET','HEAD'].map(method=>({name:'legal-query:'+file+':'+method,path:prefix+file+'?probe=synthetic',method,kind:'legal',file}))),
 ...legalFiles.map(file=>({name:'legal-method-override:'+file+':POST',path:prefix+file,method:'POST',requestHeaders:{'X-HTTP-Method-Override':'GET'},kind:'refuse'})),
 ...legalFiles.flatMap(file=>['POST','PUT','PATCH','DELETE','OPTIONS','TRACE'].map(method=>({name:'legal:'+file+':'+method,path:prefix+file,method,kind:'refuse'}))),
 {name:'showcase-entry',path:'/',method:'GET',kind:'showcase'},
 ...['/entrar','/apagar-conta','/api/auth/state','/api/rpc/getMe','/media/lusorae-beta-probe-not-a-real-id','/sw.js'].map(path=>({name:'gate:'+path,path,method:'GET',kind:'gate'})),
 ...['/','/api/auth/state','/api/rpc/getMe'].map(path=>({name:'gate-post:'+path,path,method:'POST',kind:'gate'})),
 ...[prefix,prefix+'outro.html',prefix+'privacidade.html/',prefix+'privacidade.html.bak',prefix+'privacidade.html%2F',prefix+'privacidade.html.extra',prefix+'%70rivacidade.html',prefix+'./privacidade.html',prefix+'//privacidade.html',prefix+'termos.html/',prefix+'termos.html.bak',prefix+'%74ermos.html'].map(path=>({name:'other:'+path,path,method:'GET',kind:'refuse'})),
]);
const directives=(header)=>{const map=new Map();for(const [raw,...rest] of header.split(';').map(s=>s.trim().split(/\s+/)).filter(v=>v[0])){const name=raw.toLowerCase();if(map.has(name))return null;map.set(name,rest);}return map;};
const none=(map,key)=>{const v=map.get(key);return v?.length===1&&v[0]==="'none'";};
const sha=(value)=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function checkPublic(response,check,record,manifest){
 const {status,headers}=response, issues=[], values=name=>headers.get(name)??[];
 if(status!==200)issues.push('not-200');
 if(values('content-type').length!==1||!/^text\/html(?:;\s*charset=utf-8)?$/i.test(values('content-type')[0]??''))issues.push('content-type');
 if(!values('cache-control').some(v=>/(?:^|,)\s*no-store\s*(?:,|$)/i.test(v)))issues.push('no-store');
 for(const name of ['set-cookie','set-cookie2','location','www-authenticate','authorization','proxy-authorization'])if(values(name).length)issues.push('unexpected-'+name);
 if(values('x-content-type-options').length!==1||values('x-content-type-options')[0].toLowerCase()!=='nosniff')issues.push('nosniff');
 if(values('referrer-policy').length!==1||values('referrer-policy')[0].toLowerCase()!=='no-referrer')issues.push('referrer-policy');
 if(!values('content-security-policy').some(v=>{const d=directives(v);return d&&['default-src','frame-ancestors','base-uri','form-action'].every(k=>none(d,k))&&(!d.has('connect-src')||none(d,'connect-src'))&&(!d.has('script-src')||none(d,'script-src'));}))issues.push('csp');
 if(values('strict-transport-security').length!==1||!values('strict-transport-security').some(v=>{const m=/(?:^|;)\s*max-age=(\d+)\s*(?:;|$)/i.exec(v);return m&&Number(m[1])>=604800;}))issues.push('hsts');
 if(check.method==='GET'){
  const approved=manifest?.[check.file];
  if(!sha(approved)||!sha(record.bodySha256)||record.bodySha256!==approved)issues.push('document-hash');
 }
 return issues;
}
// phase="closed" preserva o estado atual; "informative" só avalia um estado FUTURO autorizado.
// observations é mapa de nomes fixos para {headers: string, bodySha256?: string}; sem credenciais.
export function assessReviewBoundary(phase,observations,manifest={}){
 if(!['closed','informative'].includes(phase))throw Error('fase inválida');
 const results=reviewBoundaryChecks.map(check=>{
  const record=observations?.[check.name];
  if(!record||typeof record.headers!=='string')return {name:check.name,status:null,issues:['missing-evidence']};
  let response;try{response=parseOriginHeaders(record.headers);}catch{return {name:check.name,status:null,issues:['invalid-evidence']};}
  let issues;
  if(check.kind==='showcase'){
   issues=assess({name:check.name,secure:true,...(phase==='informative'?{publicDocument:true}:{showcaseRedirect:true})},response).issues;
   for(const name of ['set-cookie','set-cookie2','www-authenticate','authorization','proxy-authorization'])if(response.headers.has(name))issues.push('unexpected-'+name);
  }else if(check.kind==='gate'||(phase==='closed'&&check.kind==='legal')){
   issues=assess({name:check.name,gate:true},response).issues;
   for(const name of ['set-cookie','set-cookie2','location','authorization','proxy-authorization'])if(response.headers.has(name))issues.push('unexpected-'+name);
  }else if(check.kind==='legal'){
   issues=checkPublic(response,check,record,manifest);
  }else {
   // Variações de caminho e métodos proibidos podem receber 401, 403, 404 ou 405.
   // Redirecionar à SPA ou responder com conteúdo é indevido.
   issues=[401,403,404,405].includes(response.status)?[]:['not-denied'];
   if(['set-cookie','set-cookie2','location','authorization','proxy-authorization'].some(name=>response.headers.has(name)))issues.push('unexpected-state-or-redirect');
  }
  return {name:check.name,status:response.status,issues};
 });
 return {phase,verdict:results.every(r=>!r.issues.length)?'observations-consistent':'investigate',results};
}
