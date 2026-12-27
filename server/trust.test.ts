import {it,expect,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createVault} from '../core/auth';
import {createDb} from '../core/store';
import {createUser} from '../core/people';
import type {Ctx} from '../core/ctx';
import {DAY} from '../core/text';
import {checkExposure, inactiveAccounts, annualReport} from './trust';

it('consulta só o lote local, ignora preenchimento e recusa um índice incompleto',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'exposure-test-'));
  try {
    const value='exemplo artificial para teste local', digest=createHash('sha1').update(value).digest('hex').toUpperCase();
    const file=join(dir,digest.slice(0,5)+'.txt');
    await expect(checkExposure(value,dir)).rejects.toThrow(/verificar/);
    await writeFile(file,digest.slice(5)+':0\n');
    await expect(checkExposure(value,dir)).resolves.toBeUndefined();
    await writeFile(file,digest.slice(5)+':13\n');
    await expect(checkExposure(value,dir)).rejects.toThrow(/fuga/);
  } finally {await rm(dir,{recursive:true});}
});

function setup(){
  const db=createDb(), vault=createVault();
  const x:Ctx={db,me:'sistema',now:Date.UTC(2024,0,1),env:{
    online:()=>false, emit:vi.fn(), push:vi.fn(), limits:false,after:vi.fn(),dropMedia:vi.fn(),closeAccount:vi.fn()
  }};
  createUser(x,{id:'ana',handle:'ana',name:'Ana',birth:'1990-01-01'});
  vault.creds.put({id:'ana',email:'ana@example.test',emailOk:true,recovery:[],ext:[],failed:0});
  x.now+=731*DAY;
  return {x,vault,db};
}
it('não inicia o prazo de inatividade se o aviso falhar e cancela após regresso',async()=>{
  const {x,vault,db}=setup(), send=vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined);
  await inactiveAccounts(x,vault,send);
  expect(db.users.get('ana')?.inactiveWarning).toBeUndefined();
  await inactiveAccounts(x,vault,send);
  expect(db.users.get('ana')?.inactiveWarning).toBe(x.now);
  db.users.patch('ana',{seen:x.now+DAY});
  x.now+=181*DAY;
  await inactiveAccounts(x,vault,send);
  expect(db.users.get('ana')?.inactiveWarning).toBeUndefined();
  expect(x.env.closeAccount).not.toHaveBeenCalled();
});
it('limpa uma conta de teste só após a carência e não inclui identidades no relatório',async()=>{
  const {x,vault,db}=setup(),send=vi.fn().mockResolvedValue(undefined);
  await inactiveAccounts(x,vault,send);
  x.now+=179*DAY;
  await inactiveAccounts(x,vault,send);
  expect(db.users.has('ana')).toBe(true);
  x.now+=2*DAY;
  await inactiveAccounts(x,vault,send);
  expect(db.users.has('ana')).toBe(false);
  expect(x.env.closeAccount).toHaveBeenCalledWith('ana');
  expect(annualReport(x)).toEqual({ano:2025,denuncias:0,decisoes:0,remocoes:0,recursos:0});
});

it('conta inativa não perde acesso ou dados quando a preparação durável falha',async()=>{
 const {x,vault,db}=setup(),send=vi.fn().mockResolvedValue(undefined);
 await inactiveAccounts(x,vault,send);x.now+=181*DAY;
 const warning=db.users.get('ana')?.inactiveWarning;
 x.env.prepareAccountErasure=vi.fn(()=>{throw new Error('falha');});
 await expect(inactiveAccounts(x,vault,send)).rejects.toThrow(/preparar o apagamento/);
 expect(db.users.get('ana')?.inactiveWarning).toBe(warning);expect(vault.creds.has('ana')).toBe(true);expect(x.env.closeAccount).not.toHaveBeenCalled();
 x.env.prepareAccountErasure=vi.fn(()=>undefined);
 await inactiveAccounts(x,vault,send);expect(x.env.prepareAccountErasure).toHaveBeenCalledWith('ana',x.now);
 expect(db.users.has('ana')).toBe(false);expect(x.env.closeAccount).toHaveBeenCalledWith('ana');
});
