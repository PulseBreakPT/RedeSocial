import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessOpenPrefixPhase,openPhaseChecks} from './public-prefix-phase.mjs';
const hash='1'.repeat(64),manifest=Object.fromEntries(openPhaseChecks.filter(c=>c.hash).map(c=>[c.hash,hash]));
const records=()=>Object.fromEntries(openPhaseChecks.map(c=>[c.name,{headers:['HTTP/2 '+c.status,'Cache-Control: no-store','Strict-Transport-Security: max-age=604800','X-Robots-Tag: noindex, nofollow',...(c.restrictCsp?["Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options: nosniff','Referrer-Policy: no-referrer']:[]),...(c.json?['Content-Type: application/json']:[]),...(c.document?['Content-Type: text/html; charset=utf-8']:[]),...(c.basic?['WWW-Authenticate: Basic realm="Synthetic review"']:[])].join('\r\n'),tlsVerified:true,...(c.hash?{bodySha256:hash}:{}),...(c.noAccounts?{anonymousAccounts:0,anonymousMeAbsent:true,registrationClosed:true,adultBetaOnly:true}:{})}]));
test('explicit future phase validates anonymous observations only; never authorizes switch',()=>{
 assert.throws(()=>assessOpenPrefixPhase('closed',records(),manifest));
 assert.throws(()=>assessOpenPrefixPhase('open-review-prefix',records(),{}));
 assert.equal(assessOpenPrefixPhase('open-review-prefix',records(),manifest).verdict,'anonymous-observations-consistent');
});
test('rejects Basic on normal, absent challenge on reserved entry, wrong hash, private access, and missing evidence',()=>{
 for(const [name,mutate] of [
  ['normal-login',r=>r.headers+='\r\nWWW-Authenticate: Basic realm="Beta"'],
  ['review-entry',r=>r.headers=r.headers.replace(/\r\nWWW-Authenticate:.*/, '')],
  ['institutional-root',r=>r.bodySha256='2'.repeat(64)],
  ['normal-private-rpc',r=>r.headers=r.headers.replace('401','200')],
  ['normal-health-private',r=>r.headers=r.headers.replace('404','200')],
  ['review-helper-denied',r=>r.headers=r.headers.replace('403','200')],
  ['normal-state',r=>r.anonymousAccounts=1],
  ['normal-state',r=>r.anonymousMeAbsent=false],
  ['normal-state',r=>r.registrationClosed=false],
  ['normal-state',r=>r.adultBetaOnly=false],
  ['normal-state',r=>r.headers=r.headers.replace('application/json','text/html')],
  ['institutional-root',r=>r.tlsVerified=false],
  ['institutional-root',r=>r.headers=r.headers.replace('max-age=604800','max-age=1')],
  ['normal-worker',r=>r.headers+='\r\nStrict-Transport-Security: max-age=604800'],
  ['review-rpc-denied',r=>r.headers=r.headers.replace(/\r\nX-Robots-Tag:[^\r]+/, '')],
  ['legal:termos.html',r=>r.headers=r.headers.replace('nosniff','other')],
  ['legal:termos.html',r=>r.headers=r.headers.replace("form-action 'none'","form-action 'self'")],
  ['legal:termos.html',r=>r.bodySha256='3'.repeat(64)],
  ['digital-asset-links',r=>r.bodySha256='4'.repeat(64)],
  ['normal-unauthenticated-ws',r=>r.headers=r.headers.replace('401','101')],
  ['review-app-denied',r=>r.headers+='\r\nSet-Cookie: synthetic=1'],
  ['normal-worker',r=>r.headers=r.headers.replace('no-store','public')],
 ]){const obs=records();mutate(obs[name]);assert.equal(assessOpenPrefixPhase('open-review-prefix',obs,manifest).verdict,'investigate',name);}
 const obs=records();delete obs['review-rpc-denied'];assert.equal(assessOpenPrefixPhase('open-review-prefix',obs,manifest).verdict,'investigate');
});
