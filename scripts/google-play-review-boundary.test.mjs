import test from 'node:test';
import assert from 'node:assert/strict';
import { assessReviewBoundary, reviewBoundaryChecks, legalFiles } from './google-play-review-boundary.mjs';
const hash='a'.repeat(64), manifest=Object.fromEntries(legalFiles.map(file=>[file,hash]));
const closed='HTTP/2 401 Unauthorized\r\nWWW-Authenticate: Basic realm="Lusorae - Beta privada"\r\nCache-Control: no-store\r\nStrict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex\r\n\r\n';
const informative='HTTP/2 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src \'none\'; frame-ancestors \'none\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'\r\nStrict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex\r\n\r\n';
const showcase='HTTP/2 302 Found\r\nLocation: https://demo.lusorae.pt/\r\nStrict-Transport-Security: max-age=604800\r\nX-Robots-Tag: noindex\r\n\r\n';
const denied='HTTP/2 403 Forbidden\r\n\r\n';
const fixture=phase=>Object.fromEntries(reviewBoundaryChecks.map(c=>[c.name,{headers:c.kind==='showcase'?(phase==='informative'?informative:showcase):c.kind==='refuse'?denied:phase==='informative'&&c.kind==='legal'?informative:closed,bodySha256:hash}]));
const assess=(phase,data)=>assessReviewBoundary(phase,data,manifest);
test('a fase fechada continua fechada, incluindo os quatro documentos preparados',()=>{
 const data=fixture('closed');assert.equal(assess('closed',data).verdict,'observations-consistent');
 data['legal:privacidade.html:GET'].headers=informative;assert.equal(assess('closed',data).verdict,'investigate');
});
test('a fase informativa aceita exclusivamente os documentos demonstrados e exige hash do conteúdo GET',()=>{
 const data=fixture('informative');assert.equal(assess('informative',data).verdict,'observations-consistent');
 const missing=fixture('informative');delete missing['legal:termos.html:GET'];assert.equal(assess('informative',missing).verdict,'investigate');
 data['legal:apagar-conta.html:GET'].bodySha256='b'.repeat(64);assert.ok(assess('informative',data).results.some(r=>r.issues.includes('document-hash')));
 const query=fixture('informative');query['legal-query:apagar-conta.html:GET'].bodySha256='c'.repeat(64);assert.equal(assess('informative',query).verdict,'investigate');
});
test('deteta rota funcional, método proibido ou caminho semelhante inadvertidamente público',()=>{
 for(const key of ['gate-post:/','gate:/apagar-conta','gate:/api/auth/state','legal:seguranca-infantil.html:POST','legal:termos.html:POST','other:/informacao-publica/termos.html.bak','other:/informacao-publica/%74ermos.html','other:/informacao-publica/privacidade.html.bak','other:/informacao-publica/%70rivacidade.html','legal:apagar-conta.html:DELETE','legal:privacidade.html:OPTIONS','legal-method-override:privacidade.html:POST','gate-post:/api/rpc/getMe']){
  const data=fixture('informative');data[key].headers=informative;assert.equal(assess('informative',data).verdict,'investigate');
 }
});
test('recusa cookie, redirect, gate remanescente, política CSP insuficiente e observações em falta',()=>{
 for(const headers of [informative.replace('\r\n\r\n','\r\nSet-Cookie: synthetic=1\r\n\r\n'),informative.replace('frame-ancestors \'none\'; ',''),informative.replace('default-src \'none\';','default-src *; default-src \'none\';'),closed,'HTTP/2 302\r\nLocation: /entrar\r\n\r\n']){
  const data=fixture('informative');data['legal:privacidade.html:HEAD'].headers=headers;assert.equal(assess('informative',data).verdict,'investigate');
 }
 const missing=fixture('informative');delete missing['gate:/api/rpc/getMe'];assert.equal(assess('informative',missing).verdict,'investigate');
});

test('aceita só o redirecionamento público autorizado; não aceita o gate aberto nem destino alternativo',()=>{
 for(const headers of [closed,informative,showcase.replace('https://demo.lusorae.pt/','https://lusorae.pt/entrar'),showcase.replace('\r\n\r\n','\r\nSet-Cookie: teste=1\r\n\r\n')]){
  const data=fixture('closed');data['showcase-entry'].headers=headers;assert.equal(assess('closed',data).verdict,'investigate');
 }
});

test('current informative phase rejects the previous demo redirect and unexpected state',()=>{ for(const headers of [showcase,closed,informative.replace('no-store','public'),informative.replace('frame-ancestors','other')]){ const data=fixture('informative');data['showcase-entry'].headers=headers;assert.equal(assess('informative',data).verdict,'investigate'); }});
