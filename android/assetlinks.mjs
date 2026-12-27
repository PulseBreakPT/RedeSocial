import {pathToFileURL} from 'node:url';

// Gera uma proposta local para revisão; não publica ficheiros nem altera DNS.
export function assetlinks(fingerprint) {
  if(typeof fingerprint!=='string'||!/^([0-9a-f]{2}:){31}[0-9a-f]{2}$/i.test(fingerprint)||/^00(?::00){31}$/.test(fingerprint))throw new Error('Fornece a impressão digital SHA-256 real do certificado de assinatura da app (32 octetos separados por dois-pontos).');
  return [{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:'pt.lusorae.app',sha256_cert_fingerprints:[fingerprint.toUpperCase()]}}];
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{if(process.argv.length!==3)throw new Error('Passa exatamente uma impressão digital de certificado.');console.log(JSON.stringify(assetlinks(process.argv[2]),null,2));}catch(e){console.error(e.message);process.exitCode=2;}
}
