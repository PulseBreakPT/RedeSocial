// @vitest-environment node
import { mkdtempSync,mkdirSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { expect,it } from 'vitest';
import { TERMS } from '../core/terms';
import { start } from './app';
import { config } from './config';

it('Host, X-Forwarded-Host e Forwarded não alteram ligações de segurança nem o retorno OAuth',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'largo-links-')),origin='https://rede.test',other='host-falso.example.invalid',mails:{to:string;subject:string;body:string}[]=[];
 mkdirSync(join(dir,'web'));
 const app=await start({...config,port:0,bindHost:'127.0.0.1',production:true,url:origin+'/',trustProxy:true,trustedProxyIPs:['127.0.0.1'],proxyPrivate:false,limits:true,allowFirstAdmin:false,extraOrigins:[],dir,web:join(dir,'web'),media:join(dir,'media'),database:undefined,mediaInDb:false,backupDir:undefined,backupKey:undefined,smtp:undefined,twilio:undefined,apple:undefined,ai:undefined,admin:undefined,otpKey:randomBytes(32).toString('hex'),google:{id:'identidade-teste',secret:'segredo-ficticio'}},{deliver:async(to,subject,body)=>{mails.push({to,subject,body});}});
 try{
   const base='http://127.0.0.1:'+app.port, headers={origin,host:other,'x-forwarded-host':other,forwarded:'host='+other+';proto=http','x-forwarded-proto':'https','content-type':'application/json'};
   const browser=(ua:string)=>{let cookie='';return {auth:async(name:string,input:unknown)=>{const r=await fetch(base+'/api/auth/'+name,{method:'POST',headers:{...headers,'user-agent':ua,cookie},body:JSON.stringify(input)});for(const c of r.headers.getSetCookie())if(c.startsWith('__Host-contas='))cookie=c.split(';')[0]!;expect(r.status,name).toBe(200);return r.json();}}};
   const a=browser('Firefox teste'),b=browser('Chrome teste'),email='sintetico@example.invalid',password='Palavra passe sintética longa 987',lastCode=()=>/Código: (\d{6})/.exec(mails.filter(m=>/Código: \d{6}/.test(m.body)).at(-1)!.body)![1]!;
   await a.auth('register',{termsVersion:TERMS,name:'Pessoa sintética',handle:'linksseguro',birth:'1990-01-01',contact:email,password});
   await a.auth('contactConfirm',{to:email,code:lastCode()});
   await b.auth('login',{who:email,password});
   expect(mails.find(m=>m.subject.startsWith('Nova entrada'))?.body).toContain(origin+'/definicoes/seguranca');
   await b.auth('sendCode',{to:email,why:'recuperar'});
   const recovery=mails.at(-1)!;
   expect(recovery.subject).not.toContain(lastCode());expect(recovery.body).toContain('Código: '+lastCode());expect(recovery.body).not.toContain('http');
   await b.auth('reset',{to:email,code:lastCode(),password:'Nova palavra passe sintética 654'});
   const done=mails.find(m=>m.subject==='Recuperação da palavra-passe concluída')!;
   expect(done.body).toContain(origin+'/definicoes/seguranca');expect(done.body).toContain('termina as outras sessões');expect(done.body).not.toContain('Código:');expect(done.body).not.toContain(recovery.body.match(/Código: (\d{6})/)![1]);
   for(const m of mails){expect(m.body).not.toContain(other);expect(m.subject).not.toContain(other);}
   // Somente inspeção do 303; não seguir para Google nem efetuar troca de credenciais.
   const oauth=await fetch(base+'/api/oauth/google',{headers,redirect:'manual'});
   expect(oauth.status).toBe(303);
   const target=new URL(oauth.headers.get('location')!);
   expect(target.searchParams.get('redirect_uri')).toBe(origin+'/api/oauth/google/volta');
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});
