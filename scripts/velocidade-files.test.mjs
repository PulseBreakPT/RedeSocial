import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FIXTURE_HOST, fixtureFiles } from './velocidade-files.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'speed-fixture-path-')), dist = join(root, 'dist'), sibling = join(root, 'dist-neighbor');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(dist); mkdirSync(sibling); mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), 'synthetic index');
  writeFileSync(join(dist, 'assets', 'sample.js'), 'synthetic asset');
  writeFileSync(join(dist, 'assets', 'ficheiro de teste.js'), 'synthetic encoded');
  writeFileSync(join(sibling, 'sample.txt'), 'synthetic outside');
  return { dist, sibling };
}
test('measurement fixture binds only IPv4 loopback', () => assert.equal(FIXTURE_HOST, '127.0.0.1'));
test('known assets, encoded names, queries and SPA fallback retain existing semantics', t => {
  const { dist } = fixture(t), select = fixtureFiles(dist, '/RedeSocial/');
  for (const [url, expected] of [['/RedeSocial/assets/sample.js?v=1', 'synthetic asset'], ['/RedeSocial/assets/ficheiro%20de%20teste.js', 'synthetic encoded'], ['/RedeSocial/', 'synthetic index'], ['/RedeSocial/entrar', 'synthetic index'], ['/RedeSocial/assets/', 'synthetic index'], ['/assets/sample.js', 'synthetic asset']]) {
    const result = select(url); assert.equal(result.status, 200); assert.equal(result.file.read().toString(), expected);
  }
  assert.equal(fixtureFiles(dist, '/')('/assets/sample.js').file.read().toString(),'synthetic asset');
});
test('malformed targets and non-contained path components never select a disk read', t => {
  const { dist } = fixture(t), select = fixtureFiles(dist, '/RedeSocial/');
  for (const target of [undefined, '/invalid%', 'relative', '//invalid', '/path%00', '/path%5cname', '/RedeSocial/../dist-neighbor/sample.txt', '/RedeSocial/%2e%2e/dist-neighbor/sample.txt', '/./index.html']) {
    assert.deepEqual(select(target), { status: 400 });
  }
});
test('symbolic links and linked directories are not in the file inventory', t => {
  const { dist, sibling } = fixture(t);
  symlinkSync(join(sibling, 'sample.txt'), join(dist, 'link.txt'));
  symlinkSync(sibling, join(dist, 'linked-dir'));
  const select = fixtureFiles(dist, '/');
  for (const path of ['/link.txt', '/linked-dir/sample.txt']) assert.equal(select(path).file.read().toString(), 'synthetic index');
});
test('a file replaced by a link after inventory fails instead of reading its target', t => {
  const { dist, sibling } = fixture(t), select = fixtureFiles(dist, '/');
  const file = join(dist, 'assets', 'sample.js'); unlinkSync(file); symlinkSync(join(sibling, 'sample.txt'), file);
  assert.throws(() => select('/assets/sample.js').file.read(), /fixture file changed/);
});
test('service worker remains disabled and missing index is rejected', t => {
  const { dist } = fixture(t), select = fixtureFiles(dist, '/RedeSocial/');
  assert.deepEqual(select('/RedeSocial/sw.js?fixture=1'), { status: 404 });
  unlinkSync(join(dist, 'index.html')); assert.throws(() => fixtureFiles(dist, '/'), /Missing speed fixture index/);
});
