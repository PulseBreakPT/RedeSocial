// @vitest-environment node
import {afterEach,describe,expect,it} from 'vitest';
import {mkdtempSync,mkdirSync,rmSync,statSync,symlinkSync,linkSync,chmodSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {sqlite,disk} from './storage';
import {assertPrivateStorage,postgresConnection,privateDatabaseFile,privateDir} from './storageSecurity';
const dirs:string[]=[];const temp=()=>{const p=mkdtempSync(join(tmpdir(),'largo-storage-'));dirs.push(p);return p;};afterEach(()=>{for(const p of dirs.splice(0))rmSync(p,{recursive:true,force:true});});
describe('fronteira de armazenamento privado',()=>{
 it('impede base, media ou cópias dentro da raiz publicada, inclusive por ligação simbólica',()=>{const root=temp(),web=join(root,'web');mkdirSync(web);const cfg={dir:join(root,'data'),web,media:join(root,'media'),backupDir:undefined,database:undefined,mediaInDb:false};expect(()=>assertPrivateStorage(cfg)).not.toThrow();expect(()=>assertPrivateStorage({...cfg,dir:join(web,'db')})).toThrow(/publicada/);expect(()=>assertPrivateStorage({...cfg,media:join(web,'media')})).toThrow(/publicada/);const link=join(root,'alias');symlinkSync(web,link);expect(()=>assertPrivateStorage({...cfg,backupDir:join(link,'backup')})).toThrow(/publicada/);});
 it('mantém ficheiro SQLite e media com acesso apenas do proprietário; queries parametrizadas tratam entrada como dados',async()=>{const root=temp(),dir=join(root,'dados'),store=await sqlite(dir);try{const id="x'); DROP TABLE linhas;--";await store.save([{table:'users',id,json:JSON.stringify({id})}]);const read:string[]=[];await store.load((_,v)=>read.push(v.id));expect(read).toEqual([id]);expect(statSync(dir).mode&0o777).toBe(0o700);expect(statSync(join(dir,'rede.db')).mode&0o777).toBe(0o600);}finally{await store.close();}const path=join(root,'media'),f=disk(path);expect(await f.put('abc',Readable.from([Buffer.from('conteúdo')]),100)).toBe(Buffer.byteLength('conteúdo'));expect(statSync(path).mode&0o777).toBe(0o700);const all=await import('node:fs/promises').then(x=>x.readdir(path));expect(statSync(join(path,all[0]!)).mode&0o777).toBe(0o600);});
 it('recusa ficheiro de base ligado a outro local',async()=>{const root=temp(),dir=join(root,'db'),target=join(root,'outro');mkdirSync(dir);writeFileSync(target,'preserva');symlinkSync(target,join(dir,'rede.db'));await expect(sqlite(dir)).rejects.toThrow();});
 it('não segue ficheiros SQLite auxiliares ligados a outros locais, nem os cria ou apaga',()=>{
  const root=temp(),dir=join(root,'dados'),target=join(root,'fora'),db=join(dir,'rede.db');mkdirSync(dir);writeFileSync(target,'preserva',{mode:0o644});
  const wal=db+'-wal';symlinkSync(target,wal);expect(()=>privateDatabaseFile(db)).toThrow();expect(statSync(target).mode&0o777).toBe(0o644);rmSync(wal);
  const shm=db+'-shm';linkSync(target,shm);expect(()=>privateDatabaseFile(db)).toThrow(/exclusivos/);expect(statSync(target).mode&0o777).toBe(0o644);rmSync(shm);
  const journal=db+'-journal';writeFileSync(journal,'auxiliar',{mode:0o644});privateDatabaseFile(db);expect(statSync(journal).mode&0o777).toBe(0o600);expect(statSync(db).mode&0o777).toBe(0o600);expect(()=>statSync(wal)).toThrow();
 });
 it('não altera permissões de uma pasta apontada por ligação simbólica',()=>{const root=temp(),dir=join(root,'real'),alias=join(root,'alias');mkdirSync(dir,{mode:0o755});chmodSync(dir,0o755);symlinkSync(dir,alias);expect(()=>privateDir(alias)).toThrow();expect(statSync(dir).mode&0o777).toBe(0o755);});
 it('impede downgrade TLS remoto em produção e usa verify-full sem expor credenciais',()=>{const cfg={url:'https://largo.example',production:true,databaseSsl:true,database:'postgres://person:placeholder@db.example/app'};expect(postgresConnection(cfg).ssl).toEqual({rejectUnauthorized:true});expect(new URL(postgresConnection(cfg).connectionString).searchParams.get('sslmode')).toBe('verify-full');expect(()=>postgresConnection({...cfg,database:cfg.database+'?sslmode=disable'})).toThrow(/TLS/);expect(()=>postgresConnection({...cfg,databaseSsl:false})).toThrow(/TLS/);expect(()=>postgresConnection({...cfg,database:'postgres://person:placeholder@localhost/app',databaseSsl:false})).not.toThrow();});
});
