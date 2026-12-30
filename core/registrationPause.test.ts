import {describe,expect,it} from 'vitest';
import {authCall,createVault,digest,external,sessionOf,type AuthEnv,type AuthIn,type AuthName,type AuthOut} from './auth';
import {createDb} from './store';
import {TERMS} from './terms';
import {person,type Ctx,type Env} from './ctx';
import {call,type Out} from './index';
const password='Palavra de teste fictícia extensa 123';
const data={termsVersion:TERMS,name:'Pessoa sintética',handle:'ensaio',birth:'1990-01-01',contact:'ensaio@largo.test',password};
function fixture(){const db=createDb(),vault=createVault(),sent:string[]=[],now=Date.UTC(2026,0,1,12),env:Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{}};
 const hash=(p:string)=>digest(`teste:${p}`);let hook:(()=>Promise<void>)|undefined;
 function browser(){let tokens:string[]=[];const a=():AuthEnv=>({x:{db,env,me:'',now} satisfies Ctx,vault,methods:{server:true,email:true,sms:true} as AuthEnv['methods'],tokens,set:x=>{tokens=x;},ua:'Teste',ip:'127.0.0.1',origin:'https://largo.test',site:'Largo',hash:async p=>{await hook?.();return hash(p);},verify:async(p,h)=>await hash(p)===h,deliver:async(_to,_subject,body)=>{sent.push(body);},hit:()=>{},closed:()=>{},passkeys:()=>import('./passkeys')});
  return {run:<K extends AuthName>(name:K,i:AuthIn<K>)=>authCall(a(),name,i) as Promise<AuthOut<K>>,social:(sub:string,email?:string)=>external(a(),'google',sub,email,'Pessoa sintética'),session:()=>sessionOf(vault,tokens[0],now)};
 }
 return {db,vault,sent,browser,env,onHash:(f:()=>Promise<void>)=>{hook=f;},pause:()=>db.site.put({id:'contas',text:'Inscrições temporariamente fechadas.',by:'sistema',at:now}),resume:()=>db.site.del('contas')};
}
function deferred(){let release!:()=>void;const promise=new Promise<void>(r=>{release=r;});return {promise,release};}
describe('Pausa de novas contas durante registos em curso',()=>{
 it('revalida a pausa depois da avaliação e do hash, antes de criar conta e credenciais',async()=>{const w=fixture(),b=w.browser(),entered=deferred(),resume=deferred();w.onHash(async()=>{entered.release();await resume.promise;});const pending=b.run('register',data);await entered.promise;w.pause();resume.release();await expect(pending).rejects.toMatchObject({code:'proibido'});expect(w.db.users.size).toBe(0);expect(w.vault.creds.size).toBe(0);expect(w.vault.sessions.size).toBe(0);expect(w.vault.codes.size).toBe(0);expect(w.sent).toEqual([]);expect((await b.run('state',{} as never)).registrationClosed).toBe(true);});
 it('uma pausa que começa durante validação assíncrona da inscrição externa não consome o fluxo nem cria a conta',async()=>{const w=fixture(),b=w.browser(),flow=await b.social('sintetico-externo','externo@largo.test');expect(flow).toHaveProperty('register');if(!('register' in flow))throw Error('Fluxo indisponível');const original=w.vault.codes.all().map(c=>({...c}));const pending=b.run('register',{termsVersion:TERMS,name:'Pessoa sintética',handle:'externo',birth:'1990-01-01',flow:flow.register});w.pause();await expect(pending).rejects.toMatchObject({code:'proibido'});expect(w.db.users.size).toBe(0);expect(w.vault.creds.size).toBe(0);expect(w.vault.sessions.size).toBe(0);expect(w.vault.codes.all()).toEqual(original);expect(w.sent).toEqual([]);});
 it('registos bloqueados não invalidam sessões, entrada existente por palavra-passe ou entrada externa conhecida',async()=>{const w=fixture(),b=w.browser(),created=await b.run('register',data);const known=w.vault.creds.get(created.user)!;w.vault.creds.patch(known.id,{emailOk:true,ext:['google:sintetico-conhecido']});w.pause();expect(await b.session()).toBeDefined();const other=w.browser();await expect(other.run('login',{who:data.contact,password})).resolves.toMatchObject({ok:true,user:created.user});await expect(w.browser().social('sintetico-conhecido')).resolves.toMatchObject({ok:true,user:created.user});await expect(w.browser().run('register',{...data,handle:'outra',contact:'outra@largo.test'})).rejects.toMatchObject({code:'proibido'});expect(w.db.users.size).toBe(1);w.resume();expect((await w.browser().run('state',{} as never)).registrationClosed).toBe(false);await expect(w.browser().run('register',{...data,handle:'outra',contact:'outra@largo.test'})).resolves.toMatchObject({ok:true});expect(w.db.users.size).toBe(2);});
});

