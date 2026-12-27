// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile, stat, chmod, link, symlink, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createDb } from '../core/store';
import { createVault } from '../core/auth';
import { createUser } from '../core/people';
import type { Ctx } from '../core/ctx';
import { backupConfig, encryptedBackups, isPrivateBackupDirectory } from './backup';
const dirs:string[]=[];afterEach(async()=>{for(const path of dirs.splice(0))await rm(path,{recursive:true,force:true});});
async function setup(){const path=await mkdtemp(join(tmpdir(),'largo-backup-'));dirs.push(path);const db=createDb(),vault=createVault(),ctx:Ctx={db,me:'',now:Date.now(),env:{online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{}}};createUser(ctx,{id:'ana',handle:'ana',name:'Pessoa secreta',birth:'1990-01-01'});const dir=join(path,'private'),key='ab'.repeat(32),cfg=backupConfig(dir,key,[join(path,'web'),join(path,'media')])!;return{db,vault,dir,path,key,port:encryptedBackups(db,vault,cfg)};}
describe('cópias lógicas cifradas',()=>{
 it('guarda cifrado, metadados sem conteúdo, permite validar sem alterar os dados atuais',async()=>{const s=await setup(),b=await s.port.create();expect(await s.port.list()).toEqual([b]);const path=join(s.dir,`${b.id}.lgbak`),bytes=await readFile(path);expect(bytes.includes(Buffer.from('Pessoa secreta'))).toBe(false);expect((await stat(path)).mode&0o777).toBe(0o600);s.db.users.patch('ana',{name:'Alterada entretanto'});const checked=await s.port.verify(b.id);expect(checked.scope).toBe('base-de-dados-sem-media-nem-sessoes');expect(checked.rows).toBeGreaterThan(0);expect(s.db.users.get('ana')?.name).toBe('Alterada entretanto');expect(JSON.stringify(checked)).not.toContain('Pessoa secreta');});
 it('recusa cópias com permissões indevidas ou hard links, sem tocar na cópia',async()=>{const s=await setup(),b=await s.port.create(),path=join(s.dir,`${b.id}.lgbak`),before=await readFile(path);await chmod(path,0o644);await expect(s.port.verify(b.id)).rejects.toThrow(/inseguras/);await expect(s.port.list()).rejects.toThrow(/inseguras/);await chmod(path,0o600);const extra=join(s.path,'duplicado');await link(path,extra);await expect(s.port.verify(b.id)).rejects.toThrow(/inseguras/);await expect(s.port.create()).rejects.toThrow(/inseguras/);await rm(extra);expect(await s.port.verify(b.id)).toMatchObject({scope:'base-de-dados-sem-media-nem-sessoes'});expect(await readFile(path)).toEqual(before);});
 it('deteta corrupção, proíbe identificadores arbitrários, bloqueia pastas públicas e chaves inválidas',async()=>{const s=await setup(),b=await s.port.create(),path=join(s.dir,`${b.id}.lgbak`),bytes=await readFile(path);bytes[bytes.length-1]^=1;await writeFile(path,bytes);await expect(s.port.verify(b.id)).rejects.toThrow(/criptográfica/);await expect(s.port.verify('../publico')).rejects.toThrow(/inválido/);expect(backupConfig(join(s.path,'web','backups'),s.key,[join(s.path,'web')])).toBeUndefined();expect(backupConfig('/',s.key,[join(s.path,'web')])).toBeUndefined();expect(backupConfig(s.dir,'x',[join(s.path,'web')])).toBeUndefined();});

 it('recusa pasta de outro proprietário e diretório com acesso de grupo ou falso tipo',()=>{
  const entry={isDirectory:()=>true,mode:0o40700,uid:123};
  expect(isPrivateBackupDirectory(entry,123)).toBe(true);
  expect(isPrivateBackupDirectory(entry,456)).toBe(false);
  expect(isPrivateBackupDirectory({...entry,mode:0o40710},123)).toBe(false);
  expect(isPrivateBackupDirectory({...entry,isDirectory:()=>false},123)).toBe(false);
 });
 it('não ignora entradas que imitam cópias privadas por ligação simbólica ou diretório',async()=>{
  const s=await setup(),b=await s.port.create(),id='1800000000000-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',fake=join(s.dir,`${id}.lgbak`);
  const original=join(s.dir,`${b.id}.lgbak`);await symlink(original,fake);
  await expect(s.port.list()).rejects.toThrow(/tipo inseguro/);await expect(s.port.create()).rejects.toThrow(/tipo inseguro/);
  await expect(s.port.verify(id)).rejects.toThrow();await rm(fake);await mkdir(fake,{mode:0o700});
  await expect(s.port.list()).rejects.toThrow(/tipo inseguro/);await rm(fake,{recursive:true});
  expect(await s.port.list()).toEqual([b]);expect((await s.port.verify(b.id)).rows).toBeGreaterThan(0);
 });
 it('recusa diretório de cópias com permissões alargadas ou redirecionado',async()=>{
  const s=await setup(),b=await s.port.create();await chmod(s.dir,0o750);
  await expect(s.port.list()).rejects.toThrow(/não é privada/);await expect(s.port.create()).rejects.toThrow(/não é privada/);await chmod(s.dir,0o700);
  const link=join(s.path,'redirecionado');await symlink(s.dir,link);
  const other=encryptedBackups(s.db,s.vault,backupConfig(link,s.key,[join(s.path,'web')])!);
  await expect(other.list()).rejects.toThrow(/não é privada/);expect(await s.port.list()).toEqual([b]);
 });
});
