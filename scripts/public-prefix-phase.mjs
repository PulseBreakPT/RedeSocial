// Evidence contract for a FUTURE approved open-with-review phase.
// No network or switch. Existing private-beta checks remain authoritative in
// their current phase; this validator cannot change phase or bypass them.
import {parseOriginHeaders} from './private-beta-check.mjs';
export const openPhaseChecks=Object.freeze([
 {name:'institutional-root',method:'GET',path:'/',status:200,hash:true,document:true},
 {name:'normal-login',method:'GET',path:'/entrar',status:200,document:true},
 {name:'normal-state',method:'POST',path:'/api/auth/state',status:200,noAccounts:true},
 {name:'normal-private-rpc',method:'POST',path:'/api/rpc/getMe',status:401},
 {name:'normal-missing-media',method:'GET',path:'/media/lusorae-beta-probe-not-a-real-id',status:404},
 {name:'normal-worker',method:'GET',path:'/sw.js',status:200},
 {name:'normal-health-private',method:'GET',path:'/saude',status:404},
 {name:'normal-transparency-private',method:'GET',path:'/transparencia.json',status:404},
 {name:'review-entry',method:'GET',path:'/__lusorae_review/entry',status:401,basic:true},
 {name:'review-app-denied',method:'GET',path:'/__lusorae_review/app/',status:403},
 {name:'review-rpc-denied',method:'POST',path:'/__lusorae_review/app/api/rpc/getMe',status:403},
 {name:'review-helper-denied',method:'GET',path:'/__lusorae_review/codes',status:403},
]);
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function assessOpenPrefixPhase(phase,observations,manifest){
 if(phase!=='open-review-prefix')throw Error('Explicit future phase required.');
 if(!sha(manifest?.landingSha256))throw Error('Approved institutional landing hash required.');
 const results=openPhaseChecks.map(check=>{
  const record=observations?.[check.name],issues=[];
  if(!record||typeof record.headers!=='string')return {name:check.name,issues:['missing-evidence']};
  let origin;try{origin=parseOriginHeaders(record.headers);}catch{return {name:check.name,issues:['invalid-evidence']};}
  const {status,headers}=origin,values=name=>headers.get(name)??[];
  if(status!==check.status)issues.push('status');
  if(check.basic){if(!values('www-authenticate').some(v=>/^Basic\s+realm=/.test(v)))issues.push('entry-basic');}
  else if(values('www-authenticate').length)issues.push('unexpected-basic');
  if(['set-cookie','set-cookie2','authorization','proxy-authorization','location'].some(n=>values(n).length))issues.push('unexpected-state');
  if(!values('cache-control').some(v=>/(?:^|,)\s*no-store\s*(?:,|$)/i.test(v)))issues.push('no-store');
  if(check.document&&!values('content-type').some(v=>/^text\/html(?:;|$)/i.test(v)))issues.push('document');
  if(check.hash&&(!sha(record.bodySha256)||record.bodySha256!==manifest.landingSha256))issues.push('landing-hash');
  if(check.noAccounts&&record.anonymousAccounts!==0)issues.push('anonymous-account-evidence');
  return {name:check.name,status,issues};
 });
 // A collector must independently supply reviewed signed readiness evidence;
 // matching anonymous observations alone never authorizes switching phase.
 return {phase,verdict:results.every(r=>!r.issues.length)?'anonymous-observations-consistent':'investigate',results};
}
