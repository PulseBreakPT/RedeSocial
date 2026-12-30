// STAGE-ONLY. No filesystem, network, server, build or deployment imports.
// This models a future opt-in; its output is not authorization or an installed policy.
import {createHash} from 'node:crypto';
import {validateLanding} from './public-landing-contract.mjs';
export const ORIGIN='https://lusorae.pt';
export const INSTITUTIONAL_PATHS=Object.freeze(['/','/informacao-publica/termos.html','/informacao-publica/privacidade.html','/informacao-publica/seguranca-infantil.html','/informacao-publica/apagar-conta.html']);
const BEFORE='<meta name="robots" content="noindex,nofollow">';
const AFTER='<meta name="robots" content="index,nofollow">';
const DENY='noindex, nofollow', ALLOW='index, nofollow';
const PHASE='public-institutional-search-staging';
const sha=b=>createHash('sha256').update(b).digest('hex');
const isSha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const htmlType=v=>typeof v==='string'&&/^text\/html(?:;[^\r\n]*)?$/i.test(v);
const directives=(v,expected)=>typeof v==='string'&&v.toLowerCase().split(',').map(x=>x.trim()).sort().join(',')===expected;
const flags=['noCredentials','noCookieHeader','noAuthorizationHeader','staticDocument','reviewedPublicContent','noPrivateData','noSetCookie','noRedirect'];
const exactSet=(rows)=>Array.isArray(rows)&&rows.length===INSTITUTIONAL_PATHS.length&&new Set(rows.map(r=>r?.path)).size===INSTITUTIONAL_PATHS.length&&rows.every(r=>INSTITUTIONAL_PATHS.includes(r?.path));
const exactHashes=h=>h&&Object.keys(h).length===INSTITUTIONAL_PATHS.length&&INSTITUTIONAL_PATHS.every(p=>isSha(h[p]));
const hashMap=(rows,key)=>Object.fromEntries(rows.map(r=>[r.path,r[key]]));
function evidenceMatches(r,hashes,after=false){
 // The booleans are independent, reviewed evidence, not claims inferred from HTTP 200.
 const expected=after?'index,nofollow':'nofollow,noindex';
 return r&&INSTITUTIONAL_PATHS.includes(r.path)&&r.canonical===ORIGIN+r.path&&r.getStatus===200&&r.headStatus===200&&htmlType(r.contentType)&&r.bodySha256===hashes[r.path]&&flags.every(f=>r[f]===true)&&directives(r.metaRobots,expected)&&directives(r.getXRobotsTag,expected)&&directives(r.headXRobotsTag,expected);
}
function verifyEvidence(records,hashes,after=false){return exactSet(records)&&exactHashes(hashes)&&records.every(r=>evidenceMatches(r,hashes,after));}
function checkDocument(path,bytes,expected=BEFORE){
 const h=bytes.toString('utf8');
 if(!Buffer.from(h,'utf8').equals(bytes)||!h.startsWith('<!doctype html>')||bytes.length<1024||bytes.length>100000)throw Error('HTML inesperado.');
 const meta=[...h.matchAll(/<meta\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)].map(m=>m[0]);
 const robots=meta.filter(m=>/\bname\s*=\s*(?:"(?:robots|[^"]*bot[^"]*)"|'(?:robots|[^']*bot[^']*)'|(?:robots|[^\s>]*bot[^\s>]*)(?=\s|>))/i.test(m));
 if(robots.length!==1||robots[0]!==expected||h.split(expected).length!==2)throw Error('Política meta ambígua.');
 const links=[...h.matchAll(/<link\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)].map(m=>m[0]);
 const canon=links.filter(m=>/\brel\s*=\s*(?:"canonical"|'canonical'|canonical(?=\s|>))/i.test(m));
 if(canon.length!==1||canon[0]!==`<link rel="canonical" href="${ORIGIN+path}">`)throw Error('Canonical fora do conjunto.');
 if(/<\s*(?:script|form|iframe|img|source|object|embed|base|audio|video|foreignObject)\b|\s(?:on[a-z]+|src|srcset|action|xlink:href)\s*=|javascript:|@import/i.test(h)||[...h.matchAll(/url\s*\(([^)]*)\)/gi)].some(m=>!/^#[a-zA-Z0-9_-]+$/.test(m[1].trim())))throw Error('Documento não autónomo.');
 return h;
}
/** Compute a candidate only after explicit approval and anonymous pre-promotion evidence. */
export function stageMetaForInstitutionalSearch({documents,approvedHashes,approvedPublicEvidence,authorised=false,phase='closed'}={}){
 if(authorised!==true||phase!==PHASE)throw Error('Fase explícita obrigatória.');
 if(!exactSet(documents)||!exactHashes(approvedHashes)||!verifyEvidence(approvedPublicEvidence,approvedHashes))throw Error('Exigir cinco documentos, hashes revistos e evidência coerente de meta/header.');
 const out=[];
 for(const d of documents){
  if(!Buffer.isBuffer(d.bytes)||sha(d.bytes)!==approvedHashes[d.path])throw Error('Bytes divergentes.');
  const h=checkDocument(d.path,d.bytes);
  if(d.path==='/'&&validateLanding(d.bytes)!==approvedHashes[d.path])throw Error('Contrato da landing não cumprido.');
  const transformed=Buffer.from(h.replace(BEFORE,AFTER),'utf8');
  if(!Buffer.from(transformed.toString('utf8').replace(AFTER,BEFORE),'utf8').equals(d.bytes)||transformed.toString('utf8').split(AFTER).length!==2)throw Error('Alteração fora da meta.');
  out.push({path:d.path,bytes:transformed,previousSha256:approvedHashes[d.path],candidateSha256:sha(transformed)});
 }
 return out;
}
/** Restore bytes in memory, not a deployment rollback or a write to the VPS. */
export function rollbackInstitutionalMeta(staged){
 if(!exactSet(staged)||!staged.every(r=>Buffer.isBuffer(r.bytes)&&isSha(r.previousSha256)&&isSha(r.candidateSha256)&&sha(r.bytes)===r.candidateSha256))throw Error('Candidato incompleto ou divergente.');
 return staged.map(r=>{const h=checkDocument(r.path,r.bytes,AFTER),bytes=Buffer.from(h.replace(AFTER,BEFORE),'utf8');if(sha(bytes)!==r.previousSha256)throw Error('Reversão divergente.');checkDocument(r.path,bytes);if(r.path==='/'&&validateLanding(bytes)!==r.previousSha256)throw Error('Reversão landing inválida.');return {path:r.path,bytes};});
}
/** Default-deny header reference model, NOT a path-only reverse-proxy map. `/` can serve authenticated SPA. */
export function candidateHeaderFor(response,{staged,authorised=false,phase='closed'}={}){
 if(authorised!==true||phase!==PHASE||!exactSet(staged)||!response||response.origin!==ORIGIN||!['GET','HEAD'].includes(response.method)||response.status!==200||!htmlType(response.contentType)||!flags.every(f=>response[f]===true)||!INSTITUTIONAL_PATHS.includes(response.path))return DENY;
 const r=staged.find(r=>r.path===response.path);
 // The response's exact public static representation must be independently identified;
 // never trust a URL, cookie absence or a forwarded request header by itself.
 if(!Buffer.isBuffer(r?.bytes)||sha(r.bytes)!==r.candidateSha256||response.bodySha256!==r.candidateSha256||!directives(response.metaRobots,'index,nofollow'))return DENY;
 try{rollbackInstitutionalMeta(staged);}catch{return DENY;}
 return ALLOW;
}
/** Validate simulated or future observed GET+HEAD evidence on the exact candidate bytes. */
export function verifyStagedInstitutionalEvidence(records,staged){
 try{rollbackInstitutionalMeta(staged);return verifyEvidence(records,hashMap(staged,'candidateSha256'),true);}catch{return false;}
}
// The existing robots must remain until all retired HTTP 410 responses were crawled
// and processed. Accept aggregate reviewed evidence only; never output old URLs.
const retiredCount=28;
const verifiedRetirement=(e)=>e&&e.origin===ORIGIN&&e.reviewedPrivateEvidence===true&&e.uniqueRetiredCount===retiredCount&&e.http410Count===retiredCount&&e.crawled410AfterDeploymentCount===retiredCount&&e.notIndexedAfterCrawlCount===retiredCount&&e.crawlEvidenceSource==='verified-search-console-or-validated-googlebot'&&e.indexEvidenceSource==='search-console-url-inspection'&&e.temporaryRemovalOnly===false&&typeof e.goneRevision==='string'&&/^[a-f0-9]{40}$/.test(e.goneRevision)&&isSha(e.privateAuditSha256)&&typeof e.verifiedAt==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(e.verifiedAt)&&Number.isFinite(Date.parse(e.verifiedAt));
/** Candidate text only; no sitemap submission, crawler permission or route activation. */
export function stageInstitutionalSearchPolicy(records,staged,{authorised=false,phase='closed',retiredRemovalEvidence}={}){
 if(authorised!==true||phase!==PHASE||!verifyStagedInstitutionalEvidence(records,staged))throw Error('Falta autorização explícita ou evidência das cinco páginas no candidato.');
 if(!verifiedRetirement(retiredRemovalEvidence))throw Error('Manter robots atual: falta prova revista de rastreio dos 28 HTTP 410 e remoção do índice após rastreio.');
 const searchBots=['Googlebot','Bingbot','OAI-SearchBot','Claude-SearchBot','PerplexityBot','DuckDuckBot','DuckAssistBot','Applebot'];
 const userFetch=['Google-InspectionTool','Claude-User','Perplexity-User','ChatGPT-User'];
 const blocked=['GPTBot','ClaudeBot','Google-Extended','Applebot-Extended','CCBot','*'];
 const rules=['Disallow: /',...INSTITUTIONAL_PATHS.map(p=>'Allow: '+p+'$'),'Allow: /sitemap.xml$'];
 const group=(bots)=>[...bots.map(x=>'User-agent: '+x),...rules,''];
 const robots=[...group(searchBots),...group(userFetch),...blocked.map(x=>'User-agent: '+x),'Disallow: /','','Sitemap: '+ORIGIN+'/sitemap.xml',''].join('\n');
 const sitemap=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',...INSTITUTIONAL_PATHS.map(path=>'  <url><loc>'+ORIGIN+path+'</loc></url>'),'</urlset>',''].join('\n');
 return {state:'staged-only',robots,sitemap,paths:[...INSTITUTIONAL_PATHS]};
}
