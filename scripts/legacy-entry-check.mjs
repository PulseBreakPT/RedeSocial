// Installed root-reviewed candidate; never run against the live origin in CI.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readEntryPhase} from './entry-phase.mjs';
import {inspectOpenPrefixPhase} from './open-prefix-observations.mjs';
export async function legacyEntryCheck(args,{read=readEntryPhase,inspect=inspectOpenPrefixPhase}={}){
 if(args.length!==1||!['--phase','--check-open'].includes(args[0]))throw Error('Modo de verificação desconhecido.');
 const phase=read();
 if(args[0]==='--phase'){
  if(!['private-beta','open-review-prefix'].includes(phase.phase))throw Error('Fase desconhecida.');
  return {code:0,output:phase.phase};
 }
 // A changed/missing marker must not silently substitute the private probe.
 if(phase.phase!=='open-review-prefix')throw Error('Fase aberta não confirmada.');
 const result=await inspect({phase});
 return {code:result.verdict==='anonymous-observations-consistent'?0:1,output:JSON.stringify(result)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const r=await legacyEntryCheck(process.argv.slice(2));console.log(r.output);process.exitCode=r.code;}
 catch{console.error('Verificação de entrada não comprovada.');process.exitCode=1;}
}
