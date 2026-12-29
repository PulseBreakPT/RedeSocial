import {test} from 'node:test';
import assert from 'node:assert/strict';
import {legacyEntryCheck} from './legacy-entry-check.mjs';
const privatePhase={phase:'private-beta'},openPhase={phase:'open-review-prefix'};
const never=()=>{throw Error('unexpected network or probe');};
test('phase mode never contacts network and defaults to verified private marker result',async()=>{
 for(const phase of [privatePhase,openPhase])assert.deepEqual(await legacyEntryCheck(['--phase'],{read:()=>phase,inspect:never}),{code:0,output:phase.phase});
});
test('open-only guard refuses historical or invalid marker, even when requested',async()=>{
 await assert.rejects(legacyEntryCheck(['--check-open'],{read:()=>privatePhase,inspect:never}));
 await assert.rejects(legacyEntryCheck(['--phase'],{read:()=>({phase:'invalid'}),inspect:never}));
 await assert.rejects(legacyEntryCheck(['--phase'],{read:()=>{throw Error('marker unavailable');},inspect:never}));
 await assert.rejects(legacyEntryCheck(['--unknown'],{read:never,inspect:never}));
});
test('open-only gate requires complete consistent observations, not merely a successful HTTP status',async()=>{
 for(const verdict of ['anonymous-observations-consistent','investigate','gate-open']){
  const r=await legacyEntryCheck(['--check-open'],{read:()=>openPhase,inspect:async({phase})=>{assert.equal(phase,openPhase);return {verdict,results:[]};}});
  assert.equal(r.code,verdict==='anonymous-observations-consistent'?0:1);
 }
 await assert.rejects(legacyEntryCheck(['--check-open'],{read:()=>openPhase,inspect:never}));
});
