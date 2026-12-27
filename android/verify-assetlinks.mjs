import {pathToFileURL} from 'node:url';
import {assetlinks} from './assetlinks.mjs';

export const DAL_URL='https://lusorae.pt/.well-known/assetlinks.json';
const MAX_BYTES=32768;

// One public request only. Never follow redirects, send credentials or publish.
export async function verifyAssetlinks(fingerprints,fetcher=fetch){
  const expected=assetlinks(...fingerprints);
  const response=await fetcher(DAL_URL,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
  if(response.status!==200||response.redirected||response.url!==DAL_URL)throw Error('DAL: URL exato e HTTP 200 obrigatórios.');
  if(!/^application\/json(?:\s*;\s*charset\s*=\s*(?:"utf-8"|utf-8))?$/i.test(response.headers.get('content-type')??''))throw Error('DAL: Content-Type inválido.');
  for(const name of ['location','www-authenticate','set-cookie','set-cookie2'])if(response.headers.has(name))throw Error('DAL: cabeçalho de autenticação, estado ou redirecionamento inesperado.');
  const size=response.headers.get('content-length');
  if(size!==null&&(!/^\d+$/.test(size)||Number(size)>MAX_BYTES))throw Error('DAL: tamanho inválido.');
  if(!response.body)throw Error('DAL: resposta sem documento.');
  const reader=response.body.getReader(), chunks=[];let total=0;
  try {
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      total+=value.byteLength;
      if(total>MAX_BYTES){await reader.cancel();throw Error('DAL: documento demasiado grande.');}
      chunks.push(Buffer.from(value));
    }
  }finally{reader.releaseLock();}
  let raw;
  try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));JSON.parse(raw);}catch{throw Error('DAL: JSON inválido.');}
  // Require the generated, reviewed statement byte-for-byte apart from JSON
  // whitespace. Unlike JSON.parse comparison, this rejects duplicate object
  // properties that different parsers could interpret differently.
  const compact=raw.replace(/"(?:[^"\\]|\\.)*"|[ \t\r\n]+/g,token=>token.startsWith('"')?token:'');
  if(compact!==JSON.stringify(expected))throw Error('DAL: documento diferente da declaração aprovada.');
  return {url:DAL_URL,status:200,package:'pt.lusorae.app',certificateCount:expected[0].target.sha256_cert_fingerprints.length};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const [source,...fingerprints]=process.argv.slice(2);
    if(source!=='--play-app-signing')throw Error('Indica --play-app-signing e as impressões oficiais de assinatura Play.');
    console.log(JSON.stringify(await verifyAssetlinks(fingerprints)));
  }catch(e){console.error(e.message);process.exitCode=2;}
}
