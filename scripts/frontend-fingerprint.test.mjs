import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fingerprintFrontend } from './frontend-fingerprint.mjs';
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'frontend-fingerprint-')); t.after(() => rmSync(dir, {recursive:true,force:true}));
  mkdirSync(join(dir,'assets')); writeFileSync(join(dir,'index.html'), '<script src="/arranque.js"></script>');
  for (const n of ['b-B.js','a-A.css','2026-12-27.1234567890abcdef-H.js']) writeFileSync(join(dir,'assets',n),'fixture');
  const list = names => writeFileSync(join(dir,'ficheiros.json'), JSON.stringify(names));
  list(['assets/b-B.js','assets/a-A.css','favicon.svg']); return {dir,list};
}
test('matches sorted public set and excludes legal version assets', t => { const {dir,list}=fixture(t);const f=fingerprintFrontend(dir);assert.deepEqual(f,{schema:1,scope:'normal-browser-asset-filenames',count:2,sha256:createHash('sha256').update('assets/a-A.css\nassets/b-B.js\n').digest('hex')});list(['favicon.svg','assets/a-A.css','assets/b-B.js']);assert.deepEqual(fingerprintFrontend(dir),f); });
test('refuses missing, extra, duplicate or unsafe listed assets', t=>{const {dir,list}=fixture(t);for(const names of [['assets/a-A.css'],['assets/a-A.css','assets/b-B.js','assets/c-C.js'],['assets/a-A.css','assets/a-A.css'],['assets/../b-B.js']]){list(names);assert.throws(()=>fingerprintFrontend(dir));}});
test('refuses review/demo builds and unexpected filesystem shapes', t=>{const {dir}=fixture(t);writeFileSync(join(dir,'index.html'),'<script src="/__lusorae_review/app/arranque.js"></script>');assert.throws(()=>fingerprintFrontend(dir));writeFileSync(join(dir,'index.html'),'<script src="/arranque.js"></script>');mkdirSync(join(dir,'informacao-publica'));assert.throws(()=>fingerprintFrontend(dir));rmSync(join(dir,'informacao-publica'),{recursive:true});symlinkSync('a-A.css',join(dir,'assets','other.js'));assert.throws(()=>fingerprintFrontend(dir));});
