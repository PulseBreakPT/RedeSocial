import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyReview} from './structural-review.mjs';
const now=1_800_000_000_000, from='a'.repeat(40),to='b'.repeat(40);
const change={from,to,changed:'core/types.ts\ncore/auth.ts\ndocs/conformidade/registo.md'};
const valid={from,to,classification:'optional-json-fields-only',ticket:'PR-112',expiresAt:now+60000};
test('permite apenas o par exato de commits e alteração de tipos documentada',()=>assert.equal(verifyReview(change,valid,now),true));
for(const [i,m] of [undefined,{}, {...valid,to:'c'.repeat(40)},{...valid,from:'d'.repeat(40)},{...valid,classification:'unknown'},{...valid,ticket:''},{...valid,expiresAt:now},{...valid,expiresAt:now+7200001}].entries())test('bloqueia revisão ausente, errada ou expirada '+i,()=>assert.equal(verifyReview(change,m,now),false));
for(const path of ['core/store.ts','core/schema.ts','server/storage.ts','db/migrations/001.sql','schema/a.sql'])test('não permite avançar alterações de dados ou migrações: '+path,()=>assert.equal(verifyReview({...change,changed:change.changed+'\n'+path},valid,now),false));
test('não permite usar a revisão em outro conjunto estrutural',()=>assert.equal(verifyReview({...change,changed:'core/store.ts'},valid,now),false));

const boundary={from,to,changed:'server/storageSecurity.ts\nserver/storageSecurity.test.ts\ndocs/conformidade/registo.md'};
const boundaryApproval={...valid,classification:'storage-boundary-validation-only',ticket:'PR-120'};
test('revisão da fronteira exige os dois caminhos exatos, classificação própria e par certo',()=>{
 assert.equal(verifyReview(boundary,boundaryApproval,now),true);
 assert.equal(verifyReview(boundary,valid,now),false);
 assert.equal(verifyReview(boundary,{...boundaryApproval,to:'c'.repeat(40)},now),false);
 assert.equal(verifyReview(change,boundaryApproval,now),false);
 for(const changed of ['server/storageSecurity.ts','server/storageSecurity.test.ts','server/storageSecurity.ts\nserver/storageSecurity.ts',boundary.changed+'\ncore/types.ts',boundary.changed+'\nserver/storage.ts',boundary.changed+'\nserver/storageOther.ts',boundary.changed+'\ndb/migrations/a.sql'])assert.equal(verifyReview({...boundary,changed},boundaryApproval,now),false);
});
test('revisão de fronteira ausente ou fora da validade continua bloqueada',()=>{
 for(const r of [undefined, {...boundaryApproval,expiresAt:now}, {...boundaryApproval,expiresAt:now+7200001},{...boundaryApproval,ticket:''}])assert.equal(verifyReview(boundary,r,now),false);
});

const brandingFrom='8121e6dde68f1548a2cae80d8ebc3fa8f504fc6c';
const branding={from:brandingFrom,to,changed:'core/types.ts\ncore/covers.ts\ncore/stories.ts\nscripts/branding-rollback.test.mjs'};
const brandingApproval={from:brandingFrom,to,classification:'append-only-branding-values-v1',rollback:'legacy-json-preserved-with-visual-fallback',ticket:'PR-283',expiresAt:now+60000};
test('ampliação de valores da marca exige revisão específica, origem fixada, prova de rollback e teste versionado',()=>{
 assert.equal(verifyReview(branding,brandingApproval,now),true);
 for(const r of [{...brandingApproval,to:'c'.repeat(40)},{...brandingApproval,rollback:undefined},{...brandingApproval,rollback:'destructive'},{...brandingApproval,expiresAt:now},{...brandingApproval,expiresAt:now+7200001},{...brandingApproval,ticket:''}])assert.equal(verifyReview(branding,r,now),false);
 assert.equal(verifyReview({...branding,from},{...brandingApproval,from},now),false);
 assert.equal(verifyReview({...branding,changed:'core/types.ts'},brandingApproval,now),false);
 for(const path of ['core/store.ts','core/schema.ts','server/storage.ts','server/storageSecurity.ts','db/migrations/001.sql','schema/a.sql'])assert.equal(verifyReview({...branding,changed:branding.changed+'\n'+path},brandingApproval,now),false);
});

const stageFrom='9f22da82f7b7ad2298e04084d19c2c9f7288e284';
const stageChange={from:stageFrom,to,changed:['core/store.ts','core/types.ts','server/releaseActivation.ts','server/releaseActivation.test.ts','scripts/staged-release-ops.sh'].join('\n')};
const stageApproval={...valid,from:stageFrom,classification:'logical-row-extension-staged-v1',rollback:'staged-before-write-forward-only-after',ticket:'PR-519'};
test('transição lógica faseada só é permitida a partir da versão legada exata',()=>{
 assert.equal(verifyReview(stageChange,stageApproval,now),true);
 assert.equal(verifyReview({...stageChange,from},{...stageApproval,from},now),false);
 for(const p of ['server/storage.ts','core/schema.ts','db/migrations/change.sql','core/store.ts']){
   assert.equal(verifyReview({...stageChange,changed:stageChange.changed+'\n'+p},stageApproval,now),false);
 }
 for(const p of ['core/store.ts','core/types.ts','server/releaseActivation.ts','server/releaseActivation.test.ts','scripts/staged-release-ops.sh']){
   assert.equal(verifyReview({...stageChange,changed:stageChange.changed.split('\n').filter(x=>x!==p).join('\n')},stageApproval,now),false);
 }
 assert.equal(verifyReview(stageChange,{...stageApproval,rollback:undefined},now),false);
 assert.equal(verifyReview(stageChange,{...stageApproval,to:'c'.repeat(40)},now),false);
 assert.equal(verifyReview(stageChange,{...stageApproval,expiresAt:now},now),false);
});

test('segunda transição exige origem real, par exato, prova versionada e nenhuma migração física',()=>{
 const f='f3f37b4d72bd9a1f45424f98fe314464c58ecd05';
 const c={from:f,to,changed:'core/store.ts\ncore/types.ts\ncore/schema.ts\nscripts/staged-release-ops.sh\nscripts/release-floor.sh\nscripts/staged-release-550-compat.test.mjs'};
 const r={...stageApproval,from:f,ticket:'PR-551'};
 assert.equal(verifyReview(c,r,now),true);
 assert.equal(verifyReview({...c,from},{...r,from},now),false);
 assert.equal(verifyReview(c,{...r,to:'c'.repeat(40)},now),false);
 assert.equal(verifyReview(c,{...r,rollback:'legacy'},now),false);
 assert.equal(verifyReview({...c,changed:c.changed+'\nserver/storage.ts'},r,now),false);
 assert.equal(verifyReview({...c,changed:c.changed.replace('scripts/staged-release-550-compat.test.mjs','docs/x')},r,now),false);
});
