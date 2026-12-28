// Instalar apenas como helper root revisto; não executar código de um checkout.
// A página anónima só acompanha uma release privada E pública validadas pelo publicador existente.
import { constants, lstatSync, readFileSync, realpathSync, openSync, writeFileSync, fchmodSync, fsyncSync, closeSync, renameSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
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
 let fd;try{fd=openSync(tmp,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o644);writeFileSync(fd,bytes);fchmodSync(fd,0o644);fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(tmp,path);}finally{if(fd!==undefined)closeSync(fd);try{unlinkSync(tmp);}catch{}}
}
export function syncLanding({source,target,state,verify}) {
 const version=consistentRelease(state); if(!version)throw Error('Release privada e demo ainda não foram ambas validadas');
 const before=readFileSync(target),candidate=readFileSync(source), expected=validateLanding(candidate);
 const changed=digest(before)!==expected;
 try{if(changed)replaceAtomic(target,candidate);if(!verify(expected))throw Error('Verificação HTTP da página pública falhou');return {version,changed,sha256:expected};}
 catch(e){if(changed)replaceAtomic(target,before);throw e;}
}
function privateRegular(path) {const s=lstatSync(path);if(!s.isFile()||s.uid!==0||s.nlink!==1||(s.mode&0o022)!==0)throw Error('Ficheiro de publicação não é regular ou protegido');}
function rootMain(){
 if(process.getuid?.()!==0)throw Error('Operação reservada ao administrador');
 const privateRelease=realpathSync('/opt/lusorae/current'),demoRelease=realpathSync('/var/www/lusorae-demo-releases/current');
 if(!/^\/opt\/lusorae\/releases\/[a-f0-9]{40}$/.test(privateRelease)||!/^\/var\/www\/lusorae-demo-releases\/[a-f0-9]{40}$/.test(demoRelease))throw Error('Release inesperada');
 const pm='/var/lib/lusorae-ops/release',dm='/var/lib/lusorae-ops/demo-release',source=join(privateRelease,'docs/seguranca/assets/lusorae-public-landing.html'),target='/var/www/lusorae-public/index.html';
 for(const p of [pm,dm,source,target])privateRegular(p);
 if(realpathSync(source)!==source||realpathSync(target)!==target)throw Error('Caminho de publicação inesperado');
 const root=dirname(target),st=lstatSync(root); if(!st.isDirectory()||st.uid!==0||(st.mode&0o022)!==0)throw Error('Diretório público não é protegido');
 const state={privateRelease,demoRelease,privateMarker:readFileSync(pm,'utf8'),demoMarker:readFileSync(dm,'utf8')};
 const get=(path,body=false)=>execFileSync('/usr/bin/curl',['--silent','--show-error','--proto','=https','--max-time','10',...(body?['--fail']:['--output','/dev/null','--write-out','%{http_code}']),'https://lusorae.pt'+path],{maxBuffer:128000});
 const verify=expected=>digest(get('/',true))===expected&&get('/entrar').toString()==='401'&&links.slice(1).every(p=>get(p).toString()==='200')&&get('/.well-known/assetlinks.json').toString()==='200';
 const result=syncLanding({source,target,state,verify}); console.log('Página pública validada',result.version,result.sha256,result.changed?'atualizada':'inalterada');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{rootMain();}catch(e){console.error('Página pública preservada:',e instanceof Error?e.message:'falha');process.exitCode=1;}}
