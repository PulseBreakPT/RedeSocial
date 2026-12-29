// @vitest-environment node
import {it,expect} from 'vitest';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from './app';
import {config} from './config';
import {TERMS} from '../core/terms';

/** Só SQLite local descartável, contactos fictícios e transporte para memória.
 * Nunca depender das variáveis de produção nem dos dados de outras rondas. */
it('operações por código exigem POST JSON da origem válida e só consomem um código uma vez',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'lusorae-otp-ensaios-')),origin='http://rede.test',mailbox:string[]=[],recoveryFlags:boolean[]=[];let failRecovery: (()=>void) | undefined;
 const web=join(dir,'web');mkdirSync(web);writeFileSync(join(web,'index.html'),'Ensaio');
 const srv=await start({...config,production:false,adultBetaOnly:false,bindHost:'127.0.0.1',port:0,url:origin,dir,web,media:join(dir,'media'),database:undefined,mediaInDb:false,backupDir:undefined,backupKey:undefined,otpKey:undefined,totpKey:undefined,admin:undefined,allowFirstAdmin:false,smtp:undefined,twilio:undefined,google:undefined,apple:undefined,turn:undefined,ai:undefined,childSafetyAlerts:false,limits:false,trustProxy:false,proxyPrivate:false,trustedProxyIPs:[],extraOrigins:[]},{deliver:async(_to,_subject,body,options)=>{mailbox.push(body);recoveryFlags.push(options?.recoveryCode===true);if(options?.recoveryCode)await new Promise<void>((_resolve,reject)=>{failRecovery=()=>reject(new Error('falha de transporte sintética'));});},weather:async city=>({city,lost:true})});
 try{
  let cookie='';const send=async(path:string,method:string,body?:unknown,requestOrigin=origin,contentType='application/json')=>{
   const r=await fetch('http://127.0.0.1:'+srv.port+'/api/auth/'+path,{method,headers:{origin:requestOrigin,cookie,'content-type':contentType,...(method==='OPTIONS'&&{'access-control-request-method':'POST'})},...(body!==undefined&&{body:JSON.stringify(body)})});
   for(const c of r.headers.getSetCookie())cookie=c.split(';')[0]!;return r;
  };
  const to='pessoa@example.invalid',old='Palavra de ensaio suficientemente extensa 1',password='Nova palavra de ensaio suficientemente extensa 2';
  const reg=await send('register','POST',{termsVersion:TERMS,name:'Pessoa sintética',handle:'ensaio',birth:'1990-01-01',contact:to,password:old});
  expect(reg.status).toBe(200);
  const code=()=>/Código: (\d{6})/.exec(mailbox.filter(x=>x.includes('Código: ')).at(-1)!)![1]!;
  const preConfirm=mailbox.length;
  const unconfirmed=await send('sendCode','POST',{to,why:'recuperar'});expect(unconfirmed.status).toBe(200);expect(await unconfirmed.json()).toEqual({to});expect(mailbox).toHaveLength(preConfirm);
  expect((await send('contactConfirm','POST',{to,code:code()})).status).toBe(200);
  expect((await send('sendCode','POST',{to,why:'entrar'})).status).toBe(200);expect(recoveryFlags.every(value=>!value)).toBe(true);
  const recovery=await send('sendCode','POST',{to,why:'recuperar'});expect(recovery.status).toBe(200);expect(await recovery.json()).toEqual({to});expect(recoveryFlags.at(-1)).toBe(true);
  // A resposta chega enquanto o transporte sintético ainda está pendente.
  expect(failRecovery).toBeTypeOf('function');failRecovery!();
  const attempts=mailbox.length,unknown='desconhecido@example.invalid';
  const absent=await send('sendCode','POST',{to:unknown,why:'recuperar'});expect(absent.status).toBe(200);expect(await absent.json()).toEqual({to:unknown});expect(mailbox).toHaveLength(attempts);
  const pending=srv.vault.codes.get('recuperar:'+to),payload={to,password,code:code()},mailCount=mailbox.length;
  expect(pending).toBeDefined();
  for(const path of ['sendCode','contactConfirm','loginCode','reset']){
   for(const method of ['GET','HEAD'])expect((await send(path,method)).status).toBe(405);
   expect((await send(path,'OPTIONS')).status).toBe(204);
  }
  expect((await send('reset','POST',payload,'https://outro.example.invalid')).status).toBe(403);
  expect((await send('reset','POST',payload,origin,'application/x-www-form-urlencoded')).status).toBe(415);
  expect(srv.vault.codes.get('recuperar:'+to)).toBe(pending);
  expect(mailbox).toHaveLength(mailCount);
  expect((await send('reset','POST',payload)).status).toBe(200);
  expect(srv.vault.codes.get('recuperar:'+to)).toBeUndefined();
  expect((await send('reset','POST',payload)).ok).toBe(false);
 }finally{await srv.stop();rmSync(dir,{recursive:true});}
});
