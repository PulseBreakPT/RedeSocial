// Instalar apenas como helper root revisto; não executar código de um checkout.
// A página anónima só acompanha uma release privada E pública validadas pelo publicador existente.
import { constants, lstatSync, readFileSync, realpathSync, openSync, writeFileSync, fchmodSync, fsyncSync, closeSync, renameSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL,fileURLToPath } from 'node:url';
import {readEntryPhase} from './entry-phase.mjs';
const sha=/^[0-9a-f]{40}$/;
const links=['/entrar','/informacao-publica/termos.html','/informacao-publica/privacidade.html','/informacao-publica/seguranca-infantil.html','/informacao-publica/apagar-conta.html'];
const digest=b=>createHash('sha256').update(b).digest('hex');
export function consistentRelease({privateRelease,demoRelease,privateMarker,demoMarker}) {
 const p=privateRelease.split('/').at(-1),d=demoRelease.split('/').at(-1);
 return sha.test(p)&&p===d&&privateMarker.trim().split(/\s+/).at(-1)===p&&demoMarker.trim().split(/\s+/).at(-1)===p?p:undefined;
}
export function validateLanding(bytes) {
 if(!Buffer.isBuffer(bytes)||bytes.length<1024||bytes.length>100000)throw Error('HTML público fora do limite');
 const h=bytes.toString('utf8');
 if (!h.startsWith('<!doctype html>')||!/<meta name="robots" content="noindex,nofollow">/.test(h)||!/<link rel="canonical" href="https:\/\/lusorae\.pt\/">/.test(h)||!h.includes('reservado a pessoas autorizadas'))throw Error('Barreira ou identidade pública não reconhecida');
 if (/<\s*(?:script|form|iframe|img|source|object|embed|base|audio|video|foreignObject)\b|\s(?:on[a-z]+|src|srcset|action|http-equiv|xlink:href)\s*=|@import|url\(\s*[^#]|javascript:|data:|<\s*meta[^>]+http-equiv/i.test(h))throw Error('Recurso ativo ou externo no HTML público');
 const hrefs=[...h.matchAll(/\bhref\s*=\s*(['"])(.*?)\1/gi)].map(m=>m[2]);
 if([...h.matchAll(/\bhref\s*=/gi)].length!==hrefs.length||JSON.stringify(hrefs)!==JSON.stringify(['https://lusorae.pt/',...links])||[...h.matchAll(/<\s*link\b/gi)].length!==1)throw Error('Ligações públicas fora do conjunto permitido');
 return digest(bytes);
}
function replaceAtomic(path,bytes) {
 const tmp=join(dirname(path),'.landing-'+randomBytes(12).toString('hex'));
 let fd;try{fd=openSync(tmp,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o644);writeFileSync(fd,bytes);fchmodSync(fd,0o644);fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(tmp,path);syncDir(path);}finally{if(fd!==undefined)closeSync(fd);try{unlinkSync(tmp);}catch{}}
}
function syncDir(path){const fd=openSync(dirname(path),constants.O_RDONLY|constants.O_DIRECTORY);try{fsyncSync(fd);}finally{closeSync(fd);}}
// The operator must hold the same exclusive lock for sync and recovery.
// Journal stores ONLY the previous static landing bytes, never real data.
// It lives outside the public directory and is removed after success/rollback.
function journalParent(path){
 const parent=dirname(path),st=lstatSync(parent);
 if(!st.isDirectory()||st.uid!==process.getuid?.()||(st.mode&0o022)!==0||realpathSync(parent)!==parent)throw Error('Diretório de rollback não protegido.');
}
function removeJournal(journal){unlinkSync(journal);syncDir(journal);}
function armJournal(journal,target,before,candidateHash){
 journalParent(journal);
 if(before.length>100000)throw Error('Landing anterior fora do limite de rollback.');
 const record=Buffer.from(JSON.stringify({version:1,target:resolve(target),previous:before.toString('base64'),previousSha256:digest(before),candidateSha256:candidateHash}));
 const fd=openSync(journal,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{writeFileSync(fd,record);fchmodSync(fd,0o600);fsyncSync(fd);}finally{closeSync(fd);}
 syncDir(journal);
}
export function recoverLandingJournal({target,journal}){
 let st;try{st=lstatSync(journal);}catch(e){if(e?.code==='ENOENT')return false;throw e;}
 journalParent(journal);
 if(!st.isFile()||st.uid!==process.getuid?.()||st.nlink!==1||(st.mode&0o077)!==0||st.size<1||st.size>150000)throw Error('Rollback pendente não protegido.');
 let record;try{record=JSON.parse(readFileSync(journal,'utf8'));}catch{throw Error('Rollback pendente inválido; intervenção necessária.');}
 if(!record||Object.keys(record).sort().join(',')!=='candidateSha256,previous,previousSha256,target,version'||record.version!==1||record.target!==resolve(target)||typeof record.previous!=='string'||!/^[a-f0-9]{64}$/.test(record.previousSha256)||!/^[a-f0-9]{64}$/.test(record.candidateSha256))throw Error('Rollback pendente inválido; intervenção necessária.');
 const previous=Buffer.from(record.previous,'base64');
 if(previous.length>100000||previous.toString('base64')!==record.previous||digest(previous)!==record.previousSha256)throw Error('Rollback pendente incoerente.');
 const actual=digest(readFileSync(target));
 // Never replace a legitimate concurrent edit or unknown bytes.
 if(actual!==record.previousSha256&&actual!==record.candidateSha256)throw Error('Landing mudou fora da transação; rollback automático recusado.');
 if(actual!==record.previousSha256)replaceAtomic(target,previous);
 removeJournal(journal);return true;
}
export function syncLanding({source,target,state,verify,journal}) {
 if(journal)recoverLandingJournal({target,journal});
 const version=consistentRelease(state); if(!version)throw Error('Release privada e demo ainda não foram ambas validadas');
 const before=readFileSync(target),candidate=readFileSync(source), expected=validateLanding(candidate);
 const changed=digest(before)!==expected;
 if(changed&&journal)armJournal(journal,target,before,expected);
 try{if(changed)replaceAtomic(target,candidate);if(!verify(expected))throw Error('Verificação HTTP da página pública falhou');}
 catch(e){if(changed){if(journal)recoverLandingJournal({target,journal});else replaceAtomic(target,before);}throw e;}
 // Verification already succeeded. Cleanup errors still fail the command;
 // the durable record permits conservative recovery if it survives.
 if(changed&&journal)removeJournal(journal);
 return {version,changed,sha256:expected};
}
export function phaseVerifier(phase,verifyPrivate,verifyOpen){
 if(phase.phase==='private-beta')return verifyPrivate;
 if(phase.phase==='open-review-prefix')return verifyOpen;
 throw Error('Fase de verificação inválida.');
}
function privateRegular(path) {const s=lstatSync(path);if(!s.isFile()||s.uid!==0||s.nlink!==1||(s.mode&0o022)!==0)throw Error('Ficheiro de publicação não é regular ou protegido');}
export function assertInstalledRegular(target,fs={lstatSync,realpathSync}){
 const file=fs.lstatSync(target),root=dirname(target),dir=fs.lstatSync(root);
 if(!file.isFile()||file.uid!==0||file.nlink!==1||(file.mode&0o022)!==0||fs.realpathSync(target)!==target)throw Error('Caminho de publicação não protegido.');
 if(!dir.isDirectory()||dir.uid!==0||(dir.mode&0o022)!==0||fs.realpathSync(root)!==root)throw Error('Diretório público não protegido.');
}
export const assertLandingTarget=assertInstalledRegular;
export function recoverProtectedLanding({target,journal},{validate=assertLandingTarget,recover=recoverLandingJournal}={}){
 validate(target);return recover({target,journal});
}
export function invokeProtectedOpenChecker(checker,expected,{validate=assertInstalledRegular,execute=(path,sha)=>JSON.parse(execFileSync(process.execPath,[path,'--expected-landing-sha256='+sha],{encoding:'utf8',timeout:180000,maxBuffer:128000}))}={}){
 validate(checker);
 const result=execute(checker,expected);
 return result.phase==='open-review-prefix'&&result.verdict==='anonymous-observations-consistent';
}
function rootMain(){
 if(process.getuid?.()!==0)throw Error('Operação reservada ao administrador');
 const target='/var/www/lusorae-public/index.html',journal='/var/lib/lusorae-ops/landing-sync.rollback.json';
 if(process.argv.length===3&&process.argv[2]==='--recover-pending'){console.log(recoverProtectedLanding({target,journal})?'Rollback pendente restaurado.':'Sem rollback pendente.');return;}
 if(process.argv.length!==2)throw Error('Modo de sincronização inválido.');
 recoverProtectedLanding({target,journal});
 const privateRelease=realpathSync('/opt/lusorae/current'),demoRelease=realpathSync('/var/www/lusorae-demo-releases/current');
 if(!/^\/opt\/lusorae\/releases\/[a-f0-9]{40}$/.test(privateRelease)||!/^\/var\/www\/lusorae-demo-releases\/[a-f0-9]{40}$/.test(demoRelease))throw Error('Release inesperada');
 const pm='/var/lib/lusorae-ops/release',dm='/var/lib/lusorae-ops/demo-release',source=join(privateRelease,'docs/seguranca/assets/lusorae-public-landing.html');
 for(const p of [pm,dm,source,target])privateRegular(p);
 if(realpathSync(source)!==source||realpathSync(target)!==target)throw Error('Caminho de publicação inesperado');
 const state={privateRelease,demoRelease,privateMarker:readFileSync(pm,'utf8'),demoMarker:readFileSync(dm,'utf8')};
 const get=(path,body=false)=>execFileSync('/usr/bin/curl',['--silent','--show-error','--proto','=https','--max-time','10',...(body?['--fail']:['--output','/dev/null','--write-out','%{http_code}']),'https://lusorae.pt'+path],{maxBuffer:128000});
 const phase=readEntryPhase();
 const verifyPrivate=expected=>digest(get('/',true))===expected&&get('/entrar').toString()==='401'&&links.slice(1).every(p=>get(p).toString()==='200')&&get('/.well-known/assetlinks.json').toString()==='200';
 // Same atomic sync and rollback; the explicit new phase calls a separately
 // installed root-reviewed checker and verifies the exact candidate hash.
 const verify=phaseVerifier(phase,verifyPrivate,expected=>{
  const checker=fileURLToPath(new URL('./open-prefix-check.mjs',import.meta.url));
  return invokeProtectedOpenChecker(checker,expected);
 });
 const result=syncLanding({source,target,state,verify,journal}); console.log('Página pública validada',result.version,result.sha256,result.changed?'atualizada':'inalterada');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{rootMain();}catch(e){console.error('Página pública preservada:',e instanceof Error?e.message:'falha');process.exitCode=1;}}
