import {welcomeSubject} from './emailTemplates';
import { TERMS, TERMS_DATE } from './terms';
import {describe,expect,it} from 'vitest';
import {accessOf,authCall,closeSessions,createVault,digest,sessionOf,staffSessionVerified,sweepVault,totp,parsePushSubscription,type AuthEnv,type AuthIn,type AuthName,type AuthOut} from './auth';
import type {Ctx,Env} from './ctx';
import {createDb} from './store';
import {call} from './index';
import {DAY,HOUR,MIN} from './text';
import {Fault} from './schema';
const password='Uma palavra segura e extensa 123';
const replacement='Outra palavra segura e extensa 456';
function world(admin?:string){
 const db=createDb(),vault=createVault(),mails:{to:string;code:string}[]=[],notices:{to:string;subject:string;body:string}[]=[],welcomes:{to:string;subject:string;body:string}[]=[],closed:string[]=[],hits:string[]=[];let now=Date.UTC(2026,0,1,12);
 const env:Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{}};
 env.signOut=u=>{const out=closeSessions(vault,u);closed.push(...out);return out.length;};
 let verifyHook:(()=>void)|undefined,hitHook:((key:string)=>void)|undefined;let verifications=0;const hash=(p:string)=>digest(`teste:${p}`),verify=async(p:string,h:string)=>{verifications++;const valid=await hash(p)===h;verifyHook?.();return valid;};
 function browser(){let tokens:string[]=[];const a=():AuthEnv=>({x:{db,env,me:'',now} satisfies Ctx,vault,methods:{server:true,email:true,sms:true} as AuthEnv['methods'],tokens,set:x=>{tokens=x;},ua:'Teste',ip:'127.0.0.1',origin:'https://largo.test',site:'Largo',admin,hash,verify,deliver:async(to,_subject,body)=>{const code=/Código: (\d{6})/.exec(body)?.[1];if(code)mails.push({to,code});else if(_subject===welcomeSubject('Largo'))welcomes.push({to,subject:_subject,body});else notices.push({to,subject:_subject,body});},hit:(key)=>{hits.push(key);hitHook?.(key);},closed:x=>closed.push(...x),passkeys:()=>import('./passkeys')});
 const run=<K extends AuthName>(name:K,i:AuthIn<K>)=>authCall(a(),name,i) as Promise<AuthOut<K>>;
 return {run,tokens:()=>[...tokens],session:()=>sessionOf(vault,tokens[0],now)};
 }
 async function join(handle:string,confirmed=true){const b=browser(),email=`${handle}@largo.test`,answer=await b.run('register',{ termsVersion:TERMS,name:handle,handle,birth:'1990-01-01',contact:email,password});if(confirmed)await b.run('contactConfirm',{to:email,code:code(email)});return {...b,id:answer.user,email};}
 const code=(to:string)=>mails.filter(m=>m.to===to).at(-1)!.code;
 return {db,vault,env,mails,notices,welcomes,verifications:()=>verifications,closed,hits,browser,join,code,onVerify:(hook:()=>void)=>{verifyHook=hook;},onHit:(hook?: (key:string)=>void)=>{hitHook=hook;},advance:(n:number)=>{now+=n;},now:()=>now};
}
const successes=(r:PromiseSettledResult<unknown>[])=>r.filter(x=>x.status==='fulfilled').length;
const nil=undefined as never;

