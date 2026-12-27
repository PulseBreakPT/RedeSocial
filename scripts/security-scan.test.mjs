import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { forbiddenPath, reviewedHistoricalFixture, scan, secretKinds } from './security-scan.mjs';

// Valores inteiramente sintéticos e construídos de forma a não parecerem segredos do projeto no Git.
const fakeToken = ['ghp', '_', 'Q'.repeat(36)].join('');
const fakeConfig = ['LARGO_BACKUP_KEY', '=', 'b'.repeat(64)].join('');
const fakePem = ['-----BEGIN ', 'PRIVATE KEY', '-----'].join('');
const fakeUrl = ['postgresql:', '//testing:', 'longSyntheticPassword@localhost/test'].join('');

test('deteta tokens, chaves e credenciais literais sem devolver valores', () => {
  assert.deepEqual(secretKinds(Buffer.from(fakeToken)), ['GitHub token']);
  assert.deepEqual(secretKinds(Buffer.from(fakePem)), ['chave privada']);
  assert.deepEqual(secretKinds(Buffer.from(fakeConfig)), ['configuração literal sensível']);
  assert.deepEqual(secretKinds(Buffer.from(['LARGO_OTP_KEY', '=', 'c'.repeat(64)].join(''))), ['configuração literal sensível']);
  assert.deepEqual(secretKinds(Buffer.from(['LARGO_TOTP_KEY', '=', 'd'.repeat(64)].join(''))), ['configuração literal sensível']);
  assert.deepEqual(secretKinds(Buffer.from(fakeUrl)), ['credencial em URL']);
  assert.deepEqual(secretKinds(Buffer.from('ANTHROPIC_API_KEY=\nLARGO_BACKUP_KEY=${PLACEHOLDER}')), []);
});
test('as exceções históricas de fixtures não excluem outros blobs, caminhos, sinais ou a árvore atual', () => {
  const fixtures=[['.github/workflows/site.yml','4d29a8aa385be1f9fcd72e533757e14d80f5bd7e'],['server/deliveryAdapter.test.ts','fda391f0e782d82af3ce9a30fa4738a7e4715d71'],['server/deliveryBudget.test.ts','a129d2cd4a553f54f8f00a5a9f1de9a8970d1500']];
  for(const [file,blob] of fixtures){
    assert.equal(reviewedHistoricalFixture(file,blob,'credencial em URL'),true);
    assert.equal(reviewedHistoricalFixture(file,undefined,'credencial em URL'),false);
    assert.equal(reviewedHistoricalFixture(file,'0'.repeat(40),'credencial em URL'),false);
    assert.equal(reviewedHistoricalFixture('server/config.ts',blob,'credencial em URL'),false);
    assert.equal(reviewedHistoricalFixture(file,blob,'GitHub token'),false);
    for(const [other,otherBlob] of fixtures)if(other!==file)assert.equal(reviewedHistoricalFixture(file,otherBlob,'credencial em URL'),false);
  }
  assert.deepEqual(secretKinds(Buffer.from(fakeUrl)),['credencial em URL']);
});
test('bloqueia env e bases/cópias privadas, aceita modelos no Git mas não no artefacto', () => {
  for (const f of ['.env', 'server/.env.local', 'foo.db-wal', 'dados.sqlite', 'a.lgbak', 'a.key']) assert.equal(forbiddenPath(f), true, f);
  assert.equal(forbiddenPath('.env.example'), false);
  assert.equal(forbiddenPath('.env.example', true), true);
  assert.equal(forbiddenPath('assets/index.js.map', true), true);
  assert.equal(forbiddenPath('assets/index.js', true), false);
});
test('verifica versões antigas dos ficheiros incluindo um segredo já eliminado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'largo-secscan-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  try { git('init', '-q'); git('config', 'user.name', 'Synthetic'); git('config', 'user.email', 'synthetic@example.invalid');
    writeFileSync(join(dir, '.env.local'), fakeConfig); writeFileSync(join(dir, 'x.txt'), fakeToken); git('add', '.'); git('commit', '-qm', 'Primeiro teste '+fakeToken);
    git('rm', '.env.local', 'x.txt'); writeFileSync(join(dir, 'safe.txt'), 'sem dados privados'); git('add', '.'); git('commit', '-qm', 'Remoção teste');
    assert.equal(scan(dir).findings.length, 0); const history = scan(dir, { history: true });
    assert.equal(history.commits, 2); assert.ok(history.findings.some(f => f.path === 'x.txt' && f.kind === 'GitHub token')); assert.ok(!JSON.stringify(history).includes(fakeToken));
    assert.ok(history.findings.some(f => f.path === '.env.local'));
    assert.ok(history.findings.some(f => f.path === '[mensagem de commit]' && f.kind === 'GitHub token'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('a publicação falha de forma segura e não regista o segredo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'largo-artifact-'));
  try { mkdirSync(join(dir, 'assets')); writeFileSync(join(dir, 'assets', 'main.js'), `const key=${JSON.stringify(fakeToken)};`); writeFileSync(join(dir, '.env'), 'hello');
    const result = spawnSync(process.execPath, [resolve('scripts/security-scan.mjs'), '--artifact', dir], { encoding: 'utf8' });
    assert.equal(result.status, 1); const log = result.stdout + result.stderr;
    assert.match(log, /GitHub token/); assert.ok(!log.includes(fakeToken));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('o Vite só expõe opções integradas, não VITE_* arbitrárias', async () => {
  const { resolveConfig } = await import('vite');
  const old = process.env.VITE_INTERNAL_AUDIT_CANARY; process.env.VITE_INTERNAL_AUDIT_CANARY = 'synthetic-canary-do-not-bundle';
  try { const config = await resolveConfig({}, 'build', 'production'); assert.deepEqual(config.envPrefix, []); assert.equal(Object.hasOwn(config.env, 'VITE_INTERNAL_AUDIT_CANARY'), false); assert.equal(config.build.sourcemap, false); }
  finally { if (old === undefined) delete process.env.VITE_INTERNAL_AUDIT_CANARY; else process.env.VITE_INTERNAL_AUDIT_CANARY = old; }
});

test('bloqueia configurações de autenticação npm com valores literais, mesmo com chaves curtas', () => {
  const credential = ['base64', 'Synthetic'].join('-');
  assert.deepEqual(secretKinds(Buffer.from('//registry.example.invalid/:_authToken='+credential)), ['autenticação npm literal']);
  assert.deepEqual(secretKinds(Buffer.from('_auth='+credential)), ['autenticação npm literal']);
  assert.deepEqual(secretKinds(Buffer.from('//registry.example.invalid/:_authToken=${NPM_TOKEN}')), []);
  for (const f of ['.netrc', '.pypirc', '.envrc', 'site/.htpasswd', 'data.sqlite-journal']) assert.equal(forbiddenPath(f), true, f);
  assert.equal(forbiddenPath('backups/restore.sql', true), true);
  assert.equal(forbiddenPath('assets/main.js.MAP', true), true);
});
test('recusa source maps inline ou externos sem depender da extensão do ficheiro descritivo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'largo-artifact-maps-'));
  try {
    writeFileSync(join(dir, 'inline.js'), 'const x=1;\n//'+ '# sourceMappingURL=data:application/json;base64,e30=');
    writeFileSync(join(dir, 'style.css'), 'body{}\n/*'+ '# sourceMappingURL=debug.json */');
    writeFileSync(join(dir, 'safe.js'), 'const x=1;');
    const findings = scan(dir, {artifact:true}).findings;
    assert.equal(findings.length, 2);
    assert.ok(findings.every(f => f.kind === 'referência source map publicada'));
  } finally { rmSync(dir, {recursive:true,force:true}); }
});
