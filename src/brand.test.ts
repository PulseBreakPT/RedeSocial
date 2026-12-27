import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {BRAND} from './brand';
import {DOCS} from './legal/textos';
const read=(p:string)=>readFileSync(p,'utf8');

describe('identidade pública Lusorae',()=>{
 it('alinha marca, arranque HTML, PWA, Android e documentos legais atuais',()=>{
  expect(BRAND).toBe('Lusorae');
  const html=read('index.html');
  expect(html).toContain('<title>Lusorae</title>');
  expect(html).toContain('aria-label="A abrir o Lusorae"');
  expect(html).not.toContain('Largo');
  const manifest=JSON.parse(read('public/manifest.webmanifest'));
  expect(manifest.name).toBe(BRAND);expect(manifest.short_name).toBe(BRAND);
  expect(read('android/app/src/main/res/values/strings.xml')).toContain('>Lusorae</string>');
  expect(JSON.stringify(DOCS)).not.toMatch(/\bLargo\b/);
  expect(read('scripts/public-legal.mjs')).not.toContain('Lusorae (Largo)');
 });
 it('não muda a API, identidade PWA nem os identificadores persistentes',()=>{
  const manifest=JSON.parse(read('public/manifest.webmanifest'));
  expect(manifest.id).toBe('.');expect(manifest.start_url).toBe('.');expect(manifest.scope).toBe('.');
  expect(read('server/app.ts')).toContain('X-Largo-Account');
  expect(read('src/lib/ics.ts')).toContain('UID:${e.id}@largo');
 });
});
