// @vitest-environment node
// Synthetic independent instances, direct loopback requests; does not implement gateway proof.
import {afterAll,beforeAll,expect,it} from 'vitest';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {beginReviewWorkspace,createReviewSecrets,reviewConfig,FIXTURES} from './reviewWorkspace';
import {reviewCookieScope} from './reviewPrefix';
import {REVIEW_BASE} from '../core/reviewPrefix';
import {TERMS} from '../core/terms';
type Run=Awaited<ReturnType<typeof beginReviewWorkspace>>;
const root=mkdtempSync(join(tmpdir(),'lusorae-prefix-cookie-')),secrets={normal:createReviewSecrets(),review:createReviewSecrets()};
let normal:Run,review:Run;
const origin='https://lusorae.pt';
function browser(runtime:Run){
 let cookie='';
 const req=async(path:string,body:unknown,override?:string)=>{const r=await fetch('http://127.0.0.1:'+runtime.app.port+path,{method:'POST',headers:{host:'lusorae.pt',origin,'x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1',cookie:override??cookie,'content-type':'application/json'},body:JSON.stringify(body??null)});const sc=r.headers.getSetCookie().at(-1);if(sc)cookie=sc.split(';')[0]!;return r;};
 return {req,cookie:()=>cookie};
}
async function enroll(runtime:Run,pass:string){
 const b=browser(runtime),email=FIXTURES.principal.handle+'@example.invalid';
 expect((await b.req('/api/auth/register',{name:'Pessoa sintética',handle:FIXTURES.principal.handle,birth:'1990-01-01',contact:email,password:pass,termsVersion:TERMS})).status).toBe(200);
 const code=runtime.inbox.code('principal')!;
 expect((await b.req('/api/auth/contactConfirm',{to:email,code})).status).toBe(200);
 expect((await b.req('/api/auth/logout',{all:true})).status).toBe(200);
}
beforeAll(async()=>{
 const web=join(root,'web');mkdirSync(web);writeFileSync(join(web,'index.html'),'fixture');
 normal=await beginReviewWorkspace({dir:join(root,'ordinary'),web,secrets:secrets.normal,port:0});review=await beginReviewWorkspace({dir:join(root,'review'),web,secrets:secrets.review,port:0,prefixMode:true});
 await enroll(normal,secrets.normal.passwords.principal);await enroll(review,secrets.review.passwords.principal);
});
afterAll(async()=>{try{await Promise.all([normal?.app.stop(),review?.app.stop()]);}finally{rmSync(root,{recursive:true,force:true});}});
it('prod cookie normal fica igual; prefixo review tem cookie diferente, Path limitado e sem cross-use',async()=>{
 const a=browser(normal),b=browser(review);
 const n=await a.req('/api/auth/login',{who:FIXTURES.principal.handle,password:secrets.normal.passwords.principal}),r=await b.req('/api/auth/login',{who:FIXTURES.principal.handle,password:secrets.review.passwords.principal});
 expect(n.status).toBe(200);expect(r.status).toBe(200);
 expect(n.headers.getSetCookie()[0]).toMatch(/^__Host-contas=.*; Path=\/; HttpOnly; Secure$/);
 expect(r.headers.getSetCookie()[0]).toContain('; Path='+REVIEW_BASE+'; HttpOnly; Secure');expect(r.headers.getSetCookie()[0]).toMatch(/^__Secure-lusorae-review-contas=/);
 const nc=a.cookie(),rc=b.cookie();
 expect((await a.req('/api/rpc/getMe',null)).status).toBe(200);expect((await b.req('/api/rpc/getMe',null)).status).toBe(200);
 expect((await a.req('/api/rpc/getMe',null,rc)).status).toBe(401);expect((await b.req('/api/rpc/getMe',null,nc)).status).toBe(401);
 expect((await a.req('/api/rpc/getMe',null,rc.replace('__Secure-lusorae-review-contas','__Host-contas'))).status).toBe(401);
 expect((await b.req('/api/rpc/getMe',null,nc.replace('__Host-contas','__Secure-lusorae-review-contas'))).status).toBe(401);
 const out=await b.req('/api/auth/logout',{all:true});expect(out.headers.getSetCookie()[0]).toContain('__Secure-lusorae-review-contas=; Max-Age=0; SameSite=Lax; Path='+REVIEW_BASE);
 expect((await a.req('/api/rpc/getMe',null,nc)).status).toBe(200);
});
it('modo prefixo não admite ligações e serviços reais nem ativação acidental por config default',()=>{
 const cfg=reviewConfig(join(root,'other'),join(root,'web'),createReviewSecrets(),0,true);
 expect(reviewCookieScope(cfg,origin)).toMatchObject({path:REVIEW_BASE,account:'__Secure-lusorae-review-contas'});
 expect(reviewCookieScope({...cfg,reviewPrefix:undefined},origin)).toBeUndefined();
 expect(()=>reviewCookieScope(cfg,'https://other.invalid')).toThrow();
 expect(()=>reviewCookieScope({...cfg,database:'postgres://synthetic.invalid/fixture'},origin)).toThrow();
 expect(()=>reviewCookieScope({...cfg,smtp:'smtps://synthetic.invalid'},origin)).toThrow();
 expect(()=>reviewCookieScope({...cfg,backupDir:'/synthetic/other-backup'},origin)).toThrow();
 expect(()=>reviewCookieScope({...cfg,mediaInDb:true},origin)).toThrow();
 expect(()=>reviewCookieScope({...cfg,publicRootLanding:'/synthetic/index.html'},origin)).toThrow();
 expect(()=>reviewCookieScope({...cfg,google:{id:'fixture',secret:'fixture'}},origin)).toThrow();
});
