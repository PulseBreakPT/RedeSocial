import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { DISCLOSURE_FILE, validateSecurityDisclosure } from './security-disclosure.mjs';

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

// As ações externas são dependências executáveis. Uma tag ou ramo mutável
// não pode alterar a implementação efetivamente revista sem uma nova revisão.
test('cada referência externa de ação CI usa um commit Git completo', () => {
  const dir = '.github/workflows';
  const workflows = readdirSync(dir).filter(name => /\.ya?ml$/i.test(name));
  assert.ok(workflows.length > 0);
  let external = 0;
  for (const name of workflows) {
    const content = readFileSync(dir+'/'+name, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      // Convenção dos workflows deste repositório: chaves uses em linha própria.
      const match = line.match(/^\s*(?:-\s*)?uses:\s*([^#]+?)(?:\s+#.*)?$/);
      if (!match) continue;
      const reference = match[1].trim().replace(/^(['"])(.*?)\1$/, '$2');
      if (reference.startsWith('./')) continue;
      if (reference.startsWith('docker://')) {
        assert.match(reference, /@sha256:[a-f0-9]{64}$/, name+' usa uma imagem de ação mutável');
      } else {
        assert.match(reference, /^[^\s/@]+\/[^\s@]+@[a-f0-9]{40}$/, name+' usa uma referência de ação externa mutável');
      }
      external++;
    }
  }
  assert.ok(external > 0, 'nenhuma ação externa inspecionada');
});

test('candidato security.txt RFC 9116 válido, independente dos artefactos web',()=>{
  const candidate=readFileSync(DISCLOSURE_FILE);
  const proof=validateSecurityDisclosure(candidate);
  assert.match(proof.sha256,/^[a-f0-9]{64}$/);
  assert.equal(existsSync('public/security.txt'),false);
  assert.equal(existsSync('public/.well-known/security.txt'),false);
});
test('recusa contactos adulterados, canonical errado, campos duplicados ou não aprovados, texto inválido e validade expirada',()=>{
  const original=readFileSync(DISCLOSURE_FILE,'utf8').replace(/^Expires: .*$/m,'Expires: 2027-06-28T00:00:00Z');
  const now=Date.UTC(2026,11,28),check=s=>validateSecurityDisclosure(Buffer.from(s),now);
  assert.doesNotThrow(()=>check(original));
  for(const tampered of [
    original.replace('mailto:geral@lusorae.pt','mailto:externo@example.invalid'),
    original.replace('https://lusorae.pt/.well-known/security.txt','https://example.invalid/security.txt'),
    original+'Expires: 2027-06-28T00:00:00Z\n',
    original+'Policy: https://example.invalid/policy\n',
    original.replace(/^Contact: .*\n/m,''),
    original.replace(/^Expires: .*$/m,'Expires: 2026-12-28T00:00:00Z'),
    original.replace(/^Expires: .*$/m,'Expires: 2028-01-01T00:00:00Z'),
    original.replace(/^Expires: .*$/m,'Expires: 2027-02-30T00:00:00Z'),
    '\ufeff'+original,original+'\u0000',original.slice(0,-1),
  ])assert.throws(()=>check(tampered),/inválido ou desatualizado/);
  assert.throws(()=>validateSecurityDisclosure(Buffer.concat([Buffer.from(original),Buffer.from([0xff])]),now),/inválido ou desatualizado/);
});
