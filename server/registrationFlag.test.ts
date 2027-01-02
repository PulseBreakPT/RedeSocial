// @vitest-environment node
import {describe,expect,it,vi} from 'vitest';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from './app';
import {createReviewSecrets,reviewConfig} from './reviewWorkspace';
import {TERMS} from '../core/terms';
import {OWNER_MISSING} from '../src/legal/dono';
import {publicRootConfig} from './publicRoot';

describe('Fecho de inscrições pela configuração de arranque',()=>{
 it('as flags do servidor normal são independentes da configuração de revisão',async()=>{
  vi.stubEnv('LUSORAE_REGISTRATION_CLOSED','1');vi.stubEnv('LUSORAE_PUBLIC_ROOT_LANDING','/var/www/lusorae-public/index.html');vi.resetModules();
  try{const c=(await import('./config')).config;expect(c.registrationClosedByConfig).toBe(true);expect(c.publicRootLanding).toBe('/var/www/lusorae-public/index.html');const review=reviewConfig(join(tmpdir(),'fixture-state'),join(tmpdir(),'fixture-web'),createReviewSecrets(),0);expect(review.registrationClosedByConfig).toBe(false);expect(review.publicRootLanding).toBeUndefined();expect(publicRootConfig(review,'https://lusorae.pt')).toBeUndefined();expect(()=>publicRootConfig({...review,production:true,registrationClosedByConfig:true,publicRootLanding:'/fixture-invalid/index.html'},'https://lusorae.pt')).toThrow();}
  finally{vi.unstubAllEnvs();vi.resetModules();}
 });
 it.each([[undefined,false],['0',false],['1',true]] as const)('interpreta %s sem alterar outros ambientes',async(v,want)=>{
  vi.stubEnv('LUSORAE_REGISTRATION_CLOSED',v);vi.resetModules();try{expect((await import('./config')).config.registrationClosedByConfig).toBe(want);}finally{vi.unstubAllEnvs();vi.resetModules();}
 });
 it.each([[undefined,OWNER_MISSING],['0',false],['1',true]] as const)('em produção, sem responsável identificado, %s fecha ou não as contas novas',async(v,want)=>{
  vi.stubEnv('NODE_ENV','production');vi.stubEnv('LUSORAE_REGISTRATION_CLOSED',v);vi.resetModules();try{expect((await import('./config')).config.registrationClosedByConfig).toBe(want);}finally{vi.unstubAllEnvs();vi.resetModules();}
 });
 it.each(['','true','false','2',' 1'])('rejeita configuração inválida %s sem expor o valor',async(v)=>{
  vi.stubEnv('LUSORAE_REGISTRATION_CLOSED',v);vi.resetModules();try{await expect(import('./config')).rejects.toThrow('LUSORAE_REGISTRATION_CLOSED deve ser 0 ou 1, ou ficar ausente.');}finally{vi.unstubAllEnvs();vi.resetModules();}
 });
 it('servidor reiniciado em modo fechado preserva uma sessão existente e impede nova inscrição',async()=>{
  const root=mkdtempSync(join(tmpdir(),'lusorae-flag-')),web=join(root,'web');mkdirSync(web);writeFileSync(join(web,'index.html'),'Ensaio');
  const cfg=reviewConfig(join(root,'state'),web,createReviewSecrets(),0),origin='https://lusorae.pt',sent:string[]=[],landing=join(root,'landing.html'),landingBytes=readFileSync('docs/seguranca/assets/lusorae-public-landing.html');writeFileSync(landing,landingBytes);
  const services={deliver:async(_to:string,_subject:string,body:string)=>{sent.push(body);},weather:async(city:string)=>({city,lost:true as const})};
  let app=await start(cfg,services);let cookie='';const post=async(path:string,body:unknown,authenticated=true)=>{const r=await fetch('http://127.0.0.1:'+app.port+'/api/auth/'+path,{method:'POST',headers:{host:'lusorae.pt',origin,'x-forwarded-proto':'https','content-type':'application/json',...(authenticated&&{cookie})},body:JSON.stringify(body)});if(authenticated)for(const c of r.headers.getSetCookie())cookie=c.split(';')[0]!;return r;};
  const payload={termsVersion:TERMS,name:'Pessoa sintética',handle:'ensaio',birth:'1990-01-01',contact:'ensaio@largo.test',password:'Palavra de teste fictícia extensa 123'};
  try{const before=await post('state',{});expect(before.status).toBe(200);expect(await before.json()).toMatchObject({registrationClosed:false});const r=await post('register',payload);expect(r.status).toBe(200);const user=(await r.json()).user;const code=/Código: (\d{6})/.exec(sent.at(-1)!)![1]!;expect((await post('contactConfirm',{to:payload.contact,code})).status).toBe(200);const oldCookie=cookie;await app.stop();app=await start({...cfg,production:false,publicRootLanding:landing,registrationClosedByConfig:true},services);
    expect(app.db.site.has('contas')).toBe(false);const n=sent.length;const state=await post('state',{},false);expect(state.status).toBe(200);expect(await state.json()).toMatchObject({registrationClosed:true,accounts:[]});expect(cookie).toBe(oldCookie);
    const home=async(authenticated=false)=>fetch('http://127.0.0.1:'+app.port+'/',{headers:{host:'lusorae.pt','x-forwarded-proto':'https',...(authenticated&&{cookie})}});const visitor=await home();expect(visitor.status).toBe(200);expect(Buffer.from(await visitor.arrayBuffer())).toEqual(landingBytes);expect(visitor.headers.get('cache-control')).toBe('no-store');const own=await home(true);expect(own.status).toBe(200);expect(await own.text()).toBe('Ensaio');
    const existing=await post('state',{});expect(existing.status).toBe(200);expect(await existing.json()).toMatchObject({registrationClosed:true,me:user});
    const blocked=await post('register',{...payload,handle:'outra',contact:'outra@largo.test'},false);expect(blocked.status).toBe(403);expect(app.db.users.size).toBe(1);expect(app.vault.creds.size).toBe(1);expect(sent).toHaveLength(n);expect(app.db.site.has('contas')).toBe(false);
    expect((await post('login',{who:payload.contact,password:payload.password})).status).toBe(200);
  }finally{await app.stop();rmSync(root,{recursive:true,force:true});}
 },30000);
});
