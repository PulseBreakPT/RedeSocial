// @vitest-environment node
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import {start} from './app';
import {config} from './config';
import {TERMS} from '../core/terms';

it('atividade opcional mantém consentimento e destino legítimo, sem transportar dados privados',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'lusorae-email-fixture-')),origin='http://rede.example.invalid',mails:{to:string;subject:string;body:string}[]=[];
 mkdirSync(join(dir,'web'));
 const app=await start({...config,port:0,bindHost:'127.0.0.1',production:false,url:origin,trustProxy:false,trustedProxyIPs:[],proxyPrivate:false,limits:true,allowFirstAdmin:false,extraOrigins:[],dir,web:join(dir,'web'),media:join(dir,'media'),database:undefined,expectedDatabaseBackend:'sqlite',mediaInDb:false,backupDir:undefined,backupKey:undefined,smtp:undefined,twilio:undefined,google:undefined,apple:undefined,ai:undefined,admin:undefined,otpKey:undefined,totpKey:undefined},{deliver:async(to,subject,body)=>{mails.push({to,subject,body});}});
 try{
  const browser=()=>{let cookie='';const call=async(path:string,input:unknown)=>{const r=await fetch('http://127.0.0.1:'+app.port+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(input)});for(const c of r.headers.getSetCookie())cookie=c.split(';')[0]!;const answer=await r.json();expect(r.status,path+': '+JSON.stringify(answer)).toBe(200);return answer;};return{auth:(n:string,i:unknown)=>call('auth/'+n,i),rpc:(n:string,i:unknown)=>call('rpc/'+n,i)};};
  const enroll=async(h:string)=>{const b=browser(),email=h+'@example.invalid';const {user}=await b.auth('register',{termsVersion:TERMS,name:'Nome privado '+h,handle:h,birth:'1990-01-01',contact:email,password:'segredo-forte-fiavel-'+h});const code=/Código: (\d{6})/.exec(mails.find(m=>m.to===email)!.body)![1];await b.auth('contactConfirm',{to:email,code});return {...b,email,user};};
  const reader=await enroll('leitor'),a=await enroll('remetente1'),b=await enroll('remetente2');
  const before=mails.length;
  await a.rpc('setFriend',{who:reader.user,on:true});
  expect(mails.length).toBe(before);
  await reader.rpc('updateSettings',{email:true});
  await b.rpc('setFriend',{who:reader.user,on:true});
  const generated=mails.slice(before);
  expect(generated).toHaveLength(1);
  expect(generated[0]).toMatchObject({to:reader.email,subject:'Tens atividade nova no Lusorae'});
  const text=generated[0]!.body+generated[0]!.subject;
  expect(text).toContain(origin+'/notificacoes');expect(text).toContain(origin+'/mensagens');expect(text).toContain(origin+'/definicoes/avisos');
  expect(text).not.toContain('remetente2');expect(text).not.toContain(b.user);
  const notices=await reader.rpc('getNotices',null);
  expect(JSON.stringify(notices)).toContain(b.user);
  await reader.rpc('updateSettings',{email:false});
  const c=await enroll('remetente3');const after=mails.length;
  await c.rpc('setFriend',{who:reader.user,on:true});expect(mails.length).toBe(after);
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});
