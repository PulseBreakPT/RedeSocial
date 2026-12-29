import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessOpenPrefixPhase,openPhaseChecks} from './public-prefix-phase.mjs';
const hash='1'.repeat(64),manifest={landingSha256:hash};
const records=()=>Object.fromEntries(openPhaseChecks.map(c=>[c.name,{headers:['HTTP/2 '+c.status,'Cache-Control: no-store',...(c.document?['Content-Type: text/html; charset=utf-8']:[]),...(c.basic?['WWW-Authenticate: Basic realm="Synthetic review"']:[])].join('\r\n'),...(c.hash?{bodySha256:hash}:{}),...(c.noAccounts?{anonymousAccounts:0}:{})}]));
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
  ['review-app-denied',r=>r.headers+='\r\nSet-Cookie: synthetic=1'],
  ['normal-worker',r=>r.headers=r.headers.replace('no-store','public')],
 ]){const obs=records();mutate(obs[name]);assert.equal(assessOpenPrefixPhase('open-review-prefix',obs,manifest).verdict,'investigate',name);}
 const obs=records();delete obs['review-rpc-denied'];assert.equal(assessOpenPrefixPhase('open-review-prefix',obs,manifest).verdict,'investigate');
});
