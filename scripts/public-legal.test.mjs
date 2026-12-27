import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,writeFileSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
import {buildPublicLegal,PUBLIC_LEGAL_FILES,deletionRequestContact} from './public-legal.mjs';

const origin='https://lusorae.pt/informacao-publica/';
const unmarked=text=>text.replace(/[⟦⟧]/g,'').replace(/\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g,(_,$1,$2)=>$1??$2).replace(/\s+/g,' ').trim();
const textOf=node=>node.textContent.replace(/\s+/g,' ').trim();
function checkBlock(element,b){
 const expected=typeof b==='string'?[b]:b.list??b.rows.flat();
 for(const t of expected)assert.ok(textOf(element).includes(unmarked(t)),`Texto versionado não encontrado na secção ${element.id}`);
}
test('gera exclusivamente quatro documentos autónomos, acessíveis e derivados do arquivo legal atual',async()=>{
 const root=mkdtempSync(join(tmpdir(),'public-legal-test-')),out=join(root,'artifacts'),copy=join(root,'copy');
 try{
  const result=await buildPublicLegal(out);
  assert.deepEqual(readdirSync(out).sort(),[...PUBLIC_LEGAL_FILES].sort());
  assert.deepEqual(await buildPublicLegal(copy),result);
  const a=JSON.parse(readFileSync('docs/conformidade/versoes-legais/'+result.version+'.json','utf8')),documents={};
  for(const file of PUBLIC_LEGAL_FILES){
   const html=readFileSync(join(out,file),'utf8'),dom=new JSDOM(html,{url:origin+file}),d=dom.window.document;documents[file]=d;
   assert.equal(d.documentElement.lang,'pt-PT');assert.equal(d.querySelectorAll('h1').length,1);assert.equal(d.querySelectorAll('main').length,1);
   assert.match(d.title,/\| Lusorae$/);assert.doesNotMatch(d.title,/Largo/);assert.equal(d.querySelector('link[rel="canonical"]').href,origin+file);
   assert.equal(d.querySelector('meta[name="viewport"]').content,'width=device-width, initial-scale=1');
   assert.equal(d.querySelector('meta[name="referrer"]').content,'no-referrer');
   assert.equal(d.querySelectorAll('script,form,iframe,img,embed,object,audio,video,source,link[rel="manifest"],link[rel="stylesheet"],[src],[srcset],meta[http-equiv="refresh"]').length,0);
   assert.equal(d.querySelectorAll('style').length,1);
   const css=d.querySelector('style').textContent,csp=d.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
   assert.match(csp,/default-src 'none'/);assert.match(csp,/connect-src 'none'/);assert.match(csp,/worker-src 'none'/);assert.match(csp,/form-action 'none'/);
   assert.ok(csp.includes("'sha256-"+createHash('sha256').update(css).digest('base64')+"'"));assert.doesNotMatch(css,/url\s*\(|@import/i);
   assert.equal(d.querySelectorAll('nav a[aria-current="page"]').length,1);
   for(const el of d.querySelectorAll('*'))for(const attr of el.attributes)assert.doesNotMatch(attr.name,/^on/i);
   for(const link of d.querySelectorAll('a[href]')){assert.ok(link.href.startsWith('https://')||link.href.startsWith('mailto:'));assert.ok(textOf(link).length);}
   assert.match(textOf(d.querySelector('.notice')),/beta privada/);assert.match(textOf(d.body),new RegExp(result.version.replace('.','\\.')));
   assert.equal(result.files.find(f=>f.file===file).sha256,createHash('sha256').update(html).digest('hex'));
   // Nenhuma alteração/armazenamento de cookies é programada nem possível nesta página sem JS.
   assert.equal(d.cookie,'');
  }
  const terms=a.documents.find(d=>d.path==='/termos'),termsPage=documents['termos.html'];
  for(const section of terms.parts){const e=termsPage.getElementById(section.id);assert.ok(e);for(const b of section.body)checkBlock(e,b);}
  for(const document of Object.values(documents))assert.ok(document.querySelector('nav a[href="'+origin+'termos.html"]'));
  const p=a.documents.find(d=>d.path==='/privacidade'),privacy=documents['privacidade.html'];
  for(const section of p.parts){const e=privacy.getElementById(section.id);assert.ok(e);for(const b of section.body)checkBlock(e,b);}
  const c=a.documents.find(d=>d.path==='/regras').parts.find(p=>p.id==='seguranca-infantil'),child=documents['seguranca-infantil.html'];
  for(const b of c.body)checkBlock(child.getElementById('seguranca-infantil'),b);
  assert.match(textOf(child.body),/CSAE/);assert.match(textOf(child.body),/CSAM/);
  const cp=a.documents.find(d=>d.path==='/contactos').parts.find(p=>p.id==='seguranca-infantil');
  for(const b of cp.body)checkBlock(child.getElementById('contacto-seguranca-infantil'),b);
  const guide=documents['apagar-conta.html']; const candidate=deletionRequestContact('');
  assert.match(candidate,/não constitui uma via de pedido funcional/);
  assert.match(deletionRequestContact('privacidade@example.invalid'),/mailto:privacidade@example.invalid/);
  assert.throws(()=>deletionRequestContact('privacidade@example.invalid?body=token'),/inválido/);
  assert.match(textOf(guide.body),/não recebe nem executa pedidos/);
  const who=p.parts.find(p=>p.id==='quem');
  const verified=who.body.find(b=>typeof b==='string'&&b.startsWith('Para assuntos sobre dados pessoais:'))?.match(/mailto:([^)]*)/)?.[1];
  if(verified){assert.ok(guide.querySelector('#orientacao a[href="mailto:'+verified+'"]'));assert.doesNotMatch(textOf(guide.body),/não constitui uma via de pedido funcional/);}
  else{assert.equal(guide.querySelector('#orientacao a[href^="mailto:"]'),null);assert.match(textOf(guide.body),/não constitui uma via de pedido funcional/);}
  assert.ok(guide.querySelector('a[href="https://lusorae.pt/apagar-conta"]'));
  assert.ok(guide.querySelector('a[href="'+origin+'privacidade.html#tempo"]'));
  for(const b of p.parts.find(p=>p.id==='quem').body)checkBlock(guide.getElementById('contacto'),b);
  await assert.rejects(buildPublicLegal(out),/vazio/);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('recusa arquivo alterado antes de escrever artefactos',async()=>{
 const fixture=mkdtempSync(join(tmpdir(),'public-legal-invalid-')),out=join(fixture,'artifacts');
 try{
  const version=readFileSync('core/termsVersion.ts','utf8').match(/export const TERMS = '([^']+)'/)[1];
  mkdirSync(join(fixture,'core'));mkdirSync(join(fixture,'docs/conformidade/versoes-legais'),{recursive:true});
  writeFileSync(join(fixture,'core/termsVersion.ts'),`export const TERMS = '${version}';`);
  const a=JSON.parse(readFileSync('docs/conformidade/versoes-legais/'+version+'.json','utf8'));a.documents[0].title='Alteração não arquivada';
  writeFileSync(join(fixture,'docs/conformidade/versoes-legais',version+'.json'),JSON.stringify(a));
  await assert.rejects(buildPublicLegal(out,fixture),/Arquivo legal inválido/);assert.equal(existsSync(out),false);
 }finally{rmSync(fixture,{recursive:true,force:true});}
});
