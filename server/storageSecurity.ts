// A pasta publicada e a base de dados são fronteiras de confiança distintas.
import { closeSync, constants, fchmodSync, fstatSync, lstatSync, mkdirSync, openSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import type { Config } from './config';

const inside = (parent: string, child: string) => {const r=relative(parent,child);return !r||!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep);};
// Resolve também ligações simbólicas em antecessores de um caminho ainda inexistente.
function canonical(path: string): string {
  const absolute=resolve(path);
  try {return realpathSync(absolute);} catch (e) {
    if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;
    // Uma ligação simbólica quebrada não pode ser tratada como diretório normal.
    try {if(lstatSync(absolute).isSymbolicLink())throw new Error('Uma pasta de armazenamento não pode ser uma ligação simbólica quebrada.');} catch(err){if((err as NodeJS.ErrnoException).code!=='ENOENT')throw err;}
    const parent=dirname(absolute);if(parent===absolute)throw e;
    return resolve(canonical(parent),relative(parent,absolute));
  }
}
export function assertPrivateStorage(cfg: Pick<Config,'dir'|'media'|'web'|'backupDir'|'database'|'mediaInDb'>) {
  const web=canonical(cfg.web), localPaths=[...(!cfg.database?[cfg.dir]:[]),...(!cfg.database||!cfg.mediaInDb?[cfg.media]:[]),...(cfg.backupDir?[cfg.backupDir]:[])];
  for(const name of localPaths){ const p=canonical(name);if(inside(web,p))throw new Error('Uma pasta privada de dados, ficheiros ou cópias está dentro da pasta publicada. Corrige a configuração antes de arrancar.');if(p===dirname(p)||p===canonical('.'))throw new Error('Usa uma pasta dedicada ao armazenamento, separada dos ficheiros da aplicação.');}
}
/** Permissões POSIX de menor privilégio, sem seguir um ficheiro simbólico. */
export function privateDir(dir: string){
  const path=resolve(dir);if(path===dirname(path)||path===resolve('.'))throw new Error('Usa uma pasta dedicada ao armazenamento.');
  mkdirSync(path,{recursive:true,mode:0o700});
  const fd=openSync(path,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try {const st=fstatSync(fd);if(!st.isDirectory()||(typeof process.getuid==='function'&&st.uid!==process.getuid()))throw new Error('Pasta de armazenamento inválida ou de outro proprietário.');fchmodSync(fd,0o700);}finally{closeSync(fd);}
  return path;
}
export function privateDatabaseFile(path:string){
  const validate=(name:string,create:boolean)=>{
    let fd:number;
    try{fd=openSync(name,constants.O_RDWR|constants.O_NOFOLLOW|constants.O_NONBLOCK|(create?constants.O_CREAT:0),0o600);}catch(e){if(!create&&(e as NodeJS.ErrnoException).code==='ENOENT')return;throw e;}
    try {const st=fstatSync(fd);if(!st.isFile()||st.nlink!==1||(typeof process.getuid==='function'&&st.uid!==process.getuid()))throw new Error('A base de dados e os seus ficheiros auxiliares devem ser ficheiros regulares exclusivos do processo.');fchmodSync(fd,0o600);}finally{closeSync(fd);}
  };
  // WAL/SHM/journal podem conter dados sensíveis; nunca criar, apagar ou seguir um auxiliar inesperado.
  for(const suffix of ['-wal','-shm','-journal'])validate(path+suffix,false);
  validate(path,true);
}
export function postgresConnection(cfg: Pick<Config,'database'|'databaseSsl'|'url'> & {production?:boolean}){
  let uri:URL;try{uri=new URL(cfg.database??'');}catch{throw new Error('DATABASE_URL inválido.');}
  if(!['postgres:','postgresql:'].includes(uri.protocol)||!uri.hostname)throw new Error('DATABASE_URL deve ser uma ligação PostgreSQL válida.');
  const loopback=['localhost','127.0.0.1','[::1]'].includes(uri.hostname.toLowerCase()), production=cfg.production??(/^https:/i.test(cfg.url)||process.env.NODE_ENV==='production');
  const mode=uri.searchParams.get('sslmode')?.toLowerCase(), tlsFlag=uri.searchParams.get('ssl')?.toLowerCase();
  if(production&&!loopback&&(!cfg.databaseSsl||['disable','allow','prefer','no-verify'].includes(mode??'')||['0','false','no'].includes(tlsFlag??'')))throw new Error('PostgreSQL remoto em produção exige TLS com verificação de certificado.');
  if(cfg.databaseSsl&&!loopback){
    // O pg dá precedência aos parâmetros da URL; fixa verify-full para impedir downgrade silencioso.
    uri.searchParams.delete('ssl');uri.searchParams.set('sslmode','verify-full');
    return {connectionString:uri.toString(),ssl:{rejectUnauthorized:true}};
  }
  if(production&&mode&&['allow','prefer','no-verify'].includes(mode))throw new Error('Modo TLS PostgreSQL inválido em produção.');
  return {connectionString:uri.toString()};
}
