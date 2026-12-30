import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,writeFileSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
import {buildPublicLegal,buildAdditionalPublicLegalCandidates,CANDIDATE_LEGAL_FILES,PUBLIC_LEGAL_FILES,deletionRequestContact,selectiveDeletionRequestContact,SHOWCASE_ORIGIN} from './public-legal.mjs';

const origin='https://lusorae.pt/informacao-publica/';
const unmarked=text=>text.replace(/[⟦⟧]/g,'').replace(/\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g,(_,$1,$2)=>$1??$2).replace(/\s+/g,' ').trim();
const textOf=node=>node.textContent.replace(/\s+/g,' ').trim();
function assertLegalMicrodata(d,version,url){
 const scope=d.documentElement;
 assert.equal(scope.getAttribute('itemtype'),'https://schema.org/WebPage');assert.ok(scope.hasAttribute('itemscope'));
 assert.equal(scope.querySelector('[itemprop=name]'),d.querySelector('h1'));
 assert.equal(scope.querySelector('[itemprop=url]').content,url);
 assert.equal(scope.querySelector('[itemprop=inLanguage]').content,scope.lang);
 assert.equal(scope.querySelector('[itemprop=description]'),d.querySelector('meta[name=description]'));
 assert.equal(textOf(scope.querySelector('time').parentElement),'Versão dos textos legais de origem: '+version+'.');
 assert.equal(scope.querySelector('time').dateTime,version.split('.')[0]);
 assert.equal(textOf(scope.querySelector('time')),version.split('.')[0]);
 assert.equal(scope.querySelectorAll('[itemprop=dateModified],[itemprop=datePublished],[itemprop=author]').length,0);
}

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
   assert.equal(d.querySelector('meta[name="robots"]').content,'noindex,nofollow');
   assertLegalMicrodata(d,result.version,origin+file);
   const description=d.querySelector('meta[name="description"]')?.content;
   assert.ok(description?.length >= 60 && description.length <= 160);
   assert.equal(d.querySelector('meta[property="og:title"]').content,d.title);
   assert.equal(d.querySelector('meta[property="og:description"]').content,description);
   assert.equal(d.querySelector('meta[property="og:url"]').content,origin+file);
   assert.equal(d.querySelector('meta[property="og:locale"]').content,'pt_PT');
   assert.equal(d.querySelector('meta[name="twitter:card"]').content,'summary');
   assert.equal(d.querySelector('meta[name="twitter:title"]').content,d.title);
   assert.equal(d.querySelector('meta[name="twitter:description"]').content,description);
   assert.equal(d.querySelectorAll('meta[property^="og:image"],meta[name^="twitter:image"]').length,0);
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
  assert.equal(new Set(Object.values(documents).map(d=>d.querySelector('meta[name="description"]').content)).size,PUBLIC_LEGAL_FILES.length);
  assert.equal(new Set(Object.values(documents).map(d=>d.title)).size,PUBLIC_LEGAL_FILES.length);
  const terms=a.documents.find(d=>d.path==='/termos'),termsPage=documents['termos.html'];
  for(const section of terms.parts){const e=termsPage.getElementById(section.id);assert.ok(e);for(const b of section.body)checkBlock(e,b);}
  for(const document of Object.values(documents))assert.ok(document.querySelector('nav a[href="'+origin+'termos.html"]'));
  const p=a.documents.find(d=>d.path==='/privacidade'),privacy=documents['privacidade.html'];
  for(const section of p.parts){const e=privacy.getElementById(section.id);assert.ok(e);for(const b of section.body)checkBlock(e,b);}
  const c=a.documents.find(d=>d.path==='/regras').parts.find(p=>p.id==='seguranca-infantil'),child=documents['seguranca-infantil.html'];
  assert.notEqual(textOf(child.querySelector('h1')),textOf(child.querySelector('#seguranca-infantil h2')));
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
  assert.equal(result.accountDeletion.publicAvailability,'not-verified-by-build');assert.equal(result.accountDeletion.path,'/informacao-publica/apagar-conta.html');
  assert.equal(result.accountDeletion.requestChannel,verified?'email-contact-validated-in-source':'blocked-unverified-contact');
  if(verified){assert.ok(guide.querySelector('#orientacao a[href="mailto:'+verified+'"]'));assert.doesNotMatch(textOf(guide.body),/não constitui uma via de pedido funcional/);}
  else{assert.equal(guide.querySelector('#orientacao a[href^="mailto:"]'),null);assert.match(textOf(guide.body),/não constitui uma via de pedido funcional/);}
  assert.ok(guide.querySelector('a[href="https://lusorae.pt/apagar-conta"]'));
  assert.ok(guide.querySelector('a[href="'+origin+'privacidade.html#tempo"]'));
  const selective=guide.getElementById('dados-selecionados');
  assert.ok(selective);assert.match(textOf(selective),/Lusorae Rede Social Portuguesa/);
  assert.match(textOf(selective),/sem apagar a conta/);
  assert.match(textOf(selective),/Mais opções.*Apagar/);
  assert.match(textOf(selective),/Escolher fotografias/);
  assert.match(textOf(selective),/Apagar para todos.*Apagar para mim/);
  assert.match(textOf(selective),/cópias.*fora do serviço/);
  assert.ok(selective.querySelector('a[href="'+origin+'privacidade.html#tempo"]'));
  assert.ok(selective.querySelector('a[href="'+origin+'privacidade.html#direitos"]'));
  assert.match(selectiveDeletionRequestContact(''),/Ainda não existe um contacto humano validado/);
  assert.throws(()=>selectiveDeletionRequestContact('privacidade@example.invalid?body=token'),/inválido/);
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

