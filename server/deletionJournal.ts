// Componente de recuperação: diário pseudonimizado independente de uma cópia da base.
// Quem o liga à aplicação é server/apagados.ts, e só com a configuração privada do operador. O operador tem de guardar a âncora autenticada e a chave fora da cópia.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, ftruncateSync, lstatSync, openSync, readFileSync, realpathSync, unlinkSync, writeSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export type DeletionAnchor = { count: number; last: string };
const LIMIT=16*1024*1024, HEX=/^[0-9a-f]{64}$/;
const fail=()=>new Error('Diário de eliminações inválido ou incompleto; recuperação bloqueada.');
const mac=(key:Buffer,...values:string[])=>createHmac('sha256',key).update(values.join('\0')).digest('hex');
function checkKey(key:Buffer){if(!Buffer.isBuffer(key)||key.length!==32)throw fail();}
function safeEqual(a:string,b:string){return HEX.test(a)&&HEX.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));}
function token(key:Buffer,id:string){if(typeof id!=='string'||!id||id.length>256||id.includes('\0'))throw fail();return mac(key,'lusorae-deletion-token-v1',id);}
function initial(key:Buffer):DeletionAnchor{return {count:0,last:mac(key,'lusorae-deletion-genesis-v1')};}
function sameAnchor(a:DeletionAnchor,b:DeletionAnchor){return b&&Number.isSafeInteger(b.count)&&b.count>=0&&a.count===b.count&&safeEqual(a.last,b.last);}
function journalPath(dir:string,name='deletions.v1'){
 const p=resolve(dir);if(p===dirname(p)||p===resolve('.')||realpathSync(p)!==p)throw fail();
 const st=lstatSync(p);if(!st.isDirectory()||st.mode%512!==448||(typeof process.getuid==='function'&&st.uid!==process.getuid()))throw fail();
 return join(p,name);
}
function regular(fd:number){
 const st=fstatSync(fd);if(!st.isFile()||st.nlink!==1||st.mode%512!==384||st.size>LIMIT||(typeof process.getuid==='function'&&st.uid!==process.getuid()))throw fail();
 return st;
}
function verify(fd:number,key:Buffer){
 const st=regular(fd),raw=readFileSync(fd);if(raw.length!==st.size||raw.length>LIMIT)throw fail();
 const a=initial(key),tokens=new Set<string>(),value=raw.toString('utf8');
 if(value&&!value.endsWith('\n'))throw fail();
 for(const line of value.split('\n').slice(0,-1)){
  const [stamp,t,signature,extra]=line.split(' ');if(extra!==undefined||!stamp||!/^(0|[1-9]\d{0,15})$/.test(stamp)||!Number.isSafeInteger(Number(stamp))||!t||!HEX.test(t)||!signature||tokens.has(t))throw fail();
  const want=mac(key,'lusorae-deletion-record-v1',a.last,stamp,t);if(!safeEqual(want,signature))throw fail();
  tokens.add(t);a.count++;a.last=signature;
 }
 return {anchor:a,tokens,size:raw.length};
}
function locked<T>(path:string,fn:()=>T):T{
 const lock=path+'.lock',fd=openSync(lock,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{return fn();}finally{closeSync(fd);unlinkSync(lock);}
}
/** Inicialização explícita e irrepetível; nunca criar automaticamente um diário perdido. */
export function initializeDeletionJournal(dir:string,key:Buffer):DeletionAnchor{
 checkKey(key);const path=journalPath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{regular(fd);fsyncSync(fd);}finally{closeSync(fd);}
 const parent=openSync(dirname(path),constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
 try{fsyncSync(parent);}finally{closeSync(parent);}
 return initial(key);});
}
/** Uma âncora antiga não autoriza acrescentar a um diário truncado. Repetir a mesma identidade é idempotente. */
export function appendDeletion(dir:string,key:Buffer,expected:DeletionAnchor,id:string,at:number):DeletionAnchor{
 checkKey(key);if(!Number.isSafeInteger(at)||at<0)throw fail();const path=journalPath(dir),t=token(key,id);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDWR|constants.O_APPEND|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const {anchor,tokens,size}=verify(fd,key);if(!sameAnchor(anchor,expected))throw fail();if(tokens.has(t))return anchor;
  const stamp=String(at),last=mac(key,'lusorae-deletion-record-v1',anchor.last,stamp,t),line=Buffer.from(stamp+' '+t+' '+last+'\n');
  if(size+line.length>LIMIT)throw fail();let written=0;while(written<line.length){const n=writeSync(fd,line,written,line.length-written,null);if(n<=0)throw fail();written+=n;}fsyncSync(fd);
  return {count:anchor.count+1,last};
 }finally{closeSync(fd);}});
}
/** Apenas seleção em memória. Não escreve na base. Só permite recuperação com âncora independente atual. */
export function selectDeletedAccounts(dir:string,key:Buffer,expected:DeletionAnchor,restoredIds:readonly string[]):string[]{
 checkKey(key);const path=journalPath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{const {anchor,tokens}=verify(fd,key);if(!sameAnchor(anchor,expected))throw fail();return [...new Set(restoredIds)].filter(id=>tokens.has(token(key,id)));}finally{closeSync(fd);}});
}


