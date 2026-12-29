// Expected phase is an operator-owned contract, NOT permission to change Nginx.
// Missing file preserves the historical private checks. Any other error stops.
import {lstatSync,readFileSync,realpathSync} from 'node:fs';
import {validateLanding} from './public-landing-contract.mjs';
import {dirname} from 'node:path';
import {PUBLIC_LEGAL_FILES} from './public-legal-files.mjs';
export const ENTRY_PHASE_PATH='/var/lib/lusorae-ops/entry-phase.json';
export const PUBLIC_LANDING_PATH='/var/www/lusorae-public/index.html';
const isSha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const keys=(o,expected)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===expected.slice().sort().join(',');
export function validateEntryPhase(v){
 if(keys(v,['version','phase'])&&v.version===1&&v.phase==='private-beta')return {phase:'private-beta'};
 if(!keys(v,['version','phase','legalSha256','dalSha256'])||v.version!==1||v.phase!=='open-review-prefix'||!isSha(v.dalSha256)||!keys(v.legalSha256,PUBLIC_LEGAL_FILES)||!PUBLIC_LEGAL_FILES.every(f=>isSha(v.legalSha256[f])))throw Error('Fase de entrada inválida; verificação suspensa.');
 return {phase:v.phase,dalSha256:v.dalSha256,legalSha256:{...v.legalSha256}};
}
const io={lstatSync,readFileSync,realpathSync};
function protectedBytes(path,fs,maximum,missingAllowed=false){
 let st;try{st=fs.lstatSync(path);}catch(e){if(missingAllowed&&e?.code==='ENOENT')return;throw Error('Não foi possível verificar ficheiro de fase/landing.');}
 const parent=fs.lstatSync(dirname(path));
 if(!parent.isDirectory()||parent.uid!==0||(parent.mode&0o022)!==0||fs.realpathSync(dirname(path))!==dirname(path))throw Error('Diretório de fase/landing não protegido.');
 if(!st.isFile()||st.uid!==0||st.nlink!==1||(st.mode&0o022)!==0||st.size<1||st.size>maximum||fs.realpathSync(path)!==path)throw Error('Ficheiro de fase/landing não protegido.');
 const bytes=fs.readFileSync(path);if(!Buffer.isBuffer(bytes)||bytes.length!==st.size)throw Error('Ficheiro de fase/landing alterado durante leitura.');
 return bytes;
}
export function readEntryPhase(fs=io){
 const bytes=protectedBytes(ENTRY_PHASE_PATH,fs,4096,true);
 if(bytes===undefined)return {phase:'private-beta'};
 let v;try{v=JSON.parse(bytes.toString('utf8'));}catch{throw Error('Fase de entrada inválida; verificação suspensa.');}
 return validateEntryPhase(v);
}
export function readOpenManifest(phase,fs=io){
 if(phase.phase!=='open-review-prefix')throw Error('Fase de abertura não selecionada.');
 const landingSha256=validateLanding(protectedBytes(PUBLIC_LANDING_PATH,fs,100000));
 return {landingSha256,dalSha256:phase.dalSha256,...Object.fromEntries(PUBLIC_LEGAL_FILES.map(f=>['legal:'+f,phase.legalSha256[f]]))};
}