// Fixture isolada: um domínio .invalid e prova fictícia não são evidência humana nem publicação.
test('gera a via externa destacada apenas com prova correspondente na fonte, sem rede',async()=>{
 const root=mkdtempSync(join(tmpdir(),'public-deletion-fixture-'));
 try{
  mkdirSync(join(root,'src/legal'),{recursive:true});mkdirSync(join(root,'core'));mkdirSync(join(root,'docs/conformidade/versoes-legais'),{recursive:true});
  for(const file of ['src/brand.ts','src/legal/textos.ts','src/legal/onlineSafety.ts'])writeFileSync(join(root,file),readFileSync(file));
  const address='privacidade@example.invalid',base=readFileSync('src/legal/dono.ts','utf8').replace(/privacy: '[^']*'/,`privacy: '${address}'`);
  for(const verified of [false,true]){
   const proofs=JSON.stringify({privacidade:{address,reviewDate:'2026-12-27',humanResponse:verified}});
   const source=base.replace(/export const CONTACT_PROOFS:PublicContactProofs = .*?;/,`export const CONTACT_PROOFS:PublicContactProofs = ${proofs};`);
   assert.notEqual(source,base);writeFileSync(join(root,'src/legal/dono.ts'),source);
   const live=await build({entryPoints:[join(root,'src/legal/textos.ts')],bundle:true,format:'esm',write:false,logLevel:'error'});
   const mod=await import(`data:text/javascript;base64,${Buffer.from(live.outputFiles[0].contents).toString('base64')}`);
   assert.equal(mod.PRIVACY_CONTACT,verified?address:'');
   const documents=mod.DOCS.filter(d=>!d.guide),date='2026-12-27',version=date+'.'+createHash('sha256').update(JSON.stringify(documents)).digest('hex').slice(0,16);
   writeFileSync(join(root,'core/termsVersion.ts'),`export const TERMS = '${version}';`);
   writeFileSync(join(root,'docs/conformidade/versoes-legais',version+'.json'),JSON.stringify({version,date,documents}));
   const out=join(root,verified?'valid':'pending'),result=await buildPublicLegal(out,root);
   const d=new JSDOM(readFileSync(join(out,'apagar-conta.html'),'utf8'),{url:origin+'apagar-conta.html'}).window.document;
   assert.equal(result.accountDeletion.requestChannel,verified?'email-contact-validated-in-source':'blocked-unverified-contact');
   assert.equal(result.accountDeletion.publicAvailability,'not-verified-by-build');
   assert.equal(d.querySelectorAll('script,form,iframe,img,source,[src],[srcset]').length,0);
   const deadline=d.getElementById('prazo-resposta');
   assert.ok(deadline);
   assert.match(textOf(deadline),/conta e dados selecionados/);
   assert.match(textOf(deadline),/sem demora injustificada.*um mês.*receção do pedido/);
   assert.match(textOf(deadline),/até mais dois meses.*complexidade.*número de pedidos/);
   assert.match(textOf(deadline),/primeiro mês.*prorrogação.*motivo/);
   assert.match(textOf(deadline),/prazo de resposta.*não.*apagamento imediato/);
   assert.equal(deadline.querySelector('a').href,origin+'privacidade.html#direitos');
   const selective=d.getElementById('dados-selecionados');
   assert.ok(selective);
   assert.match(textOf(selective),/sem apagar a conta/);
   if(verified){
    assert.equal(selective.querySelector('a[href^="mailto:"]').getAttribute('href'),'mailto:'+address);
    assert.match(textOf(selective),/Apagar dados selecionados Lusorae/);
    assert.match(textOf(selective),/verifica a identidade/);
    assert.match(textOf(selective),/Nunca envies palavras-passe, códigos, documentos/);
   }else{
    assert.equal(selective.querySelector('a[href^="mailto:"]'),null);
    assert.match(textOf(selective),/Ainda não existe um contacto humano validado/);
   }
   if(verified){
    assert.equal(d.querySelector('#orientacao > p:first-of-type a').getAttribute('href'),'mailto:'+address);
    assert.match(textOf(d.querySelector('#orientacao > p:first-of-type')),/nome de utilizador/);
    assert.match(textOf(d.querySelector('#orientacao > p:first-of-type')),/Nunca envies palavras-passe, códigos, documentos/);
    assert.match(textOf(d.querySelector('.notice')),/sem entrar na beta/);
    assert.doesNotMatch(textOf(d.body),/não constitui uma via de pedido funcional/);
   }else{
    assert.equal(d.querySelector('#orientacao a[href^="mailto:"]'),null);
    assert.match(textOf(d.querySelector('#orientacao > p:first-of-type')),/não constitui uma via de pedido funcional/);
   }
  }
 }finally{rmSync(root,{recursive:true,force:true});}
});


