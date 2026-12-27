import {pathToFileURL} from 'node:url';

// Gera uma proposta local para revisão; não publica ficheiros nem altera DNS.
// O formato não comprova a proveniência do certificado: o operador confirma
// os valores na secção App signing key da Play Console da aplicação correta.
export function assetlinks(...fingerprints) {
  if(!fingerprints.length)throw new Error('Fornece pelo menos uma impressão SHA-256 de Play App Signing.');
  const valid=fingerprints.map(raw=>{
    if(typeof raw!=='string'||raw.length!==95||!/^([0-9a-f]{2}:){31}[0-9a-f]{2}$/i.test(raw))throw new Error('Impressão SHA-256 inválida: são necessários 32 octetos separados por dois-pontos.');
    const value=raw.toUpperCase();
    if(/^([0-9A-F]{2})(?::\1){31}$/.test(value))throw new Error('Não são aceites impressões digitais de preenchimento.');
    return value;
  });
  return [{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:'pt.lusorae.app',sha256_cert_fingerprints:[...new Set(valid)].sort()}}];
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const [source,...fingerprints]=process.argv.slice(2);
    if(source!=='--play-app-signing')throw new Error('Indica --play-app-signing e apenas as impressões oficiais de App signing key da Play Console; não uses certificados de upload ou debug.');
    console.log(JSON.stringify(assetlinks(...fingerprints),null,2));
  }catch(e){console.error(e.message);process.exitCode=2;}
}
