import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {consistentRelease,validateLanding,syncLanding,phaseVerifier,recoverLandingJournal,assertLandingTarget,recoverProtectedLanding,invokeProtectedOpenChecker} from './public-landing-sync.mjs';
const html=readFileSync(new URL('../docs/seguranca/assets/lusorae-public-landing.html',import.meta.url));
const sha='a'.repeat(40),state={privateRelease:'/opt/lusorae/releases/'+sha,demoRelease:'/var/www/lusorae-demo-releases/'+sha,privateMarker:'2026-12-28T00:00:00Z '+sha,demoMarker:'2026-12-28T00:00:00Z '+sha};
const digest=b=>createHash('sha256').update(b).digest('hex');
test('aceita só a página canónica e a mesma release validada nos dois lados',()=>{
 assert.equal(consistentRelease(state),sha); assert.equal(validateLanding(html),digest(html));
 for(const st of [{...state,demoMarker:'x '+ 'b'.repeat(40)},{...state,demoRelease:'/x/'+'b'.repeat(40)},{...state,privateMarker:''}])assert.equal(consistentRelease(st),undefined);
 for(const candidate of [html.toString().replace('/entrar','https://example.test/'), html.toString().replace('</body>','<script>alert(1)</script></body>'),html.toString().replace('</body>','<img src="/x"></body>'),html.toString().replace('</body>','<a href=https://example.test/>extra</a></body>'),html.toString().replace('</body>','<svg><use href=https://example.test/a.svg#x /></svg></body>'),html.toString().replace('noindex,nofollow','index,follow'),html.toString().replace('reservado a pessoas autorizadas','livre'),html.toString().replace('<main>','<main onclick="x()">')])assert.throws(()=>validateLanding(Buffer.from(candidate)));
});
test('sem promoção parcial, e rollback atómico se HTTP ou barreira falhar',()=>{
 const dir=mkdtempSync(join(tmpdir(),'landing-test-')),source=join(dir,'new.html'),target=join(dir,'index.html'),old=Buffer.from('página anterior');
 try{writeFileSync(source,html);writeFileSync(target,old);
 assert.throws(()=>syncLanding({source,target,state:{...state,demoMarker:'outro'},verify:()=>true}));assert.deepEqual(readFileSync(target),old);
 assert.throws(()=>syncLanding({source,target,state,verify:()=>false}));assert.deepEqual(readFileSync(target),old);
 assert.throws(()=>syncLanding({source,target,state,verify:()=>{throw Error('offline');}}));assert.deepEqual(readFileSync(target),old);
 const res=syncLanding({source,target,state,verify:h=>digest(readFileSync(target))===h});assert.equal(res.changed,true);assert.deepEqual(readFileSync(target),html);
 assert.equal(syncLanding({source,target,state,verify:()=>true}).changed,false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('phase explicit chooses only the intended verifier and open mismatch preserves the previous bytes',()=>{
 const dir=mkdtempSync(join(tmpdir(),'landing-phase-test-')),source=join(dir,'new.html'),target=join(dir,'index.html'),old=Buffer.from('anterior');
 let closedCalls=0,openCalls=0;const closed=()=>{closedCalls++;return true},open=expected=>{openCalls++;assert.equal(expected,digest(html));return false};
 try{
  writeFileSync(source,html);writeFileSync(target,old);
  assert.throws(()=>syncLanding({source,target,state,verify:phaseVerifier({phase:'open-review-prefix'},closed,open)}));assert.deepEqual(readFileSync(target),old);assert.equal(openCalls,1);assert.equal(closedCalls,0);
  assert.equal(syncLanding({source,target,state,verify:phaseVerifier({phase:'private-beta'},closed,open)}).changed,true);assert.equal(closedCalls,1);assert.equal(openCalls,1);
  assert.throws(()=>phaseVerifier({phase:'unknown'},closed,open));
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('journal removes itself after success and verified rollback; refuses concurrent unknown bytes',()=>{
 const dir=mkdtempSync(join(tmpdir(),'landing-journal-test-')),source=join(dir,'new.html'),target=join(dir,'index.html'),journal=join(dir,'transaction.json'),old=Buffer.from('anterior');
 try{
  writeFileSync(source,html);writeFileSync(target,old);
  assert.throws(()=>syncLanding({source,target,state,journal,verify:()=>false}));assert.deepEqual(readFileSync(target),old);assert.equal(existsSync(journal),false);
  assert.equal(syncLanding({source,target,state,journal,verify:()=>true}).changed,true);assert.equal(existsSync(journal),false);
  writeFileSync(target,old);const independent=Buffer.from('alteração concorrente');
  assert.throws(()=>syncLanding({source,target,state,journal,verify:()=>{writeFileSync(target,independent);return false;}}),/fora da transação/);
  assert.deepEqual(readFileSync(target),independent);assert(existsSync(journal));
  writeFileSync(target,html);assert.equal(recoverLandingJournal({target,journal}),true);assert.deepEqual(readFileSync(target),old);assert.equal(recoverLandingJournal({target,journal}),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('SIGKILL fixture under exclusive flock leaves durable rollback; next locked recovery restores exact bytes',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'landing-kill-test-')),source=join(dir,'new.html'),target=join(dir,'index.html'),journal=join(dir,'transaction.json'),lock=join(dir,'lock'),old=Buffer.from('anterior');
 let child;
 try{
  writeFileSync(source,html);writeFileSync(target,old);
  const moduleUrl=new URL('./public-landing-sync.mjs',import.meta.url).href;
  const setup='import{syncLanding}from'+JSON.stringify(moduleUrl)+';const cfg=JSON.parse(process.argv[1]);syncLanding({...cfg,verify:()=>{process.stdout.write("armed");Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0);return true;}});';
  child=spawn('flock',['-n','-F',lock,process.execPath,'--input-type=module','-e',setup,JSON.stringify({source,target,state,journal})],{stdio:['ignore','pipe','pipe']});
  const ended=once(child,'exit');await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('Child fixture did not arm')),5000);child.stdout.once('data',()=>{clearTimeout(timer);ok();});child.once('exit',()=>{clearTimeout(timer);no(Error('Child fixture ended early'));});child.once('error',no);});
  assert.deepEqual(readFileSync(target),html);assert.equal(lstatSync(journal).mode&0o777,0o600);assert.equal(spawnSync('flock',['-n',lock,'true']).status,1);
  child.kill('SIGKILL');const [,signal]=await ended;assert.equal(signal,'SIGKILL');child=undefined;
  const recover='import{recoverLandingJournal}from'+JSON.stringify(moduleUrl)+';console.log(recoverLandingJournal(JSON.parse(process.argv[1])));';
  const run=()=>spawnSync('flock',['-n','-F',lock,process.execPath,'--input-type=module','-e',recover,JSON.stringify({target,journal})],{encoding:'utf8'});
  const first=run();assert.equal(first.status,0,first.stderr);assert.equal(first.stdout.trim(),'true');assert.deepEqual(readFileSync(target),old);assert.equal(existsSync(journal),false);
  const second=run();assert.equal(second.status,0,second.stderr);assert.equal(second.stdout.trim(),'false');
 }finally{if(child&&child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await once(child,'exit');}rmSync(dir,{recursive:true,force:true});}
});

test('installed recovery validates both public target and directory before touching pending journal',()=>{
 const target='/synthetic/public/index.html',journal='/synthetic/private/rollback.json';let called=0;
 const fs=({badOwner=false,badMode=false,symlinkDir=false}={})=>({lstatSync:path=>path===dirname(target)?{isDirectory:()=>true,uid:badOwner?1000:0,mode:badMode?0o777:0o755}:{isFile:()=>true,uid:0,nlink:1,mode:0o644},realpathSync:path=>symlinkDir&&path===dirname(target)?'/other':path});
 const recover=()=>{called++;return true;};
 for(const options of [{badOwner:true},{badMode:true},{symlinkDir:true}]){
  assert.throws(()=>recoverProtectedLanding({target,journal},{validate:p=>assertLandingTarget(p,fs(options)),recover}));
 }
 assert.equal(called,0);
 assert.equal(recoverProtectedLanding({target,journal},{validate:p=>assertLandingTarget(p,fs()),recover}),true);assert.equal(called,1);
});

test('installed open checker cannot execute from an unprotected parent directory',()=>{
 const checker='/synthetic/helpers/open-prefix-check.mjs',expected=digest(html);let called=0;
 const fs=mode=>({lstatSync:path=>path===dirname(checker)?{isDirectory:()=>true,uid:0,mode}:{isFile:()=>true,uid:0,nlink:1,mode:0o644},realpathSync:path=>path});
 const execute=()=>{called++;return {phase:'open-review-prefix',verdict:'anonymous-observations-consistent'};};
 assert.throws(()=>invokeProtectedOpenChecker(checker,expected,{validate:p=>assertLandingTarget(p,fs(0o777)),execute}));assert.equal(called,0);
 assert.equal(invokeProtectedOpenChecker(checker,expected,{validate:p=>assertLandingTarget(p,fs(0o755)),execute}),true);assert.equal(called,1);
});
