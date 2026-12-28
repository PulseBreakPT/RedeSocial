import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assetlinks} from './assetlinks.mjs';
import {DAL_URL,verifyAssetlinks} from './verify-assetlinks.mjs';
const a=Array.from({length:32},(_,i)=>i.toString(16).padStart(2,'0')).join(':');
const b=Array.from({length:32},(_,i)=>(i+32).toString(16).padStart(2,'0')).join(':');
const approved=()=>assetlinks(a,b);
function response(body=JSON.stringify(approved()),init={},url=DAL_URL){
  const r=new Response(body,{status:200,headers:{'content-type':'application/json'},...init});
  Object.defineProperty(r,'url',{value:url}); return r;
}
test('associação exata, sem credenciais, sem redirecionamentos e com espaços permitidos',async()=>{
  const x=approved();
  let calls=0;
  const result=await verifyAssetlinks([a,b],async(url,opt)=>{
    calls++;assert.equal(url,DAL_URL);assert.equal(opt.redirect,'manual');assert.equal(opt.credentials,'omit');
    assert.equal(opt.method,'GET');assert.deepEqual(opt.headers,{Accept:'application/json'});
    return response(JSON.stringify(x,null,2));
  });
  assert.equal(calls,1);assert.deepEqual(result,{url:DAL_URL,status:200,package:'pt.lusorae.app',certificateCount:2});
});
test('rejeita entrada inválida antes de qualquer pedido',async()=>{
  let called=false;await assert.rejects(verifyAssetlinks(['PREENCHER'],()=>{called=true;}));assert.equal(called,false);
});
test('HTTP não 200, redirecionamento, outro host, MIME e autenticação são bloqueados',async()=>{
  for(const r of [
    response('',{status:401}),response('',{status:302,headers:{location:DAL_URL}}),response(undefined,{},'https://www.lusorae.pt/.well-known/assetlinks.json'),
    response(undefined,{headers:{'content-type':'text/html'}}),
    ...['location','www-authenticate','set-cookie','set-cookie2'].map(k=>response(undefined,{headers:{'content-type':'application/json',[k]:'sintético'}}))
  ])await assert.rejects(verifyAssetlinks([a,b],async()=>r));
});
test('rejeita certificados a mais, em falta, duplicados, outros pacotes e declarações extras',async()=>{
  const changes=[
    x=>x[0].target.sha256_cert_fingerprints.pop(),
    x=>x[0].target.sha256_cert_fingerprints.push(a.toUpperCase()),
    x=>x[0].target.sha256_cert_fingerprints[0]='INVALIDO',
    x=>x[0].target.package_name='pt.outro.app',
    x=>x[0].relation.push('delegate_permission/common.get_login_creds'),
    x=>x.push({include:'https://example.test/assetlinks.json'}),
    x=>x[0].unexpected=true
  ];
  const duplicate=JSON.stringify(approved()).replace('"package_name":','"package_name":"pt.outro.app","package_name":');
  await assert.rejects(verifyAssetlinks([a,b],async()=>response(duplicate)));
  for(const change of changes){const x=approved();change(x);await assert.rejects(verifyAssetlinks([a,b],async()=>response(JSON.stringify(x))));}
});
test('rejeita JSON inválido e limite de tamanho, incluindo sem content-length',async()=>{
  for(const r of [response('{'),response(' '.repeat(32769)),response(undefined,{headers:{'content-type':'application/json','content-length':'32769'}})])await assert.rejects(verifyAssetlinks([a,b],async()=>r));
});

test('modalidade Play híbrida com três certificados exige o conjunto exato',async()=>{
  const c=Array.from({length:32},(_,i)=>(i+64).toString(16).padStart(2,'0')).join(':');
  const expected=[a,b,c];
  const generated=assetlinks(...expected);
  const result=await verifyAssetlinks(expected,async()=>response(JSON.stringify(generated)));
  assert.equal(result.certificateCount,3);
  for(const missing of expected){
    const changed=assetlinks(...expected.filter(value=>value!==missing));
    await assert.rejects(verifyAssetlinks(expected,async()=>response(JSON.stringify(changed))));
  }
  const replaced=assetlinks(a,b,Array.from({length:32},(_,i)=>(i+96).toString(16).padStart(2,'0')).join(':'));
  await assert.rejects(verifyAssetlinks(expected,async()=>response(JSON.stringify(replaced))));
});
