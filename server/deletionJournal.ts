// Componente de recuperação: diário pseudonimizado independente de uma cópia da base.
// Não é ativado por este módulo. O operador tem de guardar a âncora autenticada e a chave fora da cópia.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readFileSync, realpathSync, unlinkSync, writeSync } from 'node:fs';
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
function journalPath(dir:string){
 const p=resolve(dir);if(p===dirname(p)||p===resolve('.')||realpathSync(p)!==p)throw fail();
 const st=lstatSync(p);if(!st.isDirectory()||st.mode%512!==448||(typeof process.getuid==='function'&&st.uid!==process.getuid()))throw fail();
 return join(p,'deletions.v1');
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
