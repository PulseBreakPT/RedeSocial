import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonicalKey, readCatalog, summarize, validateCatalog } from './source-catalog.mjs';

const catalog=readCatalog();
test('actual evidence catalog is valid and reports honest totals', () => {
  assert.deepEqual(validateCatalog(catalog), []);
  const s=summarize(catalog);
  assert.equal(s.documentos,catalog.entries.length);
  assert.equal(s.consultados,catalog.entries.filter(e=>['consultada_parcialmente','consultada_integralmente'].includes(e.status)).length);
  assert.ok(s.integrais<=s.consultados && s.autoridades<=s.consultados);
});
test('tracking and fragment variants do not increase the count', () => {
  assert.equal(canonicalKey('https://example.org/a/?utm_source=test#2'),canonicalKey('https://example.org/a'));
  const copy=structuredClone(catalog); const item=copy.entries[0]; copy.entries.push({...item,id:'duplicate-tracking',url:item.url+'?utm_source=again'});
  assert.ok(validateCatalog(copy).some(e=>e.includes('duplicate canonical URL')));
});
test('does not count blocked or discovery-only references as read', () => {
  const copy={schemaVersion:1,entries:[{...catalog.entries[0],status:'bloqueada'}, {...catalog.entries[1],status:'localizada'}]};
  const s=summarize(copy);assert.equal(s.consultados,0);assert.equal(s.bloqueados,1);
});
test('rejects credentials in URLs and invalid dates', () => {
  const copy=structuredClone(catalog);copy.entries[0].url='https://user:pass@example.org/';copy.entries[0].reviewedAt='2026-02-31';
  const errors=validateCatalog(copy);assert.ok(errors.some(e=>e.includes('invalid URL')));assert.ok(errors.some(e=>e.includes('invalid date')));
});
test('meaningful query parameters are preserved for different resources', () => assert.notEqual(canonicalKey('https://example.org/?id=1'),canonicalKey('https://example.org/?id=2')));

test('propostas legislativas são categoria própria, não legislação em vigor', () => {
 const proposal=catalog.entries.find(e=>e.id==='eu-kids-act-com-2026-681');
 assert.equal(proposal.kind,'proposta_legislativa');
 assert.equal(summarize(catalog).propostas,catalog.entries.filter(e=>e.kind==='proposta_legislativa').length);
 assert.ok(proposal.finding.includes('não adotado'));
});
