// @vitest-environment node
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import {start} from './app';
import {config} from './config';
import {TERMS} from '../core/terms';
import {totp} from '../core/auth';
it('recibo e decisões de denúncia têm assuntos SMTP finais e preservam o contexto privado',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'lusorae-mail-report-')),origin='http://rede.example.invalid',mails:{to:string;subject:string;body:string}[]=[];
 mkdirSync(join(dir,'web'));
 const app=await start({...config,port:0,bindHost:'127.0.0.1',production:false,url:origin,trustProxy:false,trustedProxyIPs:[],proxyPrivate:false,limits:true,allowFirstAdmin:true,extraOrigins:[],dir,web:join(dir,'web'),media:join(dir,'media'),database:undefined,expectedDatabaseBackend:'sqlite',mediaInDb:false,backupDir:undefined,backupKey:undefined,smtp:undefined,twilio:undefined,google:undefined,apple:undefined,ai:undefined,admin:undefined,otpKey:undefined,totpKey:undefined},{deliver:async(to,subject,body)=>{mails.push({to,subject,body});}});
 try{
  const browser=()=>{let cookie='';const call=async(path:string,input:unknown)=>{const r=await fetch('http://127.0.0.1:'+app.port+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(input)});for(const c of r.headers.getSetCookie())cookie=c.split(';')[0]!;const answer=await r.json();expect(r.status,path+': '+JSON.stringify(answer)).toBe(200);return answer;};return{auth:(n:string,i:unknown)=>call('auth/'+n,i),rpc:(n:string,i:unknown)=>call('rpc/'+n,i)};};
  const enroll=async(h:string)=>{const b=browser(),email=h+'@example.invalid';const {user}=await b.auth('register',{termsVersion:TERMS,name:'Pessoa sintética '+h,handle:h,birth:'1990-01-01',contact:email,password:'segredo-forte-fiavel-'+h});const code=/Código: (\d{6})/.exec(mails.find(m=>m.to===email)!.body)![1];await b.auth('contactConfirm',{to:email,code});return {...b,email,user,password:'segredo-forte-fiavel-'+h};};
  const mod=await enroll('testeoperador'),a=await enroll('pessoalfa'),b=await enroll('pessoabeta');
  const {key}=await mod.auth('totpStart',{proof:mod.password});await mod.auth('totpOn',{code:await totp(key,Math.floor(Date.now()/30000))});
  const outside=browser();
  for(const [target,measure] of [[a,false],[b,true]] as const){
   const email=target.email.replace('@','+report@');
   const {code}=await outside.auth('denounce',{link:origin+'/perfil/'+(target===a?'pessoalfa':'pessoabeta'),reason:'identidade',note:'Nota de teste sintética sem dados reais.',name:'Pessoa denunciante sintética',email,good:true});
   const receipt=mails.find(m=>m.to===email)!;
   expect(receipt.subject).toBe('Receção da tua denúncia | Lusorae');
   expect(receipt.body).toContain(code);
   const report=app.db.reports.by('owner',target.user).find(r=>r.state==='aberta')!;
   await mod.rpc('decide',{id:report.id,do:measure?'suspender7':'nada',why:'Fundamentação de teste sintética.'});
   const updated=mails.filter(m=>m.to===email).at(-1)!;
   expect(updated.subject).toBe('Há uma decisão sobre a tua denúncia | Lusorae');
   expect(updated.body).toContain(measure?'tomámos medidas':'não aplicou uma medida');
   expect(updated.body).not.toContain(code);expect(updated.body).not.toContain(target.email);
  }
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});
