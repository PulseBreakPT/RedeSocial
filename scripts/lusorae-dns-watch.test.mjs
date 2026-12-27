import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, chmodSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Cópia isolada com referência temporária e resolvedor sintético; nunca consulta DNS real.
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'lusorae-dns-test-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const base=join(root,'baseline'), script=join(root,'watch.sh'), bin=join(root,'bin');mkdirSync(bin);
  const source=readFileSync(new URL('./lusorae-dns-watch.sh',import.meta.url),'utf8');
  const original='base=/var/lib/lusorae-ops/dns-baseline.sha256';assert.ok(source.includes(original));
  writeFileSync(script,source.replace(original,`base=${base}`),{mode:0o700});
  const mock=join(bin,'curl');writeFileSync(mock,`#!/usr/bin/env node
const args=process.argv.slice(2);
const name=args.find(a=>a.startsWith('name='))?.slice(5), type=args.find(a=>a.startsWith('type='))?.slice(5);
if (!name||!type) process.exit(9);
const mode=process.env.MOCK_DNS||'normal';
if(mode==='offline') process.exit(7);
if(mode==='servfail'){console.log(JSON.stringify({Status:2,AD:false}));process.exit(0);}
let Answer=[];
if(type==='A'&&name==='lusorae.pt') Answer=[{name,type:1,data:mode==='change'?'192.0.2.3':'192.0.2.1',TTL:mode==='ttl-order'?10:300},{name,type:1,data:'192.0.2.2',TTL:80}];
if(mode==='ttl-order') Answer.reverse();
console.log(JSON.stringify({Status:0,AD:false,Answer}));\n`,{mode:0o700});chmodSync(mock,0o700);
  const run=(mode='normal',command='check')=>spawnSync('bash',[script,command],{encoding:'utf8',env:{...process.env,PATH:`${bin}:${process.env.PATH}`,MOCK_DNS:mode}});
  return {base,run};
}

test('regista onze consultas e ignora TTL/ordem; referência nunca se substitui automaticamente',t=>{
  const {base,run}=fixture(t);const init=run('normal','init');assert.equal(init.status,0,init.stderr);assert.equal(statSync(base).mode&0o777,0o600);const original=readFileSync(base,'utf8');assert.equal(original.trim().split('\n').length,11);
  assert.equal(run('ttl-order').status,0);assert.equal(run('change','init').status,2);assert.equal(readFileSync(base,'utf8'),original);
  const changed=run('change');assert.equal(changed.status,1);assert.match(changed.stderr,/DNS_DRIFT_REVIEW_REQUIRED/);assert.match(changed.stderr,/lusorae\.pt A/);assert.equal(readFileSync(base,'utf8'),original);
});
test('falha de DNS e resposta SERVFAIL não são ausência de registo nem provocam atualização',t=>{
  const {base,run}=fixture(t);assert.equal(run('normal','init').status,0);const original=readFileSync(base,'utf8');
  const offline=run('offline');assert.equal(offline.status,2);assert.match(offline.stderr,/DNS_LOOKUP_FAILED/);
  const fail=run('servfail');assert.equal(fail.status,2);assert.match(fail.stderr,/DNS_INVALID_RESPONSE/);assert.equal(readFileSync(base,'utf8'),original);
});
