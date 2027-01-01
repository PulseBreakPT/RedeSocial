// O candidato em validação não pode gravar antes de receber a decisão do administrador.
// O marcador contém apenas o SHA aprovado; não é um segredo nem vem do checkout.
import { constants, openSync, fstatSync, readFileSync, closeSync } from 'node:fs';

export type ReleaseStage = {sha:string;path:string};
export function releaseActivated(stage:ReleaseStage,owner=0):boolean {
  if(!/^[a-f0-9]{40}$/.test(stage.sha))return false;
  let fd:number|undefined;
  try {
    fd=openSync(stage.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    const st=fstatSync(fd);
    if(!st.isFile()||st.uid!==owner||st.nlink!==1||(st.mode&0o022)!==0||st.size!==41)return false;
    return readFileSync(fd,'utf8')===stage.sha+'\n';
  }catch{return false;}finally{if(fd!==undefined)closeSync(fd);}
}
