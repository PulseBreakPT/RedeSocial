// @vitest-environment node
// Synthetic accounts and local HTTP only. OAuth exchange is a mock, never contacted externally.
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {TERMS} from '../core/terms';
import {config} from './config';
import {publicRootConfig,LANDING_CSP} from './publicRoot';
import {start} from './app';
const mock=vi.hoisted(()=>({exchange:vi.fn(async()=>({sub:'synthetic-provider-id',email:'fixture@example.invalid',name:'Pessoa sintética'}))}));
vi.mock('./services',async importOriginal=>({...await importOriginal<typeof import('./services')>(),exchange:mock.exchange}));
const dir=mkdtempSync(join(tmpdir(),'lusorae-root-selection-')),origin='https://public.example.invalid',landing=join(dir,'landing.html');
const source=resolve('docs/seguranca/assets/lusorae-public-landing.html'),bytes=readFileSync(source),hash=(v:Buffer)=>createHash('sha256').update(v).digest('hex');
const shell=Buffer.from('<!doctype html><html lang="pt-PT"><title>Shell sintético</title><p>Sem dados privados.</p></html>');
const password='Fixture!'+randomBytes(32).toString('hex'),mails:{to:string;body:string}[]=[];
let normal:Awaited<ReturnType<typeof start>>,review:Awaited<ReturnType<typeof start>>;
async function isolated(name:string,enable:boolean){
 const data=join(dir,name),web=join(data,'web');mkdirSync(web,{recursive:true});writeFileSync(join(web,'index.html'),shell);
 // Local fixture intentionally uses a non-production config and owner-owned
 // file; TLS, proxy, limits, adult beta, origins and data isolation are real.
 return start({...config,production:false,adultBetaOnly:true,port:0,bindHost:'127.0.0.1',url:origin,extraOrigins:[],trustProxy:true,trustedProxyIPs:['127.0.0.1','::1'],proxyPrivate:false,
   dir:data,media:join(data,'media'),web,database:undefined,expectedDatabaseBackend:'sqlite',mediaInDb:false,backupDir:undefined,backupKey:undefined,otpKey:randomBytes(32).toString('hex'),totpKey:randomBytes(32).toString('hex'),
   admin:undefined,allowFirstAdmin:false,limits:true,smtp:undefined,from:'',twilio:undefined,google:{id:'fixture-client',secret:'fixture-secret'},apple:undefined,ai:undefined,ice:[],turn:undefined,childSafetyAlerts:false,
   publicRootLanding:enable?landing:undefined},{deliver:async(to,_subject,body)=>{mails.push({to,body});},weather:async()=>({city:'synthetic',lost:true})});
}
function browser(app=normal){
 const jar=new Map<string,string>();
 const cookie=()=>[...jar].map(([k,v])=>k+'='+v).join('; ');
 const send=async(path:string,opts:{method?:string;body?:unknown;cookie?:string;headers?:Record<string,string>}={})=>{
  const r=await fetch('http://127.0.0.1:'+app.port+path,{redirect:'manual',method:opts.method??(opts.body===undefined?'GET':'POST'),headers:{host:new URL(origin).host,origin,'x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1',cookie:opts.cookie??cookie(),...opts.headers,...(opts.body!==undefined&&{'content-type':'application/json'})},...(opts.body!==undefined&&{body:JSON.stringify(opts.body)})});
  for(const set of r.headers.getSetCookie()){const pair=set.split(';')[0]!,i=pair.indexOf('=');if(pair.slice(i+1))jar.set(pair.slice(0,i),pair.slice(i+1));else jar.delete(pair.slice(0,i));}
  return r;
 };
 return {send,cookie,auth:(n:string,b:unknown=null)=>send('/api/auth/'+n,{body:b}),rpc:(n:string,b:unknown=null)=>send('/api/rpc/'+n,{body:b})};
}
beforeAll(async()=>{
 copyFileSync(source,landing);normal=await isolated('public',true);review=await isolated('review',false);
 const b=browser();expect((await b.auth('register',{name:'Pessoa sintética',handle:'fixturelocal',birth:'1990-01-01',contact:'fixture@example.invalid',password,termsVersion:TERMS})).status).toBe(200);
 const code=/Código: (\d{6})/.exec(mails.find(m=>m.to==='fixture@example.invalid'&&m.body.includes('Código:'))!.body)![1];
 expect((await b.auth('contactConfirm',{to:'fixture@example.invalid',code})).status).toBe(200);
 expect((await b.auth('logout',{all:true})).status).toBe(200);
 normal.db.site.put({id:'contas',text:'Inscrições em pausa neste ensaio.',at:Date.now(),by:'fixture'});await normal.settle();
});
afterAll(async()=>{try{await Promise.all([normal?.stop(),review?.stop()]);}finally{rmSync(dir,{recursive:true,force:true});}});
async function assertLanding(r:Response,head=false){
 expect(r.status).toBe(200);expect(r.headers.get('content-security-policy')).toBe(LANDING_CSP);
 expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');expect(r.headers.get('cache-control')).toBe('no-store');expect(r.headers.get('vary')).toBe('Cookie');expect(r.headers.get('content-length')).toBe(String(bytes.length));expect(r.headers.has('www-authenticate')).toBe(false);expect(r.headers.has('set-cookie')).toBe(false);expect(r.headers.has('etag')).toBe(false);
 const data=Buffer.from(await r.arrayBuffer());expect(head?data.length:hash(data)).toBe(head?0:hash(bytes));
}
async function assertShell(r:Response,head=false){
 expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toBe('no-store');expect(r.headers.get('vary')).toBe('Cookie');expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');expect(r.headers.get('content-security-policy')).toContain("default-src 'self'");expect(r.headers.has('www-authenticate')).toBe(false);expect(r.headers.has('set-cookie')).toBe(false);expect(r.headers.has('etag')).toBe(false);
 expect(Buffer.from(await r.arrayBuffer())).toEqual(head?Buffer.alloc(0):shell);
}
it('raiz anónima exata GET/HEAD, sem cache e sem Basic; API e entrada conservadas',async()=>{
 const b=browser();await assertLanding(await b.send('/'));await assertLanding(await b.send('/',{method:'HEAD'}),true);
 await assertLanding(await b.send('/',{headers:{'if-none-match':'"previous-shell"','x-largo-account':'fixture','x-forwarded-user':'fixture'}}));
 expect((await b.send('/entrar')).status).toBe(200);
 const state=await b.auth('state');expect(await state.json()).toMatchObject({accounts:[],registrationClosed:true});
 const denied=await b.rpc('getMe');expect(denied.status).toBe(401);expect(denied.headers.has('www-authenticate')).toBe(false);
 expect((await b.send('/media/synthetic-absent')).status).toBe(404);
});
it('sessão de entrada real abre shell e logout revoga sem revelar estado privado',async()=>{
 const b=browser();expect((await b.auth('login',{who:'fixture@example.invalid',password})).status).toBe(200);
 const stale=b.cookie();await assertShell(await b.send('/'));await assertShell(await b.send('/',{method:'HEAD'}),true);
 await assertShell(await b.send('/',{headers:{'if-none-match':'"previous-landing"'}}));
 expect((await b.rpc('getMe')).status).toBe(200);
 expect((await b.auth('logout',{all:true})).status).toBe(200);await assertLanding(await b.send('/'));await assertLanding(await b.send('/',{cookie:stale}));
});
it('token ausente/malformado/desconhecido e sessão expirada não selecionam shell nem renovam sessão',async()=>{
 const b=browser();
 for(const fake of ['__Host-contas=garbage','__Host-contas='+randomBytes(32).toString('base64url')])await assertLanding(await b.send('/',{cookie:fake}));
 expect((await b.auth('login',{who:'fixture@example.invalid',password})).status).toBe(200);
 const user=normal.db.users.by('handle','fixturelocal')[0]!,s=normal.vault.sessions.by('user',user.id)[0]!;
 normal.vault.sessions.patch(s.id,{seen:Date.now()-2*3_600_000});const previous=normal.vault.sessions.get(s.id)!;
 await assertShell(await b.send('/'));expect(normal.vault.sessions.get(s.id)).toEqual(previous);
 normal.db.users.patch(user.id,{status:'desativada'});try{await assertLanding(await b.send('/'));}finally{normal.db.users.patch(user.id,{status:'ativa'});}
 normal.vault.sessions.patch(s.id,{at:Date.now()-91*86_400_000});const expired=normal.vault.sessions.get(s.id)!;
 await assertLanding(await b.send('/'));expect(normal.vault.sessions.get(s.id)).toEqual(expired);
});
it('retorno OAuth 303 à raiz usa a sessão própria; nenhum pedido real ao fornecedor',async()=>{
 const b=browser(),first=await b.send('/api/oauth/google');expect(first.status).toBe(303);
 const state=new URL(first.headers.get('location')!).searchParams.get('state');expect(state).toBeTruthy();
 const done=await b.send('/api/oauth/google/volta?'+new URLSearchParams({state:state!,code:'synthetic-code'}));
 expect(mock.exchange).toHaveBeenCalledOnce();expect(done.status).toBe(303);expect(done.headers.get('location')).toBe('/');
 await assertShell(await b.send('/'));expect((await b.rpc('getMe')).status).toBe(200);
 expect((await b.auth('logout',{all:true})).status).toBe(200);await assertLanding(await b.send('/'));
});
it('erro de lookup ou ficheiro publicado indisponível falha 503, sem fallback; promoção atómica legítima mantém hash',async()=>{
 const b=browser();expect((await b.auth('login',{who:'fixture@example.invalid',password})).status).toBe(200);
 const spy=vi.spyOn(normal.vault.sessions,'get').mockImplementationOnce(()=>{throw Error('fixture lookup failure');});
 try{const failure=await b.send('/');expect(failure.status).toBe(503);expect(failure.headers.get('cache-control')).toBe('no-store');expect(await failure.text()).not.toContain('Shell sintético');}finally{spy.mockRestore();}
 const anonymous=browser();renameSync(landing,landing+'.old');
 try{const r=await anonymous.send('/');expect(r.status).toBe(503);expect(r.headers.has('www-authenticate')).toBe(false);await assertShell(await b.send('/'));}
 finally{renameSync(landing+'.old',landing);}
 writeFileSync(landing+'.next','invalid');renameSync(landing+'.next',landing);
 try{expect((await anonymous.send('/')).status).toBe(503);}
 finally{copyFileSync(source,landing+'.next');renameSync(landing+'.next',landing);}
 await assertLanding(await anonymous.send('/'));await b.auth('logout',{all:true});
});
it('modo desligado mantém raiz review anterior; produção rejeita origens/caminhos não aprovados',async()=>{
 const b=browser(review),r=await b.send('/');expect(r.status).toBe(200);expect(Buffer.from(await r.arrayBuffer())).toEqual(shell);expect(r.headers.get('cache-control')).toBe('no-cache');
 expect(()=>publicRootConfig({...config,production:true,publicRootLanding:landing,bindHost:'127.0.0.1',trustProxy:true,limits:true},'https://lusorae.pt')).toThrow();
 expect(()=>publicRootConfig({...config,production:true,publicRootLanding:'/var/www/lusorae-public/index.html',bindHost:'127.0.0.1',trustProxy:true,limits:true},'https://review.example.invalid')).toThrow();
 expect(publicRootConfig({...config,production:true,publicRootLanding:'/var/www/lusorae-public/index.html',bindHost:'127.0.0.1',trustProxy:true,limits:true},'https://lusorae.pt')).toBe('/var/www/lusorae-public/index.html');
});

it('mantém o contrato do helper instalado literalmente, sem dependência nova no helper root',()=>{
 const installed=readFileSync(resolve('scripts/public-landing-sync.mjs'),'utf8'),pure=readFileSync(resolve('scripts/public-landing-contract.mjs'),'utf8');
 expect(pure).toContain(installed.slice(installed.indexOf('const links='),installed.indexOf('export function consistentRelease')));
 expect(pure).toContain(installed.slice(installed.indexOf('export function validateLanding'),installed.indexOf('function replaceAtomic')));
});