test('demonstração aponta para documentos autónomos, sem redirecionar ações reais para a demo',async()=>{
 const root=mkdtempSync(join(tmpdir(),'public-legal-demo-'));
 try{
  const out=join(root,'artifacts'),result=await buildPublicLegal(out,process.cwd(),SHOWCASE_ORIGIN);
  assert.equal(result.publicOrigin,SHOWCASE_ORIGIN);
  for(const file of PUBLIC_LEGAL_FILES){
   const html=readFileSync(join(out,file),'utf8'),d=new JSDOM(html).window.document;
   assert.equal(d.querySelector('link[rel=canonical]').href,SHOWCASE_ORIGIN+'/informacao-publica/'+file);
   assertLegalMicrodata(d,result.version,SHOWCASE_ORIGIN+'/informacao-publica/'+file);
   assert.equal(d.querySelector('meta[property="og:url"]').content,SHOWCASE_ORIGIN+'/informacao-publica/'+file);
   for(const link of d.querySelectorAll('nav a')) assert.ok(link.href.startsWith(SHOWCASE_ORIGIN+'/informacao-publica/'));
   assert.doesNotMatch(html,/https:\/\/lusorae\.pt\/informacao-publica\//);
   assert.match(d.body.textContent,/Lusorae Rede Social Portuguesa/);
   assert.equal(result.files.find(f=>f.file===file).sha256,createHash('sha256').update(html).digest('hex'));
  }
  const guide=new JSDOM(readFileSync(join(out,'apagar-conta.html'),'utf8')).window.document;
  assert.ok(guide.querySelector('a[href="https://lusorae.pt/apagar-conta"]'));
  await assert.rejects(buildPublicLegal(join(root,'other'),process.cwd(),'https://example.invalid'),/não autorizada/);
 }finally{rmSync(root,{recursive:true,force:true});}
});


test('service worker não responde nem usa caches para documentos legais autónomos',()=>{
 for(const scope of ['https://demo.lusorae.pt/','https://pulsebreakpt.github.io/RedeSocial/']){
  const hooks={}, denied=()=>{throw Error('não deve tocar na cache/rede/fallback')};
  runInNewContext(readFileSync('public/sw.js','utf8'),{URL,location:{origin:new URL(scope).origin},self:{registration:{scope},addEventListener:(name,fn)=>{hooks[name]=fn}},caches:{open:denied},fetch:denied});
  for(const path of ['informacao-publica','informacao-publica/','informacao-publica/termos.html','informacao-publica/apagar-conta.html?x=1']){
   assert.doesNotThrow(()=>hooks.fetch({request:{method:'GET',mode:'navigate',url:scope+path},respondWith:denied}));
  }
 }
});

test('página informativa da Lusorae mantém as cinco ligações locais e funciona sem pedidos de recursos',()=>{
 const html=readFileSync(new URL('../docs/seguranca/assets/lusorae-public-landing.html',import.meta.url),'utf8');
 const d=new JSDOM(html).window.document;
 assert.equal(d.title,'Lusorae Rede Social Portuguesa');
 assert.equal(textOf(d.querySelector('h1')),'Lusorae');
 const scope=d.documentElement;
 assert.ok(scope.hasAttribute('itemscope'));assert.equal(scope.getAttribute('itemtype'),'https://schema.org/WebSite');
 assert.equal(scope.querySelector('[itemprop=name]'),d.querySelector('h1'));
 assert.equal(scope.querySelector('[itemprop=description]'),d.querySelector('.descricao'));
 assert.equal(scope.querySelector('[itemprop=url]').content,d.querySelector('link[rel=canonical]').href);
 assert.equal(scope.querySelector('[itemprop=inLanguage]').content,scope.lang);
 assert.equal(scope.querySelectorAll('[itemprop=author],[itemprop=dateModified],[itemprop=datePublished]').length,0);
 assert.equal(textOf(d.querySelector('h2')),'Uma conversa puxa outra.');
 assert.equal(d.querySelector('link[rel="canonical"]').href,'https://lusorae.pt/');
 assert.equal(d.querySelector('meta[name="robots"]').content,'noindex,nofollow');
 const description=d.querySelector('meta[name="description"]')?.content;
 assert.ok(description?.includes('beta privada'));
 assert.equal(d.querySelector('meta[property="og:title"]').content,d.title);
 assert.equal(d.querySelector('meta[property="og:description"]').content,description);
 assert.equal(d.querySelector('meta[property="og:url"]').content,'https://lusorae.pt/');
 assert.equal(d.querySelector('meta[property="og:locale"]').content,'pt_PT');
 assert.equal(d.querySelector('meta[name="twitter:card"]').content,'summary');
 assert.equal(d.querySelector('meta[name="twitter:title"]').content,d.title);
 assert.equal(d.querySelector('meta[name="twitter:description"]').content,description);
 assert.equal(d.querySelectorAll('meta[property^="og:image"],meta[name^="twitter:image"]').length,0);
 assert.equal(d.querySelector('a.button').getAttribute('href'),'/entrar');
 assert.ok([...d.querySelectorAll('svg')].every(e=>e.closest('[aria-hidden="true"]')));
 assert.equal(d.querySelectorAll('script,form,iframe,img,source,object,embed,[src],[srcset],link:not([rel=canonical]),meta[http-equiv]').length,0);
 assert.doesNotMatch(html,/@import|url\(\s*[^#]/i);
 assert.deepEqual([...d.querySelectorAll('a')].map(a=>a.getAttribute('href')),[
  '/entrar','/informacao-publica/termos.html','/informacao-publica/privacidade.html',
  '/informacao-publica/seguranca-infantil.html','/informacao-publica/apagar-conta.html',
 ]);
 assert.match(textOf(d.querySelector('small')),/reservado a pessoas autorizadas/);
 const hero=d.querySelector('section.entrada'),demo=d.querySelector('details.demonstracao');
 assert.ok(hero.contains(d.querySelector('h1'))&&hero.contains(d.querySelector('a.button'))&&hero.contains(d.querySelector('small')));
 assert.equal(hero.querySelectorAll('input,article,figure').length,0);
 assert.match(textOf(hero.querySelector('.descricao')),/comunidades em Portugal/);
 assert.equal(demo.hasAttribute('open'),false);
 assert.match(textOf(demo.querySelector('summary')),/exemplo fictício/);
 assert.ok(demo.contains(d.querySelector('article'))&&demo.contains(d.querySelector('[role=group][aria-label="Explorar um exemplo da rede"]')));
 assert.ok(hero.compareDocumentPosition(demo)&d.defaultView.Node.DOCUMENT_POSITION_FOLLOWING);
 assert.ok(d.querySelector('nav').compareDocumentPosition(demo)&d.defaultView.Node.DOCUMENT_POSITION_FOLLOWING);
});


test('a amostra pública permite trocar de vista sem conta nem pedidos à aplicação',()=>{
 const html=readFileSync(new URL('../docs/seguranca/assets/lusorae-public-landing.html',import.meta.url),'utf8');
 const {document:d}=new JSDOM(html).window;
 const sample=d.querySelector('[role=group][aria-label="Explorar um exemplo da rede"]');
 assert.equal(sample.querySelector('input:checked').id,'publicacao');
 assert.equal(sample.querySelector('.nota').textContent,'Exemplo');
 assert.ok(sample.querySelector('figure[role=img]').getAttribute('aria-label'));
 for(const [id,title] of [['historia','História'],['mensagens','Mensagens'],['publicacao','Publicação']]){
  const label=sample.querySelector(`label[for="${id}"]`);
  assert.equal(textOf(label),title);
  label.click();
  assert.deepEqual([...sample.querySelectorAll('input:checked')].map(v=>v.id),[id]);
 }
});

test('exporta apenas candidatos autónomos de cookies e aviso legal, sem alterar a publicação autorizada', async()=>{
 const root=mkdtempSync(join(tmpdir(),'public-legal-candidates-'));
 try {
  const out=join(root,'candidatos'),published=join(root,'autorizados');
  const result=await buildAdditionalPublicLegalCandidates(out),normal=await buildPublicLegal(published);
  assert.equal(result.version,normal.version);assert.equal(result.publicAvailability,'candidate-not-published');
  assert.deepEqual(readdirSync(out).sort(),[...CANDIDATE_LEGAL_FILES].sort());
  assert.deepEqual(readdirSync(published).sort(),[...PUBLIC_LEGAL_FILES].sort());
  assert.deepEqual(await buildAdditionalPublicLegalCandidates(join(root,'copy')),result);
  await assert.rejects(buildAdditionalPublicLegalCandidates(published),/vazio/);
  const archive=JSON.parse(readFileSync('docs/conformidade/versoes-legais/'+result.version+'.json','utf8'));
  for(const file of CANDIDATE_LEGAL_FILES){
   const html=readFileSync(join(out,file),'utf8'),d=new JSDOM(html,{url:origin+file}).window.document;
   const source=archive.documents.find(x=>x.path==='/'+file.replace(/\.html$/,''));
   assert.equal(d.title,source.title+' | Lusorae');assert.equal(d.documentElement.lang,'pt-PT');
   assert.equal(d.querySelector('link[rel=canonical]').href,origin+file);
   assert.equal(d.querySelector('meta[name=robots]').content,'noindex,nofollow');
   assertLegalMicrodata(d,result.version,origin+file);
   assert.equal(d.querySelector('meta[property="og:url"]').content,origin+file);
   assert.ok(d.querySelector('meta[name=description]').content);
   assert.match(d.querySelector('.notice').textContent,/beta privada/);
   assert.match(d.querySelector('meta[http-equiv="Content-Security-Policy"]').content,/default-src 'none'/);
   assert.equal(d.querySelectorAll('script,form,iframe,img,source,[src],[srcset],link:not([rel=canonical])').length,0);
   for(const link of d.querySelectorAll('a[href]'))if(link.href.startsWith('https://lusorae.pt/'))assert.ok(PUBLIC_LEGAL_FILES.some(f=>new URL(link.href).pathname==='/informacao-publica/'+f));
   for(const part of source.parts){const e=d.getElementById(part.id);assert.ok(e);for(const b of part.body)checkBlock(e,b);}
   for(const b of source.short)checkBlock(d.getElementById('resumo'),b);
   assert.equal(result.files.find(f=>f.file===file).sha256,createHash('sha256').update(html).digest('hex'));
   assert.equal(d.cookie,'');
  }
  const legal=new JSDOM(readFileSync(join(out,'aviso-legal.html'),'utf8')).window.document;
  const owner=archive.documents.find(d=>d.path==='/aviso-legal').parts.find(p=>p.id==='quem');
  for(const b of owner.body)checkBlock(legal.getElementById('quem'),b);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('candidato de 404 institucional é autónomo, com noindex e destinos públicos, sem servir a SPA',()=>{
 const html=readFileSync(new URL('../docs/seguranca/assets/lusorae-public-404.html',import.meta.url),'utf8');
 const d=new JSDOM(html).window.document;
 assert.equal(d.title,'Página não encontrada | Lusorae');assert.equal(d.documentElement.lang,'pt-PT');
 assert.equal(d.querySelector('meta[name=robots]').content,'noindex,nofollow');
 assert.equal(d.querySelectorAll('script,form,iframe,img,source,[src],[srcset],link,meta[http-equiv]').length,0);
 assert.deepEqual([...d.querySelectorAll('a[href]')].map(e=>e.href),['https://lusorae.pt/','https://lusorae.pt/informacao-publica/privacidade.html']);
 assert.match(d.querySelector('main').textContent,/beta privada/);
 assert.doesNotMatch(html,/@import|url\(/i);
});

test('os gestos da amostra são locais e independentes da vista selecionada',()=>{
 const html=readFileSync(new URL('../docs/seguranca/assets/lusorae-public-landing.html',import.meta.url),'utf8');
 const d=new JSDOM(html).window.document;
 for(const id of ['gosto','guardar','ocultar']){
  const input=d.getElementById(id);
  assert.equal(input.type,'checkbox');
  assert.ok(input.getAttribute('aria-label'));
  for(const on of [true,false]){
   d.querySelector('label[for="'+id+'"]').click();
   assert.equal(input.checked,on);
   assert.equal(d.querySelector('input[name=vista]:checked').id,'publicacao');
  }
 }
 d.querySelector('.gestos label[for=mensagens]').click();
 assert.equal(d.querySelector('input[name=vista]:checked').id,'mensagens');
});

test('ajuda sem JavaScript preserva IDs e conteúdo factual proveniente do mesmo HELP',async()=>{
 const {renderHelpFallback}=await import('./help-fallback.mjs');
 const compiled=await build({entryPoints:['src/legal/ajuda.ts'],bundle:true,format:'esm',write:false,logLevel:'error'});
 const {HELP}=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].contents).toString('base64')}`);
 const esc=s=>s.replace(/[&<>"]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[k]));
 const block=b=>`<p>${esc(typeof b==='string'?b:JSON.stringify(b))}</p>`;
 const d=new JSDOM(renderHelpFallback(HELP,esc,block)).window.document;
 assert.equal(d.querySelectorAll('h3').length,HELP.flatMap(group=>group.asks).length);
 for(const group of HELP){assert.equal(textOf(d.getElementById(group.id)),group.title);for(const q of group.asks)assert.equal(textOf(d.getElementById(q.id)),q.q);}
 const target=d.getElementById('localidade-meteorologia');assert.ok(target);const body=[];for(let p=target.nextElementSibling;p&&p.tagName==='P';p=p.nextElementSibling)body.push(p.textContent);
 assert.match(body.join(' '),/GeoNames.*CAOP2025.*não é um censo oficial das cidades/);assert.match(body.join(' '),/MET Norway.*Open-Meteo/);assert.match(body.join(' '),/Metodologia: Lusorae, 30 de dezembro de 2026/);
 assert.throws(()=>renderHelpFallback([{id:'<x',title:'x',asks:[]}],esc,block),/Âncora/);
 assert.throws(()=>renderHelpFallback([{id:'x',title:'x',asks:[{id:'x',q:'x',a:[]}]}],esc,block),/duplicada/);
});

test('navegação informativa sem JavaScript só liga para Ajuda, Sobre e Privacidade e respeita a origem',async()=>{
 const {renderInformationFallbackNav}=await import('./help-fallback.mjs');
 const targets=['/sobre','/ajuda','/privacidade'];
 for(const source of ['/cookies','/denunciar','/licencas','/ajuda','/sobre','/privacidade'])for(const origin of ['https://lusorae.pt','%SITE%/__lusorae_review/app']){
  const d=new JSDOM(renderInformationFallbackNav(source,to=>origin+to)).window.document;
  const nav=d.querySelector('nav[aria-label="Informação e ajuda"]');assert.ok(nav);
  assert.deepEqual([...nav.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')),targets.filter(p=>p!==source).map(p=>origin+p));
  assert.equal(nav.querySelectorAll('script,form,iframe,img,source,[src],[srcset]').length,0);
 }
});
