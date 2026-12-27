import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess, checks, parseOriginHeaders } from './private-beta-check.mjs';
const gate = checks[0], www = checks[1], http = checks[2];
const auth = 'WWW-Authenticate: Basic realm="Lusorae - Beta privada"\r\nCache-Control: no-store\r\nStrict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex, nofollow\r\n';
const response = (status, headers) => parseOriginHeaders(`HTTP/2 ${status}\r\n${headers}\r\n`);
test('valid private beta, proxy CONNECT ignored', () => {
  const actual = parseOriginHeaders(`HTTP/1.1 200 Connection established\r\n\r\nHTTP/2 401\r\n${auth}\r\n`);
  assert.deepEqual(assess(gate, actual).issues, []);
});
test('warn if gate becomes public', () => assert.ok(assess(gate, response(200, auth)).issues.includes('gate-open')));
test('proxy CONNECT alone is not proof of an open gate', () => assert.throws(() => parseOriginHeaders('HTTP/1.1 200 Connection established\r\n\r\n')));
test('unauthorized error without correct realm, HSTS or noindex is not a successful check', () => assert.deepEqual(assess(gate, response(401, '')).issues, ['beta-auth-header', 'beta-cache-control', 'hsts', 'noindex']));
test('reject missing or duplicated HSTS and too-short horizon', () => {
  assert.ok(assess(gate, response(401, auth.replace('604800','86400'))).issues.includes('hsts'));
  assert.ok(assess(gate, response(401, auth + 'Strict-Transport-Security: max-age=604800\r\n')).issues.includes('hsts'));
});
test('www redirects only to the exact canonical HTTPS address', () => {
  const valid = 'Location: https://lusorae.pt/\r\nStrict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex, nofollow\r\n';
  assert.deepEqual(assess(www,response(301,valid)).issues, []);
  assert.ok(assess(www,response(301,valid.replace('lusorae.pt/','lusorae.pt.example/'))).issues.includes('redirect-target'));
});
test('HTTP redirects without requiring HTTPS-only headers', () => assert.deepEqual(assess(http,response(301,'Location: https://lusorae.pt/\r\n')).issues, []));
test('transient error requires investigation, not a confirmed public gate', () => assert.equal(assess(gate,response(503,'')).issues.includes('gate-open'), false));

test('all protected location classes require the same closed gate', () => {
  const additional = checks.filter(c=>['api','media','static'].includes(c.name));
  assert.equal(additional.length,3);
  assert.equal(new Set(checks.map(c=>c.url)).size,checks.length);
  for(const c of additional){
    assert.equal(c.gate,true);
    assert.deepEqual(assess(c,response(401,auth)).issues,[]);
    assert.ok(assess(c,response(200,auth)).issues.includes('gate-open'));
    assert.ok(assess(c,response(405,'')).issues.includes('unexpected-gate-status'));
    assert.ok(assess(c,response(401,auth.replace('no-store','public'))).issues.includes('beta-cache-control'));
  }
});

test('the anonymous root redirects to the isolated showcase', () => {
  const c=checks.find(x=>x.name==='showcase-entry');
  const secure='Strict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex, nofollow\r\n';
  assert.equal(gate.url,'https://lusorae.pt/entrar');
  assert.deepEqual(assess(c,response(302,'Location: https://demo.lusorae.pt/\r\n'+secure)).issues,[]);
  assert.ok(assess(c,response(302,'Location: https://demo.lusorae.pt.example/\r\n'+secure)).issues.includes('redirect-target'));
  assert.ok(assess(c,response(200,secure)).issues.includes('gate-open'));
});
test('public demo is available but never exposes APIs, media, secrets or cookies', () => {
  const c=checks.find(x=>x.name==='showcase');
  const secure='Strict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex, nofollow\r\n';
  assert.deepEqual(assess(c,response(200,secure)).issues,[]);
  assert.ok(assess(c,response(200,secure+'Set-Cookie: id=test\r\n')).issues.includes('demo-cookie'));
  for(const p of checks.filter(x=>x.demoStatus===404)){
    assert.deepEqual(assess(p,response(404,secure)).issues,[]);
    assert.ok(assess(p,response(200,secure)).issues.includes('gate-open'));
  }
});

test('four exact legal paths redirect to matching public static documents and nothing else', () => {
  const redirects=checks.filter(c=>c.legalRedirect), documents=checks.filter(c=>c.legalDocument);
  assert.equal(redirects.length,4); assert.equal(documents.length,4);
  const secure='Strict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex, nofollow\r\n';
  for(const c of redirects){
    const headers='Location: '+c.legalRedirect+'\r\nCache-Control: no-store\r\n'+secure;
    assert.deepEqual(assess(c,response(302,headers)).issues,[]);
    assert.ok(assess(c,response(302,headers.replace(c.legalRedirect,'https://demo.lusorae.pt.example/'))).issues.includes('redirect-target'));
    assert.ok(assess(c,response(302,headers.replace('no-store','public'))).issues.includes('legal-cache-control'));
    assert.ok(assess(c,response(302,headers+'Set-Cookie: synthetic=1\r\n')).issues.includes('legal-unexpected-state'));
    assert.ok(assess(c,response(200,headers)).issues.includes('gate-open'));
  }
  for(const c of documents){
    const headers='Content-Type: text/html; charset=utf-8\r\n'+secure;
    assert.deepEqual(assess(c,response(200,headers)).issues,[]);
    assert.ok(assess(c,response(200,headers.replace('text/html','application/json'))).issues.includes('legal-content-type'));
    assert.ok(assess(c,response(200,headers+'Set-Cookie2: synthetic=1\r\n')).issues.includes('demo-cookie'));
  }
  const real=checks.find(c=>c.name==='real-denounce');
  assert.equal(real.gate,true); assert.deepEqual(assess(real,response(401,auth)).issues,[]);
});
