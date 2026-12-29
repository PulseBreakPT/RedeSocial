import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {inspectOpenPrefixPhase} from './open-prefix-observations.mjs';
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  if(process.argv.length!==3||!/^--expected-landing-sha256=[a-f0-9]{64}$/.test(process.argv[2]))throw Error('Hash institucional esperado obrigatório.');
  const result=await inspectOpenPrefixPhase({expectedLandingSha256:process.argv[2].split('=')[1]});
  console.log(JSON.stringify(result));process.exitCode=result.verdict==='anonymous-observations-consistent'?0:1;
 }catch{console.error('Verificação da fase aberta não comprovada.');process.exitCode=1;}
}
