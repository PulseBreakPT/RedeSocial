import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {ENTRY_PHASE_PATH,PUBLIC_LANDING_PATH,readEntryPhase,readOpenManifest,validateEntryPhase} from './entry-phase.mjs';
import {PUBLIC_LEGAL_FILES} from './public-legal-files.mjs';
import {openPhaseChecks} from './public-prefix-phase.mjs';
import {collectOpenPrefixObservations,inspectOpenPrefixPhase} from './open-prefix-observations.mjs';
import {checks,inspectEntryPhase} from './private-beta-check.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const phaseBody={version:1,phase:'open-review-prefix',legalSha256:Object.fromEntries(PUBLIC_LEGAL_FILES.map(f=>[f,hash(f)])),dalSha256:hash('dal')};
const phase=validateEntryPhase(phaseBody),landing=readFileSync(new URL('../docs/seguranca/assets/lusorae-public-landing.html',import.meta.url));
function mockFs({body=JSON.stringify(phaseBody),badMode=false,badOwner=false,badParent=false,missing=false,symlink=false}={}){
 const files=new Map([[ENTRY_PHASE_PATH,Buffer.from(body)],[PUBLIC_LANDING_PATH,landing]]);
 return {
  lstatSync(path){if(missing&&path===ENTRY_PHASE_PATH)throw Object.assign(Error('missing'),{code:'ENOENT'});if([dirname(ENTRY_PHASE_PATH),dirname(PUBLIC_LANDING_PATH)].includes(path))return {isDirectory:()=>true,uid:0,mode:badParent?0o777:0o755};const bytes=files.get(path);if(!bytes)throw Error('unexpected path');return {isFile:()=>!symlink,uid:badOwner?1000:0,nlink:1,mode:badMode?0o666:0o644,size:bytes.length};},
  readFileSync(path){return files.get(path);},realpathSync:path=>path,
 };
}
test('missing root marker preserves historical phase; malformed, extra fields or permissions fail closed',()=>{
 assert.deepEqual(readEntryPhase(mockFs({missing:true})),{phase:'private-beta'});
 assert.deepEqual(readEntryPhase(mockFs({body:JSON.stringify({version:1,phase:'private-beta'})})),{phase:'private-beta'});
 assert.deepEqual(readEntryPhase(mockFs()),phase);
 for(const opts of [{body:'invalid'},{body:JSON.stringify({...phaseBody,unexpected:true})},{badMode:true},{badOwner:true},{badParent:true},{symlink:true}])assert.throws(()=>readEntryPhase(mockFs(opts)));
 assert.throws(()=>validateEntryPhase({...phaseBody,legalSha256:{'termos.html':hash('x')}}));
 const m=readOpenManifest(phase,mockFs());assert.equal(m.landingSha256,hash(landing));assert.equal(m['legal:termos.html'],hash('termos.html'));assert.throws(()=>readOpenManifest({phase:'private-beta'},mockFs()));
});
function response(c,overrides={}){
 const body=c.noAccounts?Buffer.from(JSON.stringify({accounts:[],registrationClosed:true,methods:{adultBetaOnly:true}})):c.hash==='landingSha256'?landing:c.hash==='dalSha256'?Buffer.from('dal'):c.hash?.startsWith('legal:')?Buffer.from(c.hash.slice(6)):Buffer.from('');
 return {headers:['HTTP/2 '+c.status,'Cache-Control: no-store','Strict-Transport-Security: max-age=604800','X-Robots-Tag: noindex, nofollow',...(c.restrictCsp?["Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options: nosniff','Referrer-Policy: no-referrer']:[]),...(c.document?['Content-Type: text/html']:[]),...(c.json?['Content-Type: application/json']:[]),...(c.basic?['WWW-Authenticate: Basic realm="Synthetic"']:[])].join('\r\n'),tlsVerified:true,body,...overrides};
}
test('collector fixed allowlist probes only, authenticates no user, converts responses to observations without body',async()=>{
 const calls=[];const transport=async c=>{calls.push([c.method,c.path]);return response(c);};
 const obs=await collectOpenPrefixObservations(transport);assert.deepEqual(calls,openPhaseChecks.map(c=>[c.method,c.path]));
 assert.equal(obs['normal-state'].anonymousMeAbsent,true);assert.equal(obs['normal-state'].anonymousAccounts,0);assert(!('body'in obs['normal-state']));
 const result=await inspectOpenPrefixPhase({phase,manifest:readOpenManifest(phase,mockFs()),transport});
 assert.equal(result.verdict,'anonymous-observations-consistent');assert(!JSON.stringify(result).includes('Synthetic'));
});
test('collector fails on wrong hash, registration reopening, present me, missing evidence and unexpected private upgrade',async()=>{
 const manifest=readOpenManifest(phase,mockFs());
 for(const mutate of [
  c=>c.name==='institutional-root'?response(c,{body:Buffer.from('different')}):response(c),
  c=>c.noAccounts?response(c,{body:Buffer.from(JSON.stringify({accounts:[],me:'synthetic',registrationClosed:true,methods:{adultBetaOnly:true}}))}):response(c),
  c=>c.noAccounts?response(c,{body:Buffer.from(JSON.stringify({accounts:[],registrationClosed:false,methods:{adultBetaOnly:true}}))}):response(c),
  c=>c.method==='WS'?response(c,{headers:'HTTP/1.1 101 Switching Protocols'}):response(c),
 ])assert.equal((await inspectOpenPrefixPhase({phase,manifest,transport:async c=>mutate(c)})).verdict,'investigate');
 let called=0;const r=await inspectOpenPrefixPhase({phase,manifest,transport:async()=>{called++;throw Error('offline');}});assert.equal(r.verdict,'investigate');assert.equal(called,1);
 await assert.rejects(inspectOpenPrefixPhase({phase,manifest,expectedLandingSha256:hash('wrong'),transport:async c=>response(c)}));
});
test('guard keeps all historical non-gate checks in explicit new phase; default uses original probe and unexpected access is gate-open',async()=>{
 const old={verdict:'verified',results:[]};let oldCount=0;
 assert.equal(await inspectEntryPhase({phase:'private-beta'},{privateProbe:async()=>{oldCount++;return old;}}),old);assert.equal(oldCount,1);
 const manifest=readOpenManifest(phase,mockFs()),seen=[];
 const nonGateProbe=async c=>{seen.push(c.name);return {name:c.name,status:200,issues:[]}};
 const openProbe=()=>inspectOpenPrefixPhase({phase,manifest,transport:async c=>response(c)});
 const result=await inspectEntryPhase(phase,{openProbe,nonGateProbe});assert.equal(result.verdict,'verified');assert.deepEqual(seen,checks.filter(c=>!c.gate).map(c=>c.name));
 const opened=()=>inspectOpenPrefixPhase({phase,manifest,transport:async c=>c.name==='review-helper-denied'?response(c,{headers:response(c).headers.replace('403','200')}):response(c)});
 assert.equal((await inspectEntryPhase(phase,{openProbe:opened,nonGateProbe})).verdict,'gate-open');
 const wsOpen=()=>inspectOpenPrefixPhase({phase,manifest,transport:async c=>c.method==='WS'?response(c,{headers:'HTTP/1.1 101 Switching Protocols'}):response(c)});
 const wsResult=await inspectEntryPhase(phase,{openProbe:wsOpen,nonGateProbe});assert.equal(wsResult.verdict,'gate-open');assert.equal(wsResult.results.find(r=>r.name==='normal-unauthenticated-ws').status,101);
 const mediaOpen=()=>inspectOpenPrefixPhase({phase,manifest,transport:async c=>c.name==='normal-missing-media'?response(c,{headers:response(c).headers.replace('404','200')}):response(c)});
 assert.equal((await inspectEntryPhase(phase,{openProbe:mediaOpen,nonGateProbe})).verdict,'gate-open');
 const entryOpen=()=>inspectOpenPrefixPhase({phase,manifest,transport:async c=>c.name==='review-entry'?response(c,{headers:response(c).headers.replace('401','200')}):response(c)});
 assert.equal((await inspectEntryPhase(phase,{openProbe:entryOpen,nonGateProbe})).verdict,'gate-open');
 assert.equal((await inspectEntryPhase(phase,{openProbe,nonGateProbe:async c=>({name:c.name,status:500,issues:['unexpected']})})).verdict,'investigate');
 await assert.rejects(inspectEntryPhase({phase:'unknown'},{openProbe,nonGateProbe}));
});
