import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const files = ['01-seguranca','02-autenticacao','03-protecao-dados','04-mapa-ameacas','05-checklist-lancamento'];
test('os cinco documentos de segurança continuam presentes e ligados no README', () => {
  const readme = readFileSync('README.md', 'utf8');
  for(const name of files){
    const path = 'docs/seguranca/'+name+'.md';
    assert.ok(readme.includes(path), path+' não está ligado no README');
    const doc = readFileSync(path,'utf8');
    assert.match(doc,/^# /);
    assert.ok(doc.length > 500, path+' está incompleto');
  }
});
test('o processo de PR inclui revisão de acesso, privacidade e lançamento', () => {
  const template = readFileSync('.github/pull_request_template.md','utf8');
  assert.match(template,/Segurança e privacidade/);
  assert.match(template,/isolamento/);
  assert.match(template,/retenção/);
  assert.match(template,/05-checklist-lancamento\.md/);
  const gate = readFileSync('docs/seguranca/05-checklist-lancamento.md','utf8');
  assert.match(gate,/NO-GO|GO.*evidência/i);
  assert.match(gate,/GitHub Pages/);
});
