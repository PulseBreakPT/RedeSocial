import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
const workflow=readFileSync(new URL('../.github/workflows/site.yml',import.meta.url),'utf8');
const nameCommand=workflow.match(/id: pages_artifact\n        run: (.+)/)?.[1];
const checkCommand=workflow.match(/PAGES_ARTIFACT: \$\{\{ needs\.verificar\.outputs\.pages_artifact_name \}\}\n        run: \|\n          (.+)/)?.[1];
function execute(command,env){assert.ok(command);return spawnSync('bash',['-euc',command],{env:{...process.env,...env},encoding:'utf8'});}
test('upload is tied to verifier output and deploy uses preserved dependency output',()=>{
 assert.match(workflow,/outputs:\n      pages_artifact_name: \$\{\{ steps\.pages_artifact\.outputs\.name \}\}/);
 assert.match(workflow,/uses: actions\/upload-pages-artifact@[^\n]+\n        with:\n          name: \$\{\{ steps\.pages_artifact\.outputs\.name \}\}/);
 assert.match(workflow,/uses: actions\/deploy-pages@[^\n]+\n        with:\n          artifact_name: \$\{\{ needs\.verificar\.outputs\.pages_artifact_name \}\}/);
});
test('full rerun generates unique names, publish-only rerun accepts the prior successful verifier name',t=>{
 const dir=mkdtempSync(join(tmpdir(),'pages-artifact-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const emit=attempt=>{const output=join(dir,attempt);assert.equal(execute(nameCommand,{GITHUB_RUN_ID:'123456',GITHUB_RUN_ATTEMPT:attempt,GITHUB_OUTPUT:output}).status,0);return readFileSync(output,'utf8').trim().split('=')[1];};
 const first=emit('1'),second=emit('2');assert.equal(first,'github-pages-123456-1');assert.equal(second,'github-pages-123456-2');assert.notEqual(first,second);
 assert.equal(execute(checkCommand,{GITHUB_RUN_ID:'123456',GITHUB_RUN_ATTEMPT:'2',PAGES_ARTIFACT:first}).status,0);
 assert.equal(execute(checkCommand,{GITHUB_RUN_ID:'123456',GITHUB_RUN_ATTEMPT:'2',PAGES_ARTIFACT:second}).status,0);
});
test('publish refuses empty, default, unknown-run or malformed artifact names',()=>{
 for(const name of ['','github-pages','github-pages-999999-1','github-pages-123456-0','github-pages-123456-1 extra'])assert.notEqual(execute(checkCommand,{GITHUB_RUN_ID:'123456',PAGES_ARTIFACT:name}).status,0);
});