describe('Autenticação: recuperação e códigos',()=>{
 it('boas-vindas apenas após confirmar o email e não são repetidas ao mudar o contacto',async()=>{const w=world(),a=await w.join('ana',false);expect(w.welcomes).toHaveLength(0);const code=w.code(a.email);const results=await Promise.allSettled([a.run('contactConfirm',{to:a.email,code}),a.run('contactConfirm',{to:a.email,code})]);expect(successes(results)).toBe(1);expect(w.welcomes).toHaveLength(1);expect(w.welcomes[0]).toMatchObject({to:a.email,subject:welcomeSubject('Largo'),body:expect.stringContaining('/definicoes/privacidade')});expect(w.welcomes[0]!.body).not.toContain(code);const next='novo@largo.test';await a.run('contactStart',{to:next,proof:password});await a.run('contactConfirm',{to:next,code:w.code(next)});expect(w.welcomes).toHaveLength(1);});
 it('contactos não confirmados não recebem códigos de entrada nem de recuperação; resposta permanece igual',async()=>{const w=world(),a=await w.join('ana',false),b=w.browser(),n=w.mails.length;expect(await b.run('sendCode',{to:a.email,why:'entrar'})).toEqual({to:a.email});expect(await b.run('sendCode',{to:a.email,why:'recuperar'})).toEqual({to:a.email});expect(w.mails).toHaveLength(n);await b.run('sendCode',{to:'inexistente@largo.test',why:'entrar'});expect(w.mails).toHaveLength(n);});
 it('código de seis dígitos, prazo exato de 10 minutos e cinco erros concorrentes',async()=>{const w=world(),a=await w.join('ana'),b=w.browser();await b.run('sendCode',{to:a.email,why:'entrar'});const code=w.code(a.email);expect(code).toMatch(/^\d{6}$/);expect(w.vault.codes.get(`entrar:${a.email}`)?.hash).not.toContain(code);const wrong=code==='000000'?'111111':'000000';expect(successes(await Promise.allSettled(Array.from({length:5},()=>b.run('loginCode',{to:a.email,code:wrong}))))).toBe(0);await expect(b.run('loginCode',{to:a.email,code})).rejects.toThrow();await b.run('sendCode',{to:a.email,why:'entrar'});const expired=w.code(a.email);w.advance(10*MIN);await expect(b.run('loginCode',{to:a.email,code:expired})).rejects.toThrow();});
 it('só um pedido concorrente pode consumir o mesmo código de entrada',async()=>{const w=world(),a=await w.join('ana'),b=w.browser(),c=w.browser();await b.run('sendCode',{to:a.email,why:'entrar'});const code=w.code(a.email),results=await Promise.allSettled([b.run('loginCode',{to:a.email,code}),c.run('loginCode',{to:a.email,code})]);expect(successes(results)).toBe(1);expect(w.vault.codes.has(`entrar:${a.email}`)).toBe(false);expect(w.hits).toContain(`usar-codigo-conta:${a.id}`);});
 it('só um reset concorrente, termina sessões e invalida códigos pendentes',async()=>{const w=world(),a=await w.join('ana'),b=w.browser(),c=w.browser();await b.run('sendCode',{to:a.email,why:'entrar'});const old=w.code(a.email);await b.run('sendCode',{to:a.email,why:'recuperar'});const code=w.code(a.email),results=await Promise.allSettled([b.run('reset',{to:a.email,code,password:replacement}),c.run('reset',{to:a.email,code,password:replacement})]);expect(successes(results)).toBe(1);expect(await a.session()).toBeUndefined();expect(w.closed.length).toBeGreaterThan(0);await expect(w.browser().run('loginCode',{to:a.email,code:old})).rejects.toThrow();await expect(w.browser().run('login',{who:a.email,password})).rejects.toThrow();expect((await w.browser().run('login',{who:a.email,password:replacement}))).toMatchObject({ok:true});});
 it('a alteração de contacto exige a sessão que comprovou a palavra-passe e não consome o código através de outra',async()=>{
   const w=world(),a=await w.join('ana'),b=w.browser(),to='novo@largo.test';
   await b.run('login',{who:a.email,password});
   await a.run('contactStart',{to,proof:password});const code=w.code(to);
   await expect(b.run('contactConfirm',{to,code})).rejects.toThrow();
   expect(w.vault.creds.get(a.id)?.email).toBe(a.email);
   await a.run('contactConfirm',{to,code});expect(w.vault.creds.get(a.id)?.email).toBe(to);
   expect(await b.session()).toBeUndefined();
 });
 it('um código de alteração de contacto não sobrevive à sessão e códigos antigos não mudam endereço',async()=>{
   const w=world(),a=await w.join('ana'),to='novo@largo.test';
   await a.run('contactStart',{to,proof:password});const code=w.code(to);await a.run('logout',{});
   await a.run('login',{who:a.email,password});
   await expect(a.run('contactConfirm',{to,code})).rejects.toThrow();
   w.vault.codes.put({id:`contacto:${to}`,hash:await digest(`contacto:${to}:${code}`),until:w.now()+10*MIN,tries:0,data:a.id,ownerVersion:w.vault.creds.get(a.id)?.authVersion??0});
   await expect(a.run('contactConfirm',{to,code})).rejects.toThrow();
   expect(w.vault.creds.get(a.id)?.email).toBe(a.email);
 });
 it('mudar contacto invalida códigos e não permite remover contacto confirmado de outra conta',async()=>{const w=world(),a=await w.join('ana'),b=w.browser();await b.run('sendCode',{to:a.email,why:'recuperar'});const recover=w.code(a.email),newEmail='nova@largo.test';await a.run('contactStart',{to:newEmail,proof:password});await a.run('contactConfirm',{to:newEmail,code:w.code(newEmail)});await expect(b.run('reset',{to:a.email,code:recover,password:replacement})).rejects.toThrow();const other=await w.join('bia');const target='disputa@largo.test';await a.run('contactStart',{to:target,proof:password});const pending=w.code(target);w.vault.creds.patch(other.id,{email:target,emailOk:true});await expect(a.run('contactConfirm',{to:target,code:pending})).rejects.toThrow(/pertence/);expect(w.vault.creds.get(other.id)?.email).toBe(target);});
 it('registo real sem versão explícita ou com versão vencida não cria utilizador',async()=>{
   const w=world(), b=w.browser(), base={name:'Teste',handle:'termos1',birth:'1990-01-01',contact:'termos1@largo.test',password};
   await expect(b.run('register',base)).rejects.toThrow(/termos/);
   await expect(b.run('register',{...base,termsVersion:'2020-01-01'})).rejects.toThrow(/termos/);
   await expect(b.run('register',{...base,termsVersion:TERMS_DATE})).rejects.toThrow(/termos/);
   await expect(b.run('register',{...base,termsVersion:TERMS_DATE+'.0000000000000000'})).rejects.toThrow(/termos/);
   expect(w.db.users.size).toBe(0);expect(w.vault.creds.size).toBe(0);
   const v=await b.run('register',{...base,termsVersion:TERMS}); expect(w.db.users.get(v.user)!.termsAccepted).toMatchObject({v:TERMS});
   expect(w.db.users.get(v.user)!.termsNotice).toBeUndefined();
 });
 it('datas de nascimento impossíveis ou fora dos limites não criam conta',async()=>{
   const w=world(), b=w.browser(), base={termsVersion:TERMS,name:'Teste',handle:'idade1',contact:'idade1@largo.test',password};
   for(const birth of ['1990-02-31','1990-13-01','1800-01-01','2027-01-01'])await expect(b.run('register',{...base,birth})).rejects.toThrow();
   expect(w.db.users.size).toBe(0);
 });
 it('registos concorrentes para o mesmo contacto não criam duplicados',async()=>{const w=world(),a=w.browser(),b=w.browser(),common={birth:'1990-01-01',contact:'igual@largo.test',password};expect(successes(await Promise.allSettled([a.run('register',{ termsVersion:TERMS,...common,name:'Ana',handle:'ana'}),b.run('register',{ termsVersion:TERMS,...common,name:'Bia',handle:'bia'})]))).toBe(1);expect(w.vault.creds.by('email',common.contact)).toHaveLength(1);});
 it('limite por identificação e conta: oito tentativas concorrentes bloqueiam a conta',async()=>{const w=world(),a=await w.join('ana'),b=w.browser();expect(successes(await Promise.allSettled(Array.from({length:10},()=>b.run('login',{who:a.email,password:'errada'}))))).toBe(0);expect(w.vault.creds.get(a.id)?.locked).toBe(w.now()+15*MIN);expect(w.hits).toContain(`entrar-identificador:${a.email}`);await expect(b.run('login',{who:a.email,password})).rejects.toThrow();w.advance(15*MIN);expect(await b.run('login',{who:a.email,password})).toMatchObject({ok:true});});
 it('novas palavras-passe reais exigem 15 caracteres, sem impedir login legado',async()=>{const w=world();await expect(w.browser().run('register',{ termsVersion:TERMS,name:'Ana',handle:'ana',birth:'1990-01-01',contact:'ana@largo.test',password:'curta-abc'})).rejects.toThrow(/15 caracteres/);const a=await w.join('bia');w.vault.creds.patch(a.id,{hash:await digest('teste:segredo1')});await expect(w.browser().run('login',{who:'bia',password:'segredo1'})).resolves.toMatchObject({ok:true});});
});
describe('MFA, sessões e notificações push',()=>{
 it('configuração TOTP está ligada à sessão e expira',async()=>{const w=world(),a=await w.join('ana'),b=w.browser();await b.run('login',{who:a.email,password});const setup=await a.run('totpStart',{proof:password}),code=await totp(setup.key,Math.floor(w.now()/30000));await expect(b.run('totpOn',{code})).rejects.toThrow();w.advance(10*MIN);await expect(a.run('totpOn',{code:await totp(setup.key,Math.floor(w.now()/30000))})).rejects.toThrow();});
 it('TOTP e códigos de recurso não são reutilizáveis nem por fluxos concorrentes',async()=>{const w=world(),a=await w.join('ana'),setup=await a.run('totpStart',{proof:password}),enabled=await a.run('totpOn',{code:await totp(setup.key,Math.floor(w.now()/30000))});w.advance(31_000);const b=w.browser(),c=w.browser(),flow=(await b.run('login',{who:a.email,password}) as {flow:string}).flow,flow2=(await c.run('login',{who:a.email,password}) as {flow:string}).flow,code=await totp(setup.key,Math.floor(w.now()/30000));expect(successes(await Promise.allSettled([b.run('second',{flow,code}),c.run('second',{flow:flow2,code})]))).toBe(1);const d=w.browser(),e=w.browser(),f=(await d.run('login',{who:a.email,password}) as {flow:string}).flow,g=(await e.run('login',{who:a.email,password}) as {flow:string}).flow;expect(successes(await Promise.allSettled([d.run('second',{flow:f,code:enabled.codes[0]!}),e.run('second',{flow:g,code:enabled.codes[0]!})]))).toBe(1);expect(w.vault.creds.get(a.id)?.recovery).toHaveLength(9);});
 it('prova reforçada expira em 12h e mudanças sensíveis exigem reentrada em 15min',async()=>{const w=world(),a=await w.join('ana'),setup=await a.run('totpStart',{proof:password});await a.run('totpOn',{code:await totp(setup.key,Math.floor(w.now()/30000))});const s=await a.session();expect(staffSessionVerified(w.vault,s!,w.now())).toBe(true);w.advance(16*MIN);await expect(a.run('recoveryCodes',{proof:password})).rejects.toThrow(/reforçada|Volta a entrar/);await expect(a.run('setPassword',{old:password,password:replacement})).rejects.toThrow(/reforçada|Volta a entrar/);w.advance(12*HOUR);expect(staffSessionVerified(w.vault,(await a.session())!,w.now())).toBe(false);});
 it('sessões têm prazo de inatividade de 30d e absoluto de 90d, revogação invalida desafios',async()=>{const w=world(),a=await w.join('ana'),b=w.browser();await b.run('sendCode',{to:a.email,why:'entrar'});const code=w.code(a.email);const session=await a.session();w.vault.sessions.patch(session!.id,{seen:w.now()-30*DAY});expect(await a.session()).toBeUndefined();const c=w.browser();await c.run('login',{who:a.email,password});const active=await c.session();w.vault.sessions.patch(active!.id,{at:w.now()-90*DAY,seen:w.now()});expect(await c.session()).toBeUndefined();closeSessions(w.vault,a.id);await expect(b.run('loginCode',{to:a.email,code})).rejects.toThrow();sweepVault(w.vault,w.now());expect(w.vault.sessions.size).toBe(0);});
 it('push só permite endpoints conhecidos e nunca mexe na subscrição de outra conta',async()=>{const w=world(),a=await w.join('ana'),b=await w.join('bia'),enc=(n:number,v=1)=>btoa(String.fromCharCode(...new Uint8Array(n).fill(v))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');const keys={auth:enc(16),p256dh:enc(65,4)},endpoint='https://fcm.googleapis.com/fcm/send/id';expect(()=>parsePushSubscription(JSON.stringify({endpoint:'https://127.0.0.1/push',keys}))).toThrow();expect(()=>parsePushSubscription(JSON.stringify({endpoint:'https://fcm.googleapis.com.evil.test/push',keys}))).toThrow();expect(()=>parsePushSubscription(JSON.stringify({endpoint,keys:{auth:'x',p256dh:'x'}}))).toThrow();await a.run('pushOn',{sub:JSON.stringify({endpoint,keys})});await expect(b.run('pushOn',{sub:JSON.stringify({endpoint,keys})})).rejects.toThrow();await b.run('pushOff',{endpoint});expect(w.vault.push.size).toBe(1);await expect(w.browser().run('pushOff',{endpoint})).rejects.toThrow();await a.run('pushOff',{endpoint});expect(w.vault.push.size).toBe(0);});
 it('a conta normal não pode elevar a MFA só por usar o código de configuração de outra sessão',async()=>{const w=world(),a=await w.join('ana'),setup=await a.run('totpStart',{proof:password});await a.run('totpOn',{code:await totp(setup.key,Math.floor(w.now()/30000))});expect((await a.run('security',nil)).totp).toBe(true);await expect(w.browser().run('totpOn',{code:'123456'})).rejects.toThrow();});
});

it('a falha da preparação do apagamento não apaga credenciais, sessões nem perfil',async()=>{
 const w=world(),a=await w.join('ana'), credentials=w.vault.creds.get(a.id),session=(await a.session())!;
 let attempts=0;
 w.env.prepareAccountErasure=(user,at)=>{
  expect(user).toBe(a.id);expect(at).toBe(w.now());expect(w.vault.creds.get(user)).toBe(credentials);expect(w.vault.sessions.has(session.id)).toBe(true);
  if(++attempts===1)throw new Error('detalhe interno');return undefined;
 };
 await expect(a.run('deleteAccount',{handle:'bia',proof:password})).rejects.toThrow();
 await expect(a.run('deleteAccount',{handle:'ana',proof:'errada'})).rejects.toThrow();expect(attempts).toBe(0);
 await expect(a.run('deleteAccount',{handle:'ana',proof:password})).rejects.toThrow(/preparar o apagamento/);
 expect(w.db.users.has(a.id)).toBe(true);expect(w.vault.creds.get(a.id)).toBe(credentials);
 expect(w.vault.sessions.has(session.id)).toBe(true);expect(w.closed).toEqual([]);expect(a.tokens()).toHaveLength(1);
 await expect(a.run('deleteAccount',{handle:'ana',proof:password})).resolves.toEqual({ok:true});
 expect(w.db.users.has(a.id)).toBe(false);expect(w.vault.creds.has(a.id)).toBe(false);expect(w.vault.sessions.has(session.id)).toBe(false);expect(attempts).toBe(2);
});

it('a promoção concorrente para a equipa impede remover a última passkey',async()=>{
 const w=world(),a=await w.join('ana'),s=(await a.session())!;
 w.vault.passkeys.put({id:'simulada',user:a.id,key:'simulada',counter:0,name:'Teste',at:w.now()});
 w.vault.sessions.patch(s.id,{staffProof:true,staffProofAt:w.now()});
 w.onVerify(()=>w.db.users.patch(a.id,{role:'moderador'}));
 await expect(a.run('passkeyRemove',{id:'simulada',proof:password})).rejects.toThrow(/reforçada/);
 expect(w.vault.passkeys.has('simulada')).toBe(true);
});
it('a promoção concorrente para a equipa impede desligar o último TOTP',async()=>{
 const w=world(),a=await w.join('ana'),setup=await a.run('totpStart',{proof:password});
 await a.run('totpOn',{code:await totp(setup.key,Math.floor(w.now()/30000))});
 w.onVerify(()=>w.db.users.patch(a.id,{role:'moderador'}));
 await expect(a.run('totpOff',{proof:password})).rejects.toThrow(/reforçada/);
 expect(w.vault.creds.get(a.id)?.totpOn).toBe(true);
});

it('conta conhecida, inexistente e bloqueada executam a prova de palavra-passe e devolvem a mesma falha',async()=>{
 const w=world(),a=await w.join('ana'),b=w.browser(),msg='O nome ou a palavra-passe não estão certos.';
 for(const who of [a.email,'ausente@largo.test']){
   const count=w.verifications();await expect(b.run('login',{who,password:'errada'})).rejects.toMatchObject({message:msg,code:'proibido'});expect(w.verifications()).toBe(count+1);
 }
 w.vault.creds.patch(a.id,{locked:w.now()+15*MIN});
 const count=w.verifications();await expect(b.run('login',{who:a.email,password})).rejects.toMatchObject({message:msg,code:'proibido'});expect(w.verifications()).toBe(count+1);
});
it('alterar email e palavra-passe exige prova e avisa o email antigo confirmado sem revelar o novo',async()=>{
 const w=world(),a=await w.join('ana'),to='novo@largo.test';
 await expect(a.run('contactStart',{to,proof:'errada'})).rejects.toThrow();expect(w.notices).toHaveLength(0);
 await a.run('contactStart',{to,proof:password});
 expect(w.notices).toEqual([{to:a.email,subject:'Pedido de alteração de email',body:expect.not.stringContaining(to)}]);
 await a.run('contactConfirm',{to,code:w.code(to)});
 expect(w.notices.at(-1)).toMatchObject({to:a.email,subject:'Email da conta alterado',body:expect.not.stringContaining(to)});
 await expect(a.run('setPassword',{old:'errada',password:replacement})).rejects.toThrow();expect(w.notices).toHaveLength(2);
 await a.run('setPassword',{old:password,password:replacement});
 expect(w.notices.at(-1)).toMatchObject({to,subject:'Palavra-passe alterada',body:expect.not.stringContaining(replacement)});
 const b=w.browser();await b.run('sendCode',{to,why:'recuperar'});await b.run('reset',{to,code:w.code(to),password});
 expect(w.notices.at(-1)).toMatchObject({to,subject:'Recuperação da palavra-passe concluída',body:expect.not.stringContaining(password)});
});
it('contacto anterior não confirmado não recebe alertas de alteração',async()=>{
 const w=world(),a=await w.join('ana',false),to='novo@largo.test';await a.run('contactStart',{to,proof:password});await a.run('contactConfirm',{to,code:w.code(to)});expect(w.notices).toHaveLength(0);
});
it('metadados de acesso não incluem sessões expiradas nem identificadores de segurança',async()=>{
 const w=world(),a=await w.join('ana'),b=w.browser();await b.run('login',{who:a.email,password});const expired=(await b.session())!;
 w.vault.sessions.patch(expired.id,{seen:w.now()-30*DAY});
 expect(accessOf(w.vault,a.id,w.now())).toEqual({sessions:1,lastAccess:w.now(),two:false});
 closeSessions(w.vault,a.id);expect(accessOf(w.vault,a.id,w.now())).toEqual({sessions:0,two:false});
});
it('apagamento elimina credenciais, passkeys, sessões, push e códigos pendentes da conta',async()=>{
 const w=world(),a=await w.join('ana'),b=w.browser();
 const s=(await a.session())!;
 await b.run('sendCode',{to:a.email,why:'recuperar'});
 w.vault.passkeys.put({id:'simulada',user:a.id,key:'simulada',counter:0,name:'Teste',at:w.now()});
 w.vault.push.put({id:'simulada',user:a.id,session:s.id,sub:'simulada'});
 w.vault.sessions.patch(s.id,{staffProof:true,staffProofAt:w.now()});
 const g=await w.join('bia');expect(w.vault.creds.has(g.id)).toBe(true);
 await a.run('deleteAccount',{handle:'ana',proof:password});
 expect(w.vault.creds.has(a.id)).toBe(false);expect(w.vault.sessions.by('user',a.id)).toHaveLength(0);expect(w.vault.passkeys.by('user',a.id)).toHaveLength(0);expect(w.vault.push.by('user',a.id)).toHaveLength(0);expect(w.vault.codes.all().some(c=>c.data===a.id)).toBe(false);expect(w.vault.creds.has(g.id)).toBe(true);
});

it('mudar a palavra-passe atual por variante NFKC equivalente é recusado; mudança válida revoga sessões e códigos',async()=>{
 const w=world(),a=await w.join('ana'),b=w.browser();
 await b.run('login',{who:a.email,password});await b.run('sendCode',{to:a.email,why:'entrar'});const old=w.code(a.email);
 await expect(a.run('setPassword',{old:password,password:'Ｕ'+password.slice(1)})).rejects.toThrow(/diferente/);
 expect(await b.session()).toBeDefined();
 await a.run('setPassword',{old:password,password:replacement});
 expect(await b.session()).toBeUndefined();
 await expect(b.run('loginCode',{to:a.email,code:old})).rejects.toThrow();
 await expect(b.run('login',{who:a.email,password})).rejects.toThrow();
 expect(await b.run('login',{who:a.email,password:replacement})).toMatchObject({ok:true});
 await b.run('sendCode',{to:a.email,why:'recuperar'});
 await expect(b.run('reset',{to:a.email,code:w.code(a.email),password:replacement})).rejects.toThrow(/diferente/);
});

it('produção só cria o primeiro administrador através de contacto configurado, verificado e adulto',async()=>{
 const w=world('ana@largo.test'),a=await w.join('ana',false),b=await w.join('bia');
 expect(w.db.users.get(a.id)?.role).toBe('pessoa');expect(w.db.users.get(b.id)?.role).toBe('pessoa');
 await expect(b.run('contactConfirm',{to:a.email,code:w.code(a.email)})).rejects.toThrow();
 await a.run('contactConfirm',{to:a.email,code:w.code(a.email)});
 expect(w.db.users.get(a.id)?.role).toBe('admin');expect(staffSessionVerified(w.vault,(await a.session())!,w.now())).toBe(false);
 const m=world('menor@largo.test'),c=m.browser();
 const young=await c.run('register',{termsVersion:TERMS,name:'Menor sintético',handle:'menor',birth:'2010-01-01',contact:'menor@largo.test',password});
 await c.run('contactConfirm',{to:'menor@largo.test',code:m.code('menor@largo.test')});expect(m.db.users.get(young.user)?.role).toBe('pessoa');
});

// As respostas públicas não revelam a existência de conta ou de código pendente.
it('entrada/recuperação por código uniformizam inexistente, errado, expirado e consumido',async()=>{
 const w=world(),a=await w.join('ana'),b=w.browser(),missing='ausente@largo.test';
 const failure=async(op:'loginCode'|'reset',to:string,code:string)=>{
   try{if(op==='reset')await b.run('reset',{to,code,password:replacement});else await b.run('loginCode',{to,code});}catch(e){return {message:(e as Error).message,code:(e as {code?:string}).code};}
   throw Error('A tentativa não devia ter sucesso.');
 };
 for(const [op,why] of [['loginCode','entrar'],['reset','recuperar']] as const){
   await b.run('sendCode',{to:a.email,why});const real=w.code(a.email),bad=real==='000000'?'111111':'000000';
   const same=await failure(op,missing,bad);expect(await failure(op,a.email,bad)).toEqual(same);
   expect(w.vault.codes.get(why+':'+a.email)?.tries).toBe(1);
   w.onHit(k=>{if(k.startsWith('usar-codigo-conta:'))throw new Fault('Limite por conta.','limite');});
   expect(await failure(op,a.email,real)).toEqual(same);
   expect(w.vault.codes.get(why+':'+a.email)?.tries).toBe(1);
   w.onHit();
   w.advance(10*MIN);expect(await failure(op,a.email,real)).toEqual(same);
   await b.run('sendCode',{to:a.email,why});const usable=w.code(a.email);
   if(op==='reset')await b.run('reset',{to:a.email,code:usable,password:replacement});else await b.run('loginCode',{to:a.email,code:usable});
   expect(await failure(op,a.email,usable)).toEqual(same);
 }
 expect(await b.run('login',{who:a.email,password:replacement})).toMatchObject({ok:true});
});

it('desativar elimina autorizações antigas, códigos e push; apenas nova autenticação reativa', async()=>{
 const w=world(),a=await w.join('ana'),b=w.browser();await b.run('login',{who:a.email,password});
 const sa=(await a.session())!,sb=(await b.session())!;await b.run('sendCode',{to:a.email,why:'entrar'});
 w.vault.push.put({id:'sintetica',user:a.id,session:sb.id,sub:'sintetica'});
 const x=()=>({db:w.db,env:w.env,me:a.id,now:w.now()});
 await call(x(),'deactivate',undefined);
 expect(w.db.users.get(a.id)?.status).toBe('desativada');
 expect(w.vault.sessions.by('user',a.id)).toEqual([]);expect(w.closed).toEqual(expect.arrayContaining([sa.id,sb.id]));
 expect(w.vault.push.by('user',a.id)).toEqual([]);expect(w.vault.codes.all().some(r=>r.data===a.id)).toBe(false);
 await expect(call(x(),'getMe',undefined)).rejects.toMatchObject({code:'entrar'});
 await expect(call(x(),'publish',{text:'Teste',media:[],audience:'publico'})).rejects.toMatchObject({code:'entrar'});
 await expect(b.run('security',nil)).rejects.toMatchObject({code:'entrar'});
 // Simula uma linha de sessão antiga presente antes da correção.
 w.vault.sessions.put(sb);
 expect((await b.run('state',nil)).me).toBeUndefined();
 await expect(b.run('switchTo',{user:a.id})).rejects.toMatchObject({code:'entrar'});
 await expect(b.run('security',nil)).rejects.toMatchObject({code:'entrar'});
 const c=w.browser();await c.run('login',{who:a.email,password});
 expect(w.db.users.get(a.id)?.status).toBe('ativa');expect(await b.session()).toBeUndefined();expect(await c.session()).toBeDefined();
});
it('contas suspensas ou em memória não descobrem contactos nem ativam push, mas podem gerir a segurança',async()=>{
 const w=world(),a=await w.join('ana'),b=await w.join('bia');
 const enc=(n:number,v=1)=>btoa(String.fromCharCode(...new Uint8Array(n).fill(v))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const sub=JSON.stringify({endpoint:'https://fcm.googleapis.com/fcm/send/sintetico',keys:{auth:enc(16),p256dh:enc(65,4)}});
 // O contacto conhecido é visível em condições normais, depois não é pesquisável.
 expect(await a.run('matchContacts',{contacts:[b.email]})).toHaveLength(1);
 w.db.users.patch(a.id,{status:'suspensa'});
 await expect(a.run('matchContacts',{contacts:[b.email]})).rejects.toMatchObject({code:'proibido'});
 await expect(a.run('pushOn',{sub})).rejects.toMatchObject({code:'proibido'});
 expect(await a.run('security',nil)).toMatchObject({password:true});
 w.db.users.patch(a.id,{status:'ativa',memorial:{at:w.now()}});
 await expect(a.run('matchContacts',{contacts:[b.email]})).rejects.toMatchObject({code:'proibido'});
 await expect(a.run('pushOn',{sub})).rejects.toMatchObject({code:'proibido'});
 expect(w.vault.push.by('user',a.id)).toEqual([]);
});

it('mudar conta no mesmo navegador desassocia avisos antigos sem terminar as sessões nem afetar outro aparelho',async()=>{
 const w=world(),a=await w.join('ana'),b=await w.join('bia'),other=w.browser();
 await other.run('login',{who:a.email,password});
 const endpoint='https://fcm.googleapis.com/fcm/send/browser',otherEndpoint='https://fcm.googleapis.com/fcm/send/other',enc=(n:number,v:number)=>btoa(String.fromCharCode(...new Uint8Array(n).fill(v))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const sub=(endpoint:string)=>JSON.stringify({endpoint,keys:{auth:enc(16,1),p256dh:enc(65,4)}});
 await a.run('pushOn',{sub:sub(endpoint)});
 await other.run('pushOn',{sub:sub(otherEndpoint)});
 const previous=await a.session();
 await a.run('login',{who:b.email,password}); // acrescenta segunda conta ao navegador
 expect(w.vault.push.all().some(s=>s.session===previous!.id)).toBe(false);
 expect(await a.run('pushStatus',{endpoint})).toEqual({on:false});
 expect(await other.run('pushStatus',{endpoint:otherEndpoint})).toEqual({on:true});
 expect(w.vault.sessions.by('user',a.id)).toHaveLength(2);
 await a.run('pushOn',{sub:sub(endpoint)});
 expect(await a.run('pushStatus',{endpoint})).toEqual({on:true});
 await a.run('switchTo',{user:a.id});
 expect(await a.run('pushStatus',{endpoint})).toEqual({on:false});
 expect(await other.run('pushStatus',{endpoint:otherEndpoint})).toEqual({on:true});
 expect(w.vault.sessions.by('user',b.id)).toHaveLength(2);
 await a.run('pushOn',{sub:sub(endpoint)});
 expect(await a.run('pushStatus',{endpoint})).toEqual({on:true});
 await expect(w.browser().run('pushStatus',{endpoint})).rejects.toMatchObject({code:'entrar'});
});

it('uma alteração concorrente da conta impede reativar os avisos da sessão anterior',async()=>{
 const w=world(),a=await w.join('ana'),s=(await a.session())!;
 const enc=(n:number,v:number)=>btoa(String.fromCharCode(...new Uint8Array(n).fill(v))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const sub=JSON.stringify({endpoint:'https://fcm.googleapis.com/fcm/send/browser',keys:{auth:enc(16,1),p256dh:enc(65,4)}});
 w.onHit(key=>{if(key===`push:${a.id}`)w.vault.sessions.patch(s.id,{pushEpoch:1});});
 await expect(a.run('pushOn',{sub})).rejects.toMatchObject({code:'proibido'});
 expect(w.vault.push.size).toBe(0);
});