// Protocolo v2: intenção e confirmação são factos diferentes. Nunca interpretar uma intenção como sucesso.
// A confirmação cabe a quem tem prova de durabilidade e limpeza: server/apagados.ts.
type Phase='P'|'C';
type PhaseState={prepared:number;confirmed?:number};
const lifecycleInitial=(key:Buffer):DeletionAnchor=>({count:0,last:mac(key,'lusorae-erasure-lifecycle-genesis-v2')});
const lifecyclePath=(dir:string)=>journalPath(dir,'erasure.v2');
function lifecycleToken(key:Buffer,id:string){if(typeof id!=='string'||!id||id.length>256||id.includes('\0'))throw fail();return mac(key,'lusorae-erasure-lifecycle-token-v2',id);}
function phaseSignature(key:Buffer,last:string,phase:Phase,stamp:string,t:string){
 return mac(key,'lusorae-erasure-lifecycle-record-v2',last,phase,stamp,t);
}
function advance(states:Map<string,PhaseState>,phase:Phase,t:string,at:number){
 const current=states.get(t);
 if(phase==='P'){if(current)throw fail();states.set(t,{prepared:at});}
 else{if(!current||current.confirmed!==undefined||at<current.prepared)throw fail();current.confirmed=at;}
}
function verifyLifecycle(fd:number,key:Buffer,checkpoint?:DeletionAnchor){
 const st=regular(fd),raw=readFileSync(fd);if(raw.length!==st.size||raw.length>LIMIT)throw fail();
 return {...verifyText(raw.toString('utf8'),key,checkpoint),size:raw.length};
}
function verifyText(value:string,key:Buffer,checkpoint?:DeletionAnchor){
 const anchor=lifecycleInitial(key),states=new Map<string,PhaseState>();
 let checkpointMatches=checkpoint===undefined||sameAnchor(anchor,checkpoint),firstAfter:Phase|undefined;
 if(value&&!value.endsWith('\n'))throw fail();
 for(const line of value.split('\n').slice(0,-1)){
  const [phase,stamp,t,signature,extra]=line.split(' ');
  if(extra!==undefined||(phase!=='P'&&phase!=='C')||!stamp||!/^(0|[1-9]\d{0,15})$/.test(stamp)||!Number.isSafeInteger(Number(stamp))||!t||!HEX.test(t)||!signature)throw fail();
  if(!safeEqual(phaseSignature(key,anchor.last,phase,stamp,t),signature))throw fail();
  advance(states,phase,t,Number(stamp));anchor.count++;anchor.last=signature;
  if(checkpoint){if(anchor.count===checkpoint.count)checkpointMatches=sameAnchor(anchor,checkpoint);
   if(anchor.count===checkpoint.count+1)firstAfter=phase;}
 }
 return {anchor,states,checkpointMatches,firstAfter};
}
export function initializeErasureLifecycle(dir:string,key:Buffer):DeletionAnchor{
 checkKey(key);const path=lifecyclePath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{regular(fd);fsyncSync(fd);}finally{closeSync(fd);}
 const parent=openSync(dirname(path),constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
 try{fsyncSync(parent);}finally{closeSync(parent);}
 return lifecycleInitial(key);});
}
function lifecycleAppend(dir:string,key:Buffer,expected:DeletionAnchor,id:string,at:number,phase:Phase){
 checkKey(key);if(!Number.isSafeInteger(at)||at<0)throw fail();const path=lifecyclePath(dir),t=lifecycleToken(key,id);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDWR|constants.O_APPEND|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const {anchor,states,size}=verifyLifecycle(fd,key);if(!sameAnchor(anchor,expected))throw fail();
  const current=states.get(t);
  if(current&&(phase==='P'||current.confirmed!==undefined))return anchor;
  advance(states,phase,t,at);
  const stamp=String(at),last=phaseSignature(key,anchor.last,phase,stamp,t),line=Buffer.from(phase+' '+stamp+' '+t+' '+last+'\n');
  if(size+line.length>LIMIT)throw fail();let written=0;while(written<line.length){const n=writeSync(fd,line,written,line.length-written,null);if(n<=0)throw fail();written+=n;}fsyncSync(fd);
  return {count:anchor.count+1,last};
 }finally{closeSync(fd);}});
}
export const prepareErasure=(dir:string,key:Buffer,expected:DeletionAnchor,id:string,at:number)=>lifecycleAppend(dir,key,expected,id,at,'P');
/** Chamar só após prova de que a eliminação autorizada foi duravelmente concluída. A função não verifica a BD. */
export const confirmErasure=(dir:string,key:Buffer,expected:DeletionAnchor,id:string,at:number)=>lifecycleAppend(dir,key,expected,id,at,'C');
export type ErasureRecoveryPlan={readyForReplay:false;pendingCount:number;pendingInBackup:string[]}|{readyForReplay:true;confirmedInBackup:string[]};
/** Não devolve IDs para replay se existir qualquer intenção incerta, mesmo se não constar dos utilizadores restaurados. */
export function planErasureRecovery(dir:string,key:Buffer,expected:DeletionAnchor,restoredIds:readonly string[]):ErasureRecoveryPlan{
 checkKey(key);const path=lifecyclePath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const {anchor,states}=verifyLifecycle(fd,key);if(!sameAnchor(anchor,expected))throw fail();
  let pendingCount=0;for(const state of states.values())if(state.confirmed===undefined)pendingCount++;
  const ids=[...new Set(restoredIds)].map(id=>({id,state:states.get(lifecycleToken(key,id))}));
  if(pendingCount)return {readyForReplay:false,pendingCount,pendingInBackup:ids.filter(x=>x.state&&x.state.confirmed===undefined).map(x=>x.id)};
  return {readyForReplay:true,confirmedInBackup:ids.filter(x=>x.state?.confirmed!==undefined).map(x=>x.id)};
 }finally{closeSync(fd);}});
}