it('a configuração de arranque fecha novas inscrições apesar de o travão administrativo estar ausente',async()=>{const w=fixture(),b=w.browser(),created=await b.run('register',data);w.vault.creds.patch(created.user,{emailOk:true,ext:['google:sintetico-conhecido']});w.env.registrationClosedByConfig=true;expect((await w.browser().run('state',{} as never)).registrationClosed).toBe(true);expect(w.db.site.has('contas')).toBe(false);const before=w.sent.length;await expect(w.browser().run('register',{...data,handle:'outra',contact:'outra@largo.test'})).rejects.toMatchObject({code:'proibido'});const x=w.browser(),flow=await x.social('nova-identidade','nova@largo.test');if(!('register' in flow))throw Error('Fluxo indisponível');await expect(x.run('register',{termsVersion:TERMS,name:'Pessoa sintética',handle:'externo',birth:'1990-01-01',flow:flow.register})).rejects.toMatchObject({code:'proibido'});expect(w.db.users.size).toBe(1);expect(w.sent).toHaveLength(before);expect(await b.session()).toBeDefined();await expect(w.browser().social('sintetico-conhecido')).resolves.toMatchObject({ok:true,user:created.user});await expect(w.browser().run('login',{who:data.contact,password})).resolves.toMatchObject({ok:true,user:created.user});w.pause();w.env.registrationClosedByConfig=false;expect((await w.browser().run('state',{} as never)).registrationClosed).toBe(true);w.resume();expect((await w.browser().run('state',{} as never)).registrationClosed).toBe(false);});
it('a localidade canónica escolhida é privada por defeito e uma id desconhecida não cria conta',async()=>{
 const w=fixture(),b=w.browser(),{searchLocalities}=await import('./localidades'),faro=(await searchLocalities('Faro')).find(p=>p.name==='Faro')!;
 expect(faro).toBeDefined();await expect(b.run('register',{...data,localityId:'f:g99999999999'})).rejects.toThrow('Escolhe uma localidade');expect(w.db.users.size).toBe(0);
 const created=await b.run('register',{...data,localityId:faro.id}); const u=w.db.users.get(created.user)!;expect(u.city).toBe('Faro');expect(u.settings.campos?.cidade).toBe('ninguem');
});

it('a localidade indicada no registo não aparece a outra conta nem nas recomendações de pessoas próximas',async()=>{
 const w=fixture(),{searchLocalities}=await import('./localidades'),faro=(await searchLocalities('Faro')).find(p=>p.name==='Faro')!;
 const owner=await w.browser().run('register',{...data,localityId:faro.id}),viewer=await w.browser().run('register',{...data,name:'Segunda pessoa sintética',handle:'segunda',contact:'segunda@largo.test'});
 const x=(me:string):Ctx=>({db:w.db,env:w.env,me,now:Date.UTC(2026,0,1,12)});
 expect(person(x(owner.user),owner.user).city).toBe('Faro');expect(person(x(viewer.user),owner.user)).not.toHaveProperty('city');
 const near=async(city?:string)=>await call(x(viewer.user),'getNear',city?{city}:{}) as Out<'getNear'>;
 expect((await near()).places).not.toContain('Faro');expect((await near('Faro')).people.map(p=>p.id)).not.toContain(owner.user);
 await call(x(owner.user),'updateSettings',{campos:{cidade:'todos'}});
 expect(person(x(viewer.user),owner.user).city).toBe('Faro');expect((await near()).places).toContain('Faro');expect((await near('Faro')).people.map(p=>p.id)).toContain(owner.user);
});
