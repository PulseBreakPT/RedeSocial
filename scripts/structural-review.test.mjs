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