// Read-only diagnosis of the crash window between fsync on the journal and
// publication of its independent anchor. The diagnosis must NOT advance it,
// approve deletion, free a stale lock, or permit replay.
export type ErasureAnchorDiagnosis =
 | { state:'coincide';pendingCount:number }
 | { state:'adiantado';unanchoredCount:number;pendingCount:number;singlePhase?:'preparacao'|'confirmacao' };
export function diagnoseErasureAnchor(dir:string,key:Buffer,expected:DeletionAnchor):ErasureAnchorDiagnosis {
 checkKey(key);
 if(!expected||!Number.isSafeInteger(expected.count)||expected.count<0||!HEX.test(expected.last))throw fail();
 const path=lifecyclePath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const {anchor,states,checkpointMatches,firstAfter}=verifyLifecycle(fd,key,expected);
  // A valid suffix is insufficient if the authenticated independent prefix is absent.
  if(!checkpointMatches||anchor.count<expected.count)throw fail();
  let pendingCount=0;for(const state of states.values())if(state.confirmed===undefined)pendingCount++;
  const unanchoredCount=anchor.count-expected.count;
  if(!unanchoredCount)return {state:'coincide',pendingCount};
  return {state:'adiantado',unanchoredCount,pendingCount,...(unanchoredCount===1&&firstAfter?{singlePhase:firstAfter==='P'?'preparacao':'confirmacao'}:{})};
 }finally{closeSync(fd);}});
}
/** A âncora que corresponde ao diário inteiro. Usar só depois de `diagnoseErasureAnchor` provar que a âncora guardada é um começo autêntico deste diário. */
export function currentErasureAnchor(dir:string,key:Buffer):DeletionAnchor{
 checkKey(key);const path=lifecyclePath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{return verifyLifecycle(fd,key).anchor;}finally{closeSync(fd);}});
}
/** Das contas indicadas, quais têm eliminação confirmada e quais só têm a intenção. Não escreve e não decide o que fazer a umas nem a outras. */
export function erasureStates(dir:string,key:Buffer,expected:DeletionAnchor,ids:readonly string[]):{confirmed:string[];pending:string[]}{
 checkKey(key);const path=lifecyclePath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const {anchor,states}=verifyLifecycle(fd,key);if(!sameAnchor(anchor,expected))throw fail();
  const known=[...new Set(ids)].map(id=>({id,state:states.get(lifecycleToken(key,id))})).filter(k=>k.state);
  return {confirmed:known.filter(k=>k.state!.confirmed!==undefined).map(k=>k.id),pending:known.filter(k=>k.state!.confirmed===undefined).map(k=>k.id)};
 }finally{closeSync(fd);}});
}
/** Uma queda a meio de uma escrita pode deixar a última linha incompleta. Essa linha nunca foi aceite por ninguém: tira-se,
 * mas só se tudo o que está antes for autêntico e incluir a âncora. Qualquer outra diferença continua a impedir o arranque. */
export function dropTornErasureTail(dir:string,key:Buffer,expected:DeletionAnchor):boolean{
 checkKey(key);const path=lifecyclePath(dir);
 return locked(path,()=>{const fd=openSync(path,constants.O_RDWR|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const st=regular(fd),raw=readFileSync(fd);if(raw.length!==st.size||raw.length>LIMIT)throw fail();
  const whole=raw.lastIndexOf(10)+1;if(whole===raw.length)return false;
  const good=verifyText(raw.subarray(0,whole).toString('utf8'),key,expected);if(!good.checkpointMatches)throw fail();
  ftruncateSync(fd,whole);fsyncSync(fd);return true;
 }finally{closeSync(fd);}});
}
