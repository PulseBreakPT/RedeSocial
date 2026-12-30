import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {trackBrowserClose,removeBrowserFixture,finishReviewFixture} from './browser-fixture-cleanup.mjs';
class Child extends EventEmitter{
 exitCode=null;signalCode=null;signals=[];
 kill(signal){this.signals.push(signal);return true;}
 finish(){this.exitCode=0;this.emit('close',0,null);}
}
const failure=code=>Object.assign(new Error('synthetic '+code),{code});
test('waits for close (not exit) and does not kill a completed process',async()=>{
 const child=new Child(),stop=trackBrowserClose(child,{termMs:1000,killMs:1000});let ended=false;
 const work=stop().then(()=>{ended=true;});assert.deepEqual(child.signals,['SIGTERM']);child.exitCode=0;child.emit('exit',0,null);await Promise.resolve();assert.equal(ended,false);
 child.finish();await work;assert.equal(ended,true);await stop();assert.deepEqual(child.signals,['SIGTERM']);
});
test('recognizes close before cleanup without signaling',async()=>{const child=new Child(),stop=trackBrowserClose(child);child.finish();await stop();assert.deepEqual(child.signals,[]);});
test('escalates once and fails explicitly if the process never closes',async()=>{const child=new Child(),stop=trackBrowserClose(child,{termMs:1,killMs:1});await assert.rejects(stop(),/profile retained/);assert.deepEqual(child.signals,['SIGTERM','SIGKILL']);});
test('bounded cleanup retries only ENOTEMPTY/EBUSY and succeeds after recovery',async()=>{const calls=[],waits=[];await removeBrowserFixture('synthetic',{remove:async(path,opts)=>{calls.push([path,opts]);if(calls.length===1)throw failure('ENOTEMPTY');if(calls.length===2)throw failure('EBUSY');},wait:async ms=>waits.push(ms)});assert.equal(calls.length,3);assert.deepEqual(waits,[100,200]);assert(calls.every(([,opts])=>opts.maxRetries===0));});
test('persistent transient error fails after six attempts; unrelated errors fail immediately',async()=>{for(const code of ['ENOTEMPTY','EACCES']){let attempts=0;const waits=[];await assert.rejects(removeBrowserFixture('synthetic',{remove:async()=>{attempts++;throw failure(code);},wait:async ms=>waits.push(ms)}),{code});assert.equal(attempts,code==='ENOTEMPTY'?6:1);assert.deepEqual(waits,code==='ENOTEMPTY'?[100,200,400,800,1200]:[]);}});

test('review cleanup removes fixture only after every close in order',async()=>{
 const calls=[];await finishReviewFixture([async()=>{calls.push('browser');await Promise.resolve();calls.push('closed');},()=>calls.push('proxy'),()=>calls.push('app')],()=>calls.push('remove'));
 assert.deepEqual(calls,['browser','closed','proxy','app','remove']);
});
test('review cleanup retains profile on browser failure but still closes independent resources',async()=>{
 const calls=[],error=new Error('synthetic close failure');
 await assert.rejects(finishReviewFixture([()=>{calls.push('browser');throw error;},()=>calls.push('proxy'),()=>calls.push('app')],()=>calls.push('remove')),e=>e===error);
 assert.deepEqual(calls,['browser','proxy','app']);
});
test('review cleanup preserves original assertion plus every independently failing close',async()=>{
 const original=new Error('synthetic assertion'),browser=new Error('synthetic browser'),proxy=new Error('synthetic proxy');let removed=false;
 await assert.rejects(finishReviewFixture([async()=>{throw browser;},()=>{throw proxy;}],()=>{removed=true;},original),e=>e instanceof AggregateError&&e.errors.length===3&&e.errors[0]===original&&e.errors[1]===browser&&e.errors[2]===proxy);
 assert.equal(removed,false);
});
test('review cleanup also preserves original assertion if directory removal fails after closes',async()=>{
 const original=new Error('synthetic assertion'),removeError=failure('EACCES');let closed=false;
 await assert.rejects(finishReviewFixture([()=>{closed=true;}],()=>{assert.equal(closed,true);throw removeError;},original),e=>e instanceof AggregateError&&e.errors.length===2&&e.errors[0]===original&&e.errors[1]===removeError);
});
