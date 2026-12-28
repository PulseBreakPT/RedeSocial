// Valida exclusivamente o candidato Lusorae RFC 9116; não publica nem envia mensagens.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DISCLOSURE_FILE='ops/security-disclosure/security.txt';
const EXPECTED=new Map([
  ['Contact','mailto:geral@lusorae.pt'],
  ['Canonical','https://lusorae.pt/.well-known/security.txt'],
  ['Preferred-Languages','pt-PT, en'],
]);
const invalid=()=>new Error('Candidato security.txt inválido ou desatualizado; não publicar.');
export function validateSecurityDisclosure(bytes,now=Date.now()){
  if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>8192||!Number.isFinite(now))throw invalid();
  // UTF-8 sem BOM, texto canónico NFC, sem caracteres de controlo à exceção de LF.
  let value;try{value=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{throw invalid();}
  if(value!==value.normalize('NFC')||/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ufeff]/u.test(value)||!value.endsWith('\n'))throw invalid();
  const fields=new Map();
  for(const line of value.split('\n')){
    if(!line||line.startsWith('#'))continue;
    const match=/^([A-Za-z-]+): (\S.*)$/.exec(line);
    if(!match||fields.has(match[1])||(!EXPECTED.has(match[1])&&match[1]!=='Expires'))throw invalid();
    fields.set(match[1],match[2]);
  }
  if(fields.size!==EXPECTED.size+1||[...EXPECTED].some(([name,expected])=>fields.get(name)!==expected))throw invalid();
  const expires=fields.get('Expires')??'',date=Date.parse(expires);
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(expires)||!Number.isFinite(date)||new Date(date).toISOString().replace('.000Z','Z')!==expires||date<=now||date-now>=365*86400000)throw invalid();
  return {expires,sha256:createHash('sha256').update(bytes).digest('hex')};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const result=validateSecurityDisclosure(readFileSync(DISCLOSURE_FILE));console.log(JSON.stringify(result));}
  catch{console.error('Candidato security.txt inválido ou desatualizado; não publicar.');process.exitCode=2;}
}
