// Optional only for a separately approved public-entry phase. No new endpoint.
import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {digest,sessionValid,type Vault} from '../core/auth';
import type {Config} from './config';
import {validateLanding} from '../scripts/public-landing-contract.mjs';
const PUBLISHED='/var/www/lusorae-public/index.html';
const LIMIT=100_000;
export function publicRootConfig(cfg:Config,origin:string){
 const path=cfg.publicRootLanding;if(path===undefined)return;
 if(!isAbsolute(path)||!path.endsWith('.html')||path.includes('\u0000'))throw Error('Caminho da página pública inválido.');
 if(cfg.production&&(path!==PUBLISHED||origin!=='https://lusorae.pt'||!['127.0.0.1','::1'].includes(cfg.bindHost??'')||!cfg.trustProxy||!cfg.limits))throw Error('A entrada pública exige a configuração de publicação aprovada.');
 return path;
}
/** Read the same atomically published file as the former proxy. No URL or user input. */
export async function publishedLanding(path:string,production:boolean):Promise<Buffer>{
 const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const st=await file.stat();
  if(!st.isFile()||st.nlink!==1||(st.mode&0o022)!==0||(production&&st.uid!==0)||st.size<1024||st.size>LIMIT)throw Error('Página pública indisponível.');
  const bytes=Buffer.alloc(st.size);let position=0;
  while(position<bytes.length){const {bytesRead}=await file.read(bytes,position,bytes.length-position,position);if(!bytesRead)throw Error('Página pública indisponível.');position+=bytesRead;}
  // Refuse a non-atomic in-place mutation instead of mixing partial HTML.
  const after=await file.stat();if(after.size!==st.size||after.mtimeMs!==st.mtimeMs)throw Error('Página pública indisponível.');
  validateLanding(bytes);return bytes;
 }finally{await file.close();}
}
/** Same token format/digest/expiry as sessionOf, but no session writes from GET/HEAD. */
export async function rootSession(vault:Vault,token:string|undefined,eligible:(user:string)=>boolean,now=()=>Date.now()){
 if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))return false;
 const s=vault.sessions.get(await digest(token));
 return !!s&&sessionValid(s,now())&&eligible(s.user);
}
export const LANDING_CSP="default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'; worker-src 'none'; object-src 'none'";
