// @vitest-environment node
import {afterEach,describe,expect,it} from 'vitest';
import {mkdtempSync,mkdirSync,rmSync,statSync,symlinkSync,linkSync,chmodSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import pg from 'pg';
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

 it('recusa destinos PostgreSQL contraditórios antes de o driver poder abrir uma ligação',()=>{
  const cfg={url:'https://largo.example',production:true,databaseSsl:false,database:'postgres://person:placeholder@localhost/app'};
  // Construir um Client só analisa a configuração: não se chama connect().
  // Demonstra que o parser real do pacote altera o destino e pode desativar TLS.
  const ambiguous=cfg.database+'?host=remote.example&sslmode=disable';
  const client=new pg.Client({connectionString:ambiguous});
  expect(client.host).toBe('remote.example');expect(client.ssl).toBe(false);
  for(const query of ['host=remote.example','%68ost=remote.example','hostaddr=198.51.100.1','port=5433','user=other','password=placeholder','database=other','dbname=other','sslmode=verify-full&sslmode=disable','ssl=true&ssl=false']){
    expect(()=>postgresConnection({...cfg,database:cfg.database+'?'+query}),query).toThrow(/DATABASE_URL/);
  }
  expect(()=>postgresConnection({...cfg,database:'postgres://person:placeholder@localhost/'})).toThrow(/DATABASE_URL/);
  expect(()=>postgresConnection({...cfg,database:'postgres://localhost/app'})).toThrow(/DATABASE_URL/);
  expect(()=>postgresConnection({...cfg,database:cfg.database+'#outro'})).toThrow(/DATABASE_URL/);
  expect(()=>postgresConnection({...cfg,database:'postgres://person:placeholder@%2Fvar%2Frun%2Fpostgresql/app'})).toThrow(/DATABASE_URL/);
 });
 it('mantém a identidade explícita da ligação, porta normalizada e transporte esperado no driver real, sem abrir socket',()=>{
  const cfg={url:'https://largo.example',production:true,databaseSsl:true,database:'postgres://person:placeholder@db.example/app?sslmode=require&application_name=lusorae'};
  const remote=new pg.Client(postgresConnection(cfg));
  expect(remote.host).toBe('db.example');expect(remote.user).toBe('person');expect(remote.database).toBe('app');
  expect(remote.port).toBe(5432);expect(remote.ssl).toBeTruthy();
  expect(new URL(postgresConnection(cfg).connectionString).searchParams.get('sslmode')).toBe('verify-full');
  const local=new pg.Client(postgresConnection({...cfg,databaseSsl:false,database:'postgres://person:placeholder@[::1]:5433/app?sslmode=disable'}));
  expect(local.host).toBe('::1');expect(local.port).toBe(5433);expect(local.database).toBe('app');expect(local.ssl).toBe(false);
  // A ausência da porta no URL não deve recorrer a PGPORT de outro serviço.
  const saved=process.env.PGPORT;try{process.env.PGPORT='5434';const implicit=new pg.Client(postgresConnection({...cfg,databaseSsl:false,database:'postgres://person:placeholder@localhost/app?sslmode=disable'}));expect(implicit.port).toBe(5432);}finally{if(saved===undefined)delete process.env.PGPORT;else process.env.PGPORT=saved;}
 });
});
