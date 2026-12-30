import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {JSDOM} from 'jsdom';
import {buildPublicLegal,PUBLIC_LEGAL_FILES} from './public-legal.mjs';
import {validateLanding} from './public-landing-contract.mjs';
import {ORIGIN,INSTITUTIONAL_PATHS,stageMetaForInstitutionalSearch,rollbackInstitutionalMeta,candidateHeaderFor,verifyStagedInstitutionalEvidence,stageInstitutionalSearchPolicy} from './institutional-index-stage.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const phase='public-institutional-search-staging',options={authorised:true,phase};
const flags={noCredentials:true,noCookieHeader:true,noAuthorizationHeader:true,staticDocument:true,reviewedPublicContent:true,noPrivateData:true,noSetCookie:true,noRedirect:true};
const dir=mkdtempSync(join(tmpdir(),'lusorae-index-stage-'));let originals;
try{const out=join(dir,'legal');await buildPublicLegal(out);originals=[{path:'/',bytes:readFileSync('docs/seguranca/assets/lusorae-public-landing.html')},...PUBLIC_LEGAL_FILES.map(f=>({path:'/informacao-publica/'+f,bytes:readFileSync(join(out,f))}))];}finally{rmSync(dir,{recursive:true,force:true});}
const fixture=()=>{const documents=originals.map(d=>({...d,bytes:Buffer.from(d.bytes)})),approvedHashes=Object.fromEntries(documents.map(d=>[d.path,sha(d.bytes)]));return {documents,approvedHashes,approvedPublicEvidence:documents.map(d=>({path:d.path,canonical:ORIGIN+d.path,getStatus:200,headStatus:200,contentType:'text/html; charset=utf-8',bodySha256:approvedHashes[d.path],metaRobots:'noindex,nofollow',getXRobotsTag:'noindex, nofollow',headXRobotsTag:'noindex,nofollow',...flags})),...options};};
const replace=(f,i,change)=>{const d=f.documents[i];d.bytes=Buffer.from(change(d.bytes.toString()),'utf8');f.approvedHashes[d.path]=sha(d.bytes);f.approvedPublicEvidence[i].bodySha256=sha(d.bytes);};
const after=(staged)=>staged.map(d=>({path:d.path,canonical:ORIGIN+d.path,getStatus:200,headStatus:200,contentType:'text/html',bodySha256:d.candidateSha256,metaRobots:'index,nofollow',getXRobotsTag:'index,nofollow',headXRobotsTag:'index, nofollow',...flags}));
const response=d=>({path:d.path,origin:ORIGIN,method:'GET',status:200,contentType:'text/html',bodySha256:d.candidateSha256,metaRobots:'index,nofollow',...flags});
const retiredEvidence={origin:ORIGIN,reviewedPrivateEvidence:true,uniqueRetiredCount:28,http410Count:28,crawled410AfterDeploymentCount:28,notIndexedAfterCrawlCount:28,crawlEvidenceSource:'verified-search-console-or-validated-googlebot',indexEvidenceSource:'search-console-url-inspection',temporaryRemovalOnly:false,goneRevision:'a'.repeat(40),privateAuditSha256:'b'.repeat(64),verifiedAt:'2026-12-30T12:00:00Z'};
test('root real e quatro documentos compilados, canonical/hash exatos, único delta e rollback byte-a-byte',()=>{
 const f=fixture(),staged=stageMetaForInstitutionalSearch(f);assert.deepEqual(staged.map(d=>d.path),INSTITUTIONAL_PATHS);
 assert.equal(staged.length,5);const original=rollbackInstitutionalMeta(staged);
 for(let i=0;i<5;i++){const a=staged[i],b=f.documents[i],d=new JSDOM(a.bytes.toString()).window.document,o=new JSDOM(b.bytes.toString()).window.document;
  assert.equal(a.previousSha256,sha(b.bytes));assert.equal(a.candidateSha256,sha(a.bytes));assert.notEqual(a.candidateSha256,a.previousSha256);
  assert.equal(d.querySelector('link[rel=canonical]').href,ORIGIN+a.path);assert.equal(d.querySelector('meta[name=robots]').content,'index,nofollow');assert.equal(o.querySelector('meta[name=robots]').content,'noindex,nofollow');assert.equal(d.body.innerHTML,o.body.innerHTML);assert.deepEqual(original[i].bytes,b.bytes);}
 assert.equal(validateLanding(f.documents[0].bytes),sha(f.documents[0].bytes));assert.throws(()=>validateLanding(staged[0].bytes));
});
test('default seguro e autorização apenas de cinco paths/bytes revistos, nenhum endereço adicional',()=>{
 const f=fixture();assert.throws(()=>stageMetaForInstitutionalSearch({...f,authorised:false}));assert.throws(()=>stageMetaForInstitutionalSearch({...f,phase:'closed'}));
 for(const bad of ['/entrar','/ajuda','/sobre','/informacao-publica/termos.html?x=1','/informacao-publica/privacidade.html','/informacao-publica/localidades-meteorologia.html','/termos','/demo/']){const x=fixture();x.documents[1].path=bad;assert.throws(()=>stageMetaForInstitutionalSearch(x));}
 const x=fixture();x.documents[1].bytes=Buffer.concat([x.documents[1].bytes,Buffer.from(' ')]);assert.throws(()=>stageMetaForInstitutionalSearch(x));assert.throws(()=>stageMetaForInstitutionalSearch({...f,documents:f.documents.slice(1)}));
});
test('recusa meta duplicada, bot-specific ou canonical divergente e documento ativo mesmo com hash revisto',()=>{
 for(const x of ['<meta name="robots" content="noindex">','<meta name = "googlebot" content="noindex">',"<meta name='Bingbot' content='none'>",'<link rel="canonical" href="https://lusorae.pt/entrar">','<form></form>','<script></script>','<iframe></iframe>']){const f=fixture();replace(f,1,h=>h.replace('</head>',x+'</head>'));assert.throws(()=>stageMetaForInstitutionalSearch(f),undefined,x);}
 const f=fixture();replace(f,1,h=>h.replace(ORIGIN+INSTITUTIONAL_PATHS[1],ORIGIN+'/entrar'));assert.throws(()=>stageMetaForInstitutionalSearch(f));
});
test('nega evidência incompleta, privada, HEAD/GET divergentes ou meta e header contraditórios',()=>{
 for(const key of [...Object.keys(flags),'canonical','getStatus','headStatus','contentType','bodySha256','metaRobots','getXRobotsTag','headXRobotsTag']){const f=fixture();f.approvedPublicEvidence[0][key]=null;assert.throws(()=>stageMetaForInstitutionalSearch(f),undefined,key);}
 for(const key of ['metaRobots','getXRobotsTag','headXRobotsTag']){const f=fixture();f.approvedPublicEvidence[0][key]='index,nofollow';assert.throws(()=>stageMetaForInstitutionalSearch(f));}
});
test('header model autoriza só representação estática anónima exacta; raiz autenticada, variantes, métodos, estados e conteúdo ficam noindex',()=>{
 const staged=stageMetaForInstitutionalSearch(fixture());for(const d of staged)for(const method of ['GET','HEAD'])assert.equal(candidateHeaderFor({...response(d),method},{staged,...options}),'index, nofollow');
 const r=response(staged[0]);assert.equal(candidateHeaderFor(r,{staged}),'noindex, nofollow');
 for(const p of ['/entrar','/ajuda','/sobre','/perfil/ficticio','/mensagens','/api/rpc','/__lusorae_review/app/','/informacao-publica/localidades-meteorologia.html','/informacao-publica/termos.html?x=1','//','/sitemap.xml'])assert.equal(candidateHeaderFor({...r,path:p},{staged,...options}),'noindex, nofollow');
 for(const patch of [{noCredentials:false},{noCookieHeader:false},{noAuthorizationHeader:false},{staticDocument:false},{noPrivateData:false},{bodySha256:'0'.repeat(64)},{origin:'https://demo.lusorae.pt'},{method:'POST'},{status:304},{status:401},{status:500},{contentType:'application/json'},{metaRobots:'index,follow'}])assert.equal(candidateHeaderFor({...r,...patch},{staged,...options}),'noindex, nofollow');
});
test('verificação pós-stage exige hashes candidatos, GET/HEAD e meta coerentes, nofollow mantido',()=>{
 const staged=stageMetaForInstitutionalSearch(fixture());assert.ok(verifyStagedInstitutionalEvidence(after(staged),staged));
 for(const k of ['metaRobots','getXRobotsTag','headXRobotsTag'])for(const v of ['noindex,nofollow','index,follow','index,nofollow,noindex','googlebot:index,nofollow','']){const a=after(staged);a[0][k]=v;assert.equal(verifyStagedInstitutionalEvidence(a,staged),false);}
 const a=after(staged);a[0].bodySha256=staged[0].previousSha256;assert.equal(verifyStagedInstitutionalEvidence(a,staged),false);
 const tampered=staged.map(d=>({...d,bytes:Buffer.from(d.bytes)}));tampered[0].bytes[99]=32;assert.throws(()=>rollbackInstitutionalMeta(tampered));assert.equal(verifyStagedInstitutionalEvidence(after(staged),tampered),false);
});
test('robots e sitemap são só proposta após provas; pesquisa separada do treino, sem URL privada/noindex/extra',()=>{
 const staged=stageMetaForInstitutionalSearch(fixture()),a=after(staged);assert.throws(()=>stageInstitutionalSearchPolicy(a,staged));assert.throws(()=>stageInstitutionalSearchPolicy(fixture().approvedPublicEvidence,staged,options));
 const policy=stageInstitutionalSearchPolicy(a,staged,{...options,retiredRemovalEvidence:retiredEvidence});assert.equal(policy.state,'staged-only');assert.deepEqual(policy.paths,INSTITUTIONAL_PATHS);
 const [search,user,deny,sitemapLine]=policy.robots.trim().split('\n\n');for(const group of [search,user]){assert.equal(group.split('\n').filter(l=>l.startsWith('Allow: ')).length,6);for(const path of INSTITUTIONAL_PATHS)assert.ok(group.includes('Allow: '+path+'$'));assert.ok(group.includes('Disallow: /'));}
 assert.ok(search.includes('User-agent: OAI-SearchBot'));assert.ok(deny.includes('User-agent: GPTBot'));assert.ok(deny.includes('User-agent: Google-Extended'));assert.ok(!deny.includes('Allow:'));assert.equal(sitemapLine,'Sitemap: '+ORIGIN+'/sitemap.xml');assert.deepEqual([...policy.sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),INSTITUTIONAL_PATHS.map(p=>ORIGIN+p));
});

