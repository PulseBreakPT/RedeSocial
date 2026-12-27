// @vitest-environment node
import {randomBytes} from 'node:crypto';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {expect,it} from 'vitest';
import {protectTotp} from './totpProtection';
import {start} from './app';
import {config} from './config';
import {totp} from '../core/auth';
import {TERMS} from '../core/terms';

it('cifra autenticada mantém leitura estável e rejeita alteração, contexto incorreto, chaves inválidas e repetidas',()=>{
 const key=randomBytes(32).toString('hex'),value='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',context='credential:conta-sintetica',p=protectTotp(key),cipher=p.seal(value,context);
 expect(cipher).not.toContain(value);expect(cipher).toMatch(/^totp-v1\$/);
 expect(p.seal(value,context)).not.toBe(cipher);
 expect(protectTotp(key).open(cipher,context)).toBe(value);
 expect(p.open(cipher,'credential:outra')).toBeUndefined();expect(p.open(cipher,'setup:conta-sintetica:sessao')).toBeUndefined();
 expect(p.open(cipher.slice(0,-1)+(cipher.endsWith('0')?'1':'0'),context)).toBeUndefined();
 const parts=cipher.split('$');parts[2]+='a';expect(p.open(parts.join('$'),context)).toBeUndefined();
 expect(protectTotp(randomBytes(32).toString('hex')).open(cipher,context)).toBeUndefined();
 expect(protectTotp().open(cipher,context)).toBeUndefined();
 expect(p.open(value,context)).toBe(value);expect(protectTotp().open(value,context)).toBe(value);expect(protectTotp().seal(value,context)).toBe(value);
 for(const invalid of ['',key.slice(1),'z'.repeat(64)])expect(()=>protectTotp(invalid)).toThrow(/^LARGO_TOTP_KEY exige/);
 expect(()=>protectTotp(key,[key.toUpperCase()])).toThrow(/^LARGO_TOTP_KEY exige/);
});

it('servidor migra legado após prova, cifra nova configuração e mantém leitura em restauro local com chave estável',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'largo-totp-')),origin='http://rede.test',key=randomBytes(32).toString('hex'),otpKey=randomBytes(32).toString('hex'),password='Palavra passe sintética longa 987';
 mkdirSync(join(dir,'web'));
 const cfg={...config,production:false,port:0,bindHost:'127.0.0.1',url:origin,extraOrigins:[],limits:false,allowFirstAdmin:false,admin:undefined,dir,web:join(dir,'web'),media:join(dir,'media'),database:undefined,mediaInDb:false,backupDir:undefined,backupKey:undefined,smtp:undefined,twilio:undefined,google:undefined,apple:undefined,ai:undefined,otpKey,totpKey:undefined as string|undefined};
 let app:Awaited<ReturnType<typeof start>>|undefined;
 const launch=async(totpKey?:string)=>{app=await start({...cfg,totpKey},{deliver:async()=>{}});};
 const restart=async(totpKey?:string)=>{await app!.stop();app=undefined;await launch(totpKey);};
 const browser=()=>{let cookie='';return {auth:async(name:string,input:unknown)=>{const r=await fetch('http://127.0.0.1:'+app!.port+'/api/auth/'+name,{method:'POST',headers:{origin,'content-type':'application/json',cookie},body:JSON.stringify(input)});for(const c of r.headers.getSetCookie())if(c.startsWith('contas='))cookie=c.split(';')[0]!;const data=await r.json();return {status:r.status,data};}}};
 const register=async(handle:string)=>{const b=browser(),r=await b.auth('register',{termsVersion:TERMS,name:handle,handle,birth:'1990-01-01',contact:handle+'@example.invalid',password});expect(r.status).toBe(200);return {b,user:r.data.user as string};};
 const begin=async(b:ReturnType<typeof browser>)=>{const r=await b.auth('totpStart',{proof:password});expect(r.status).toBe(200);return r.data.key as string;};
 const confirm=async(b:ReturnType<typeof browser>,seed:string)=>{const r=await b.auth('totpOn',{code:await totp(seed,Math.floor(Date.now()/30000))});expect(r.status).toBe(200);return r.data.codes as string[];};
 const login=async(who:string)=>{const b=browser(),r=await b.auth('login',{who,password});expect(r.data.need).toBe('codigo');return {b,flow:r.data.flow as string};};
 try{
   await launch();
   const old=await register('legado'),seed=await begin(old.b);await confirm(old.b,seed);
   expect(app!.vault.creds.get(old.user)!.totp).toBe(seed);
   await restart(key);
   const migrated=await login('legado'),now=Math.floor(Date.now()/30000),valid=await Promise.all([now-1,now,now+1].map(n=>totp(seed,n))),wrong=String(Array.from({length:10},(_,i)=>String(i).repeat(6)).find(x=>!valid.includes(x))!);
   expect((await migrated.b.auth('second',{flow:migrated.flow,code:wrong})).status).not.toBe(200);expect(app!.vault.creds.get(old.user)!.totp).toBe(seed);
   expect((await migrated.b.auth('second',{flow:migrated.flow,code:valid[2]})).status).toBe(200);
   const cipher=app!.vault.creds.get(old.user)!.totp!;expect(cipher).not.toBe(seed);expect(protectTotp(key).open(cipher,'credential:'+old.user)).toBe(seed);
   const fresh=await register('novo2'),newSeed=await begin(fresh.b),pending=app!.vault.codes.all().find(c=>c.id.startsWith('totp:')&&c.data?.startsWith(fresh.user+':'));
   expect(pending?.data).toContain('totp-v1$');expect(pending?.data).not.toContain(newSeed);
   const recovery=await confirm(fresh.b,newSeed);
   const freshCipher=app!.vault.creds.get(fresh.user)!.totp!;expect(freshCipher).not.toContain(newSeed);expect(protectTotp(key).open(freshCipher,'credential:'+fresh.user)).toBe(newSeed);
   await restart();
   const absent=await login('novo2');expect((await absent.b.auth('second',{flow:absent.flow,code:await totp(newSeed,Math.floor(Date.now()/30000)+1)})).status).not.toBe(200);
   // A recuperação legítima continua independente da capacidade de decifrar o TOTP.
   expect((await absent.b.auth('second',{flow:absent.flow,code:recovery[0]})).status).toBe(200);
   expect(app!.vault.creds.get(fresh.user)!.totp).toBe(freshCipher);
   await restart(key);
   const fixed=await login('novo2');expect((await fixed.b.auth('second',{flow:fixed.flow,code:await totp(newSeed,Math.floor(Date.now()/30000)+1)})).status).toBe(200);
   expect(app!.vault.creds.get(fresh.user)!.totp).toBe(freshCipher);
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
},30000);
