// Cópia lógica da base de dados, cifrada no servidor com AES-256-GCM. Não inclui binários de media nem sessões válidas.
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { constants, type Stats } from 'node:fs';
import { mkdir, open, readdir, rename, rm, stat } from 'node:fs/promises';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';
import { createVault, type Vault } from '../core/auth';
import type { BackupInfo, BackupPort } from '../core/backup';
import { Fault } from '../core/schema';
import { createDb, tableOf, type Db } from '../core/store';

const MAGIC=Buffer.from('LARGO-BACKUP-01\n'), LIMIT=64*1024*1024, MAX_FILES=20, KEEP=30*24*60*60*1000, ID=/^(\d{13})-[a-f0-9-]{36}$/;
const WHITELIST_VAULT=['creds','passkeys','kv'] as const;
const info=(id:string,bytes:number):BackupInfo=>({id,created:Number(ID.exec(id)?.[1]),bytes});
const safe=(message:string)=>new Fault(message,'conflito');
// Uma cópia com permissões alteradas ou hard link não constitui um artefacto privado verificável.
function assertPrivateBackup(st:Stats) { if(!st.isFile()||st.nlink!==1||(st.mode&0o077)!==0||(typeof process.getuid==='function'&&st.uid!==process.getuid()))throw safe('Cópia com permissões, propriedade ou ligações inseguras. O operador deve corrigi-la.'); }
// A pasta tem de ser privada do processo que cria as cópias, não só ter bits de modo restritos.
export function isPrivateBackupDirectory(st:Pick<Stats,'isDirectory'|'mode'|'uid'>,uid=process.getuid?.()) { return st.isDirectory() && (st.mode&0o077)===0 && (uid===undefined || st.uid===uid); }
const inside=(a:string,b:string)=>{const r=relative(a,b);return !r||!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep);};
const overlaps=(a:string,b:string)=>inside(a,b)||inside(b,a);
/** Recusa caminhos dentro da pasta pública/media e a sua própria raiz, inclusive por ligação simbólica. */
export function backupConfig(dir:string|undefined,key:string|undefined,blocked:string[]){
  if(!dir||!key||!/^[a-f0-9]{64}$/i.test(key))return undefined;
  const path=resolve(dir), sections=blocked.map(v=>resolve(v));if(sections.some(p=>overlaps(p,path)))return undefined;
  return {dir:path,key:Buffer.from(key,'hex'),blocked:sections};
}
export function encryptedBackups(db:Db,vault:Vault,cfg:NonNullable<ReturnType<typeof backupConfig>>):BackupPort {
  let busy=false;
  const ensure=async()=>{await mkdir(cfg.dir,{recursive:true,mode:0o700});const {realpath}=await import('node:fs/promises');const real=await realpath(cfg.dir), blocked=await Promise.all(cfg.blocked.map(async(p)=>realpath(p).catch(()=>p)));if(real!==cfg.dir||blocked.some(p=>overlaps(p,real))||!isPrivateBackupDirectory(await stat(real)))throw safe('A pasta de cópias não é privada (é necessário acesso apenas pelo proprietário).');};
  const rows=()=>Object.fromEntries([...Object.values(db).map(t=>[t.name,t.all()] as const),...WHITELIST_VAULT.map(k=>[vault[k].name,vault[k].all()] as const)]);
  const exclusive=async <T>(fn:()=>Promise<T>):Promise<T>=>{if(busy)throw safe('Já está a decorrer uma operação de cópia.');busy=true;try{return await fn();}catch(e){if(e instanceof Fault)throw e;throw safe('A operação de cópia falhou. Consulta o operador do servidor.');}finally{busy=false;}};
  const list=async()=>{await ensure();const names=await readdir(cfg.dir,{withFileTypes:true}), result:BackupInfo[]=[];for(const f of names)if(f.name.endsWith('.lgbak')&&ID.test(f.name.slice(0,-6))){if(!f.isFile())throw safe('Entrada de cópia com tipo inseguro. O operador deve revê-la.');const id=f.name.slice(0,-6),fh=await open(join(cfg.dir,f.name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);try{const st=await fh.stat();assertPrivateBackup(st);result.push(info(id,st.size));}finally{await fh.close();}}return result.sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id));};
  return {list:()=>exclusive(list), create:()=>exclusive(async()=>{
    const entries=await list(), old=entries.filter(k=>k.created<Date.now()-KEEP);if(entries.length-old.length>=MAX_FILES)throw safe(`Limite de ${MAX_FILES} cópias locais. O operador deve gerir a conservação fora da API.`);
    // Todas as linhas são copiadas em memória de forma síncrona; o motor tem um único processo proprietário.
    const id=`${Date.now()}-${randomUUID()}`, data=Buffer.from(JSON.stringify({version:1,id,tables:rows()}));if(data.length>LIMIT)throw safe('A base ultrapassa o limite de cópia lógica de 64 MiB. Usa as ferramentas do operador.');
    const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',cfg.key,iv);cipher.setAAD(MAGIC);const crypt=Buffer.concat([cipher.update(data),cipher.final()]);data.fill(0);
    const path=join(cfg.dir,`${id}.lgbak`), temp=`${path}.tmp`, fh=await open(temp,'wx',0o600);try{const file=Buffer.concat([MAGIC,iv,cipher.getAuthTag(),crypt]);await fh.writeFile(file);await fh.sync();await fh.close();await rename(temp,path);const dh=await open(cfg.dir,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);try{if(!isPrivateBackupDirectory(await dh.stat()))throw safe('A pasta de cópias mudou durante a gravação.');await dh.sync();}finally{await dh.close();}}catch(e){await fh.close().catch(()=>{});await rm(temp,{force:true}).catch(()=>{});throw e;}
    // Só depois de haver uma cópia nova guardada é que saem as que têm mais de 30 dias.
    for(const k of old)await rm(join(cfg.dir,`${k.id}.lgbak`),{force:true});
    return info(id,data.length+MAGIC.length+28);
  }), verify:(id)=>exclusive(async()=>{
    await ensure();if(!ID.test(id))throw safe('Identificador de cópia inválido.');const fh=await open(join(cfg.dir,`${id}.lgbak`),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);let encrypted:Buffer;try{const st=await fh.stat();assertPrivateBackup(st);if(st.size>LIMIT+MAGIC.length+28||st.size<=MAGIC.length+28)throw safe('Tamanho de cópia inválido.');encrypted=await fh.readFile();}finally{await fh.close();}
    if(!encrypted.subarray(0,MAGIC.length).equals(MAGIC))throw safe('Formato de cópia inválido.');const iv=encrypted.subarray(MAGIC.length,MAGIC.length+12), tag=encrypted.subarray(MAGIC.length+12,MAGIC.length+28), decipher=createDecipheriv('aes-256-gcm',cfg.key,iv);decipher.setAAD(MAGIC);decipher.setAuthTag(tag);
    let clear:Buffer;try{clear=Buffer.concat([decipher.update(encrypted.subarray(MAGIC.length+28)),decipher.final()]);}catch{throw safe('A autenticação criptográfica falhou: chave errada ou ficheiro alterado.');}
    let snapshot:unknown;try{snapshot=JSON.parse(clear.toString('utf8'));}finally{clear.fill(0);}const s=snapshot as {version:number;id:string;tables:Record<string,{id:string}[]>};if(!s||s.version!==1||s.id!==id||!s.tables||typeof s.tables!=='object'||Array.isArray(s.tables))throw safe('A estrutura da cópia é inválida.');
    // Simula o carregamento numa base isolada. NUNCA escreve na base ativa.
    const scratch=createDb(), v=createVault(), expected=new Set([...Object.values(scratch).map(t=>t.name),...WHITELIST_VAULT.map(k=>v[k].name)]);if(Object.keys(s.tables).length!==expected.size)throw safe('A cópia tem tabelas em falta ou incompatíveis.');let n=0;
    for(const [name,data] of Object.entries(s.tables)){if(!expected.has(name)||!Array.isArray(data))throw safe('Tabela incompatível na cópia.');const table=name.startsWith('s_')?v[name.slice(2) as typeof WHITELIST_VAULT[number]]:tableOf(scratch,name);if(!table)throw safe('Tabela inválida.');const seen=new Set<string>();for(const row of data){if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id))throw safe('Identificadores inválidos na cópia.');seen.add(row.id);table.load(row as never);n++;}}
    return {...info(id,encrypted.length),rows:n,tables:expected.size,checked:Date.now(),scope:'base-de-dados-sem-media-nem-sessoes'};
  })};
}