test('mantém robots atual até prova privada dos 28 rastreios 410 e remoção do índice, não apenas remoção temporária',()=>{
 const staged=stageMetaForInstitutionalSearch(fixture()),a=after(staged);
 assert.throws(()=>stageInstitutionalSearchPolicy(a,staged,options),/Manter robots atual/);
 for(const patch of [{uniqueRetiredCount:27},{http410Count:27},{crawled410AfterDeploymentCount:27},{notIndexedAfterCrawlCount:27},{notIndexedAfterCrawlCount:29},{reviewedPrivateEvidence:false},{temporaryRemovalOnly:true},{temporaryRemovalOnly:undefined},{crawlEvidenceSource:'user-agent-only'},{indexEvidenceSource:'temporary-removals'},{privateAuditSha256:''},{goneRevision:''},{verifiedAt:'invalid'},{origin:'https://demo.lusorae.pt'}])assert.throws(()=>stageInstitutionalSearchPolicy(a,staged,{...options,retiredRemovalEvidence:{...retiredEvidence,...patch}}),/Manter robots atual/);
 const candidate=stageInstitutionalSearchPolicy(a,staged,{...options,retiredRemovalEvidence:retiredEvidence});
 assert.ok(!JSON.stringify(candidate).includes(retiredEvidence.privateAuditSha256));assert.ok(!JSON.stringify(candidate).includes(retiredEvidence.goneRevision));assert.deepEqual(candidate.paths,INSTITUTIONAL_PATHS);
});
