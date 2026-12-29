// @vitest-environment node
import {describe,expect,it,vi} from 'vitest';
import {existsSync,mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from './app';
import {selectDatabaseBackend,type Config} from './config';
import {createReviewSecrets,reviewConfig} from './reviewWorkspace';

// The review factory constructs all settings explicitly (no inherited credentials).
// Every invocation here has its own disposable SQLite directory and loopback port.
async function isolated(run:(cfg:Config)=>Promise<void>){
 const root=mkdtempSync(join(tmpdir(),'lusorae-backend-')),web=join(root,'web');
 mkdirSync(web);writeFileSync(join(web,'index.html'),'Ensaio');
 const cfg=reviewConfig(join(root,'state'),web,createReviewSecrets(),0);
 try{await run(cfg);}finally{rmSync(root,{recursive:true,force:true});}
}
const services={deliver:async()=>{},weather:async(city:string)=>({city,lost:true as const})};
async function refuses(cfg:Config,pattern:RegExp){
 const result=await start(cfg,services).then(app=>({app}),error=>({error}));
 // If the regression reappears, close the accidental local instance before failing.
 if('app' in result)await result.app.stop();
 expect('error' in result?String(result.error):'arrancou').toMatch(pattern);
 expect(existsSync(cfg.dir)).toBe(false);
}
describe('identidade esperada do armazenamento no arranque',()=>{
 it('lê a expectativa textual do ambiente sem exigir a opção a outros ambientes',async()=>{
  vi.stubEnv('LARGO_DATABASE_BACKEND','postgresql');vi.resetModules();
  try{expect((await import('./config')).config.expectedDatabaseBackend).toBe('postgresql');}
  finally{vi.unstubAllEnvs();vi.resetModules();}
 });
 it('mantém PostgreSQL declarado como destino e o workspace de revisão explicitamente SQLite',async()=>{
  expect(selectDatabaseBackend({expectedDatabaseBackend:'postgresql',database:'postgres://tester@localhost/largo_test'})).toBe('postgresql');
  await isolated(async cfg=>{expect(cfg.expectedDatabaseBackend).toBe('sqlite');expect(selectDatabaseBackend(cfg)).toBe('sqlite');});
 });
 it.each([undefined,''])('recusa cair para SQLite quando se declara PostgreSQL mas falta a ligação (%s)',async database=>{
  await isolated(cfg=>refuses({...cfg,expectedDatabaseBackend:'postgresql',database},/LARGO_DATABASE_BACKEND/));
 });
 it('recusa uma ligação configurada quando SQLite foi explicitamente esperado',async()=>{
  // Deliberately invalid DSN: even an old version cannot open any socket.
  await isolated(cfg=>refuses({...cfg,expectedDatabaseBackend:'sqlite',database:'inválido'},/LARGO_DATABASE_BACKEND/));
 });
 it.each(['','Postgres','outro'])('recusa uma expectativa configurada mas inválida (%s)',async expectedDatabaseBackend=>{
  await isolated(cfg=>refuses({...cfg,expectedDatabaseBackend},/LARGO_DATABASE_BACKEND/));
 });
 it.each([undefined,'sqlite'])('preserva SQLite legítimo, com ou sem expectativa (%s)',async expectedDatabaseBackend=>{
  await isolated(async cfg=>{
   const app=await start({...cfg,expectedDatabaseBackend},services);
   try{expect(app.port).toBeGreaterThan(0);expect(existsSync(join(cfg.dir,'rede.db'))).toBe(true);}
   finally{await app.stop();}
  });
 });
});
