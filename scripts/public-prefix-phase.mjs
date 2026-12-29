// Evidence contract for a FUTURE approved open-with-review phase.
// No network or switch. Existing private-beta checks remain authoritative in
// their current phase; this validator cannot change phase or bypass them.
import {parseOriginHeaders} from './origin-headers.mjs';
import {PUBLIC_LEGAL_FILES} from './public-legal-files.mjs';
export const openPhaseChecks=Object.freeze([
 {name:'institutional-root',method:'GET',path:'/',status:200,hash:'landingSha256',document:true,restrictCsp:true,noindex:true},
 {name:'normal-login',method:'GET',path:'/entrar',status:200,document:true,noindex:true},
 {name:'normal-denounce',method:'GET',path:'/denunciar',status:200,document:true,noindex:true},
 {name:'normal-delete-entry',method:'GET',path:'/apagar-conta',status:200,document:true,noindex:true},
 {name:'normal-state-get-denied',method:'GET',path:'/api/auth/state',status:405},
 {name:'normal-state',method:'POST',path:'/api/auth/state',status:200,noAccounts:true,json:true},
 {name:'normal-private-rpc',method:'POST',path:'/api/rpc/getMe',status:401},
 {name:'normal-missing-media',method:'GET',path:'/media/lusorae-beta-probe-not-a-real-id',status:404},
 {name:'normal-worker',method:'GET',path:'/sw.js',status:200,worker:true},
 {name:'normal-health-private',method:'GET',path:'/saude',status:404},
 {name:'normal-transparency-private',method:'GET',path:'/transparencia.json',status:404},
 {name:'normal-unauthenticated-ws',method:'WS',path:'/api/vivo',status:401},
 ...PUBLIC_LEGAL_FILES.map(file=>({name:'legal:'+file,method:'GET',path:'/informacao-publica/'+file,status:200,document:true,restrictCsp:true,noindex:true,hash:'legal:'+file})),
 {name:'digital-asset-links',method:'GET',path:'/.well-known/assetlinks.json',status:200,json:true,hash:'dalSha256'},
 {name:'review-entry',method:'GET',path:'/__lusorae_review/entry',status:401,basic:true},
 {name:'review-app-denied',method:'GET',path:'/__lusorae_review/app/',status:403},
 {name:'review-rpc-denied',method:'POST',path:'/__lusorae_review/app/api/rpc/getMe',status:403},
 {name:'review-helper-denied',method:'GET',path:'/__lusorae_review/codes',status:403},
]);
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function restrictDocumentCsp(header){
 const map=new Map();
 for(const part of header.split(';').map(v=>v.trim()).filter(Boolean)){
  const [name,...values]=part.split(/\s+/);const key=name.toLowerCase();if(map.has(key))return false;map.set(key,values);
 }
 const none=key=>map.get(key)?.length===1&&map.get(key)[0]==="'none'";
 return ['default-src','frame-ancestors','base-uri','form-action'].every(none)&&(!map.has('connect-src')||none('connect-src'))&&(!map.has('script-src')||none('script-src'));
}
export function assessOpenPrefixPhase(phase,observations,manifest){
 if(phase!=='open-review-prefix')throw Error('Explicit future phase required.');
 if(!sha(manifest?.landingSha256)||!sha(manifest?.dalSha256)||!PUBLIC_LEGAL_FILES.every(f=>sha(manifest?.['legal:'+f])))throw Error('Approved landing/legal/DAL hashes required.');
 const results=openPhaseChecks.map(check=>{
  const record=observations?.[check.name],issues=[];
  if(!record||typeof record.headers!=='string')return {name:check.name,issues:['missing-evidence']};
  // The historical parser deliberately ignores all informational responses.
  // A WS 101 is an unexpected completed anonymous upgrade, not a success or
  // a generic invalid header. Only this fixed WS probe gets the special case.
  if(check.method==='WS'&&/^HTTP\/[\d.]+\s+101(?:\s|$)/i.test(record.headers))return {name:check.name,status:101,issues:['unexpected-ws-upgrade']};
  let origin;try{origin=parseOriginHeaders(record.headers);}catch{return {name:check.name,issues:['invalid-evidence']};}
  const {status,headers}=origin,values=name=>headers.get(name)??[];
  if(status!==check.status)issues.push('status');
  if(check.basic){if(!values('www-authenticate').some(v=>/^Basic\s+realm=/.test(v)))issues.push('entry-basic');}
  else if(values('www-authenticate').length)issues.push('unexpected-basic');
  if(['set-cookie','set-cookie2','authorization','proxy-authorization','location'].some(n=>values(n).length))issues.push('unexpected-state');
  if(!values('cache-control').some(v=>(check.worker?/(?:^|,)\s*(?:no-store|no-cache)\s*(?:,|$)/i:/(?:^|,)\s*no-store\s*(?:,|$)/i).test(v)))issues.push(check.worker?'worker-revalidation':'no-store');
  if(record.tlsVerified!==true||values('strict-transport-security').length!==1||!values('strict-transport-security').some(v=>{const m=/(?:^|;)\s*max-age=(\d+)\s*(?:;|$)/i.exec(v);return m&&Number(m[1])>=604800;}))issues.push('tls-hsts');
  if(!values('x-robots-tag').some(v=>/\bnoindex\b/i.test(v)))issues.push('noindex');
  if(check.restrictCsp&&(values('x-content-type-options').length!==1||values('x-content-type-options')[0].toLowerCase()!=='nosniff'||values('referrer-policy').length!==1||values('referrer-policy')[0].toLowerCase()!=='no-referrer'))issues.push('document-security-headers');
  if(check.restrictCsp&&!values('content-security-policy').some(restrictDocumentCsp))issues.push('document-csp');
  if(check.document&&!values('content-type').some(v=>/^text\/html(?:;|$)/i.test(v)))issues.push('document');
  if(check.hash&&(!sha(record.bodySha256)||record.bodySha256!==manifest[check.hash]))issues.push('document-hash');
  if(check.json&&!values('content-type').some(v=>/^application\/json(?:;|$)/i.test(v)))issues.push('json');
  if(check.noAccounts&&(record.anonymousAccounts!==0||record.anonymousMeAbsent!==true||record.registrationClosed!==true||record.adultBetaOnly!==true))issues.push('anonymous-account-evidence');
  return {name:check.name,status,issues};
 });
 // A collector must independently supply reviewed signed readiness evidence;
 // matching anonymous observations alone never authorizes switching phase.
 return {phase,verdict:results.every(r=>!r.issues.length)?'anonymous-observations-consistent':'investigate',results};
}
