import {beforeEach,expect,it,vi} from 'vitest';
import {authCall,createVault,digest,token,type AuthEnv,type AuthIn,type AuthName,type AuthOut} from './auth';
import type {Ctx,Env} from './ctx';
import {createDb} from './store';
import {createUser} from './people';

const webauthn=vi.hoisted(()=>({generateRegistrationOptions:vi.fn(),verifyRegistrationResponse:vi.fn(),generateAuthenticationOptions:vi.fn(),verifyAuthenticationResponse:vi.fn()}));
vi.mock('@simplewebauthn/server',()=>webauthn);

const password='Palavra de ensaio suficientemente extensa 1',replacement='Nova palavra de ensaio suficientemente extensa 2';
const options={challenge:'challenge-sintetico'};
const verified={verified:true,registrationInfo:{credential:{id:'credencial-sintetica',publicKey:new Uint8Array([1,2,3]),counter:0}}};
const deferred=<T>()=>{let resolve!:(t:T)=>void;const promise=new Promise<T>(ok=>resolve=ok);return {promise,resolve};};

beforeEach(()=>{vi.resetAllMocks();webauthn.generateRegistrationOptions.mockResolvedValue(options);webauthn.verifyRegistrationResponse.mockResolvedValue(verified);});

async function world(){
 const db=createDb(),vault=createVault(),now=Date.UTC(2026,0,1,12),env:Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{}};
 const x:Ctx={db,env,me:'',now};
 const user=createUser(x,{name:'Pessoa sintética',handle:'ensaio',birth:'1990-01-01'});
 const secret=token(),session=await digest(secret),hash=(p:string)=>digest('teste:'+p);
 vault.creds.put({id:user.id,hash:await hash(password),ext:[],failed:0,recovery:[]});
 vault.sessions.put({id:session,user:user.id,at:now,seen:now,ua:'Teste',ip:'127.0.0.1'});
 let tokens=[secret],load=()=>import('./passkeys');
 const run=<K extends AuthName>(name:K,input:AuthIn<K>)=>authCall({x,vault,methods:{server:true} as AuthEnv['methods'],tokens,set:v=>{tokens=v;},ua:'Teste',ip:'127.0.0.1',origin:'https://example.invalid',site:'Lusorae',hash,verify:async(p,h)=>await hash(p)===h,deliver:async()=>{},hit:()=>{},closed:()=>{},passkeys:load},name,input) as Promise<AuthOut<K>>;
 return {vault,user:user.id,session,run,setLoader:(next:typeof load)=>{load=next;}};
}

it('uma prova anterior não pode ser reaproveitada se a palavra-passe mudar enquanto as opções são geradas',async()=>{
 const w=await world(),started=deferred<void>(),wait=deferred<typeof options>();
 webauthn.generateRegistrationOptions.mockImplementationOnce(()=>{started.resolve(undefined);return wait.promise;});
 const pending=w.run('passkeyAddStart',{proof:password});
 await started.promise;await w.run('setPassword',{old:password,password:replacement});
 expect(w.vault.sessions.has(w.session)).toBe(true);
 const refused=expect(pending).rejects.toMatchObject({code:'proibido'});wait.resolve(options);await refused;
 expect(w.vault.codes.get('chave:reg:'+w.session)).toBeUndefined();
 expect(w.vault.passkeys.all()).toEqual([]);
});

it('o carregamento assíncrono da biblioteca não renova a autorização de uma prova anterior',async()=>{
 const w=await world(),started=deferred<void>(),wait=deferred<typeof import('./passkeys')>();
 w.setLoader(()=>{started.resolve(undefined);return wait.promise;});
 const pending=w.run('passkeyAddStart',{proof:password});
 await started.promise;await w.run('setPassword',{old:password,password:replacement});
 const refused=expect(pending).rejects.toMatchObject({code:'proibido'});wait.resolve(await import('./passkeys'));await refused;
 expect(webauthn.generateRegistrationOptions).not.toHaveBeenCalled();
 expect(w.vault.codes.get('chave:reg:'+w.session)).toBeUndefined();
});

it('a sessão terminada durante a geração não deixa desafios de inscrição',async()=>{
 const w=await world(),started=deferred<void>(),wait=deferred<typeof options>();
 webauthn.generateRegistrationOptions.mockImplementationOnce(()=>{started.resolve(undefined);return wait.promise;});
 const pending=w.run('passkeyAddStart',{proof:password});
 await started.promise;await w.run('logout',{});
 const refused=expect(pending).rejects.toMatchObject({code:'proibido'});wait.resolve(options);await refused;
 expect(w.vault.codes.get('chave:reg:'+w.session)).toBeUndefined();
});

it('prova atual permite inscrever uma chave e consumir o desafio uma só vez',async()=>{
 const w=await world();
 expect(await w.run('passkeyAddStart',{proof:password})).toEqual(options);
 expect(w.vault.codes.get('chave:reg:'+w.session)).toMatchObject({ownerVersion:0});
 await expect(w.run('passkeyAdd',{response:'{"id":"credencial-sintetica"}',name:'Teste'})).resolves.toEqual({ok:true});
 expect(w.vault.passkeys.by('user',w.user)).toHaveLength(1);
 expect(webauthn.verifyRegistrationResponse).toHaveBeenCalledTimes(1);
 await expect(w.run('passkeyAdd',{response:'{"id":"credencial-sintetica"}',name:'Teste'})).rejects.toThrow();
 expect(webauthn.verifyRegistrationResponse).toHaveBeenCalledTimes(1);
});

it('a mudança de palavra-passe durante a verificação impede guardar a chave antiga',async()=>{
 const w=await world(),started=deferred<void>(),wait=deferred<typeof verified>();
 webauthn.verifyRegistrationResponse.mockImplementationOnce(()=>{started.resolve(undefined);return wait.promise;});
 await w.run('passkeyAddStart',{proof:password});
 const pending=w.run('passkeyAdd',{response:'{"id":"credencial-sintetica"}',name:'Teste'});
 await started.promise;await w.run('setPassword',{old:password,password:replacement});
 const refused=expect(pending).rejects.toMatchObject({code:'proibido'});wait.resolve(verified);await refused;
 expect(w.vault.passkeys.all()).toEqual([]);
 expect(w.vault.codes.get('chave:reg:'+w.session)).toBeUndefined();
 expect(await w.run('passkeyAddStart',{proof:replacement})).toEqual(options);
});
