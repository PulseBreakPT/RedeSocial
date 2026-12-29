// Ensaio de contrato apenas. Modelo loopback de um resultado de sessão já
// verificado por um mecanismo independente (NÃO implementa autenticação).
// Não instalado, sem credenciais, browser, Nginx ou dados reais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { validateLanding } from '../../scripts/public-landing-sync.mjs';
const landing=readFileSync(new URL('../../docs/seguranca/assets/lusorae-public-landing.html',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const expected=validateLanding(landing);
const shell='moldura app SINTÉTICA; nenhuma publicação ou dado';
const entry='entrada app SINTÉTICA';
const unavailable='verificação de sessão indisponível';

// Contrato desejado, não origem de autorização. A variável de teste que fornece
// o resultado não deriva de headers, cookies, URL, IP nem inputs do visitante.
function decideRoot(proof,staticAlways=false){
 if(staticAlways)return {status:200,body:landing};
 if(proof==='confirmed')return {status:200,body:Buffer.from(shell)};
 if(proof==='anonymous')return {status:200,body:landing};
 return {status:503,body:Buffer.from(unavailable)};
}
async function model(use){
 let proof='anonymous',staticAlways=false;
 const http=createServer((q,r)=>{
  const send=({status,body,location})=>{r.writeHead(status,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow',...(location&&{location})});r.end(q.method==='HEAD'?undefined:body);};
  if(q.method!=='GET'&&q.method!=='HEAD')return send({status:405,body:'Método indisponível'});
  if(q.url==='/')return send(decideRoot(proof,staticAlways));
  if(q.url==='/entrar')return send({status:200,body:entry});
  if(q.url==='/fixture-oauth-return')return send({status:303,body:'retorno sintético',location:'/'});
  return send({status:404,body:'não encontrado'});
 });
 await new Promise((ok,no)=>{http.once('error',no);http.listen(0,'127.0.0.1',ok);});
 try{
  const origin=`http://127.0.0.1:${http.address().port}`,get=(path,opts={})=>fetch(origin+path,{redirect:'manual',...opts});
  await use({get,proof:value=>{proof=value;},staticAlways:value=>{staticAlways=value;}});
 }finally{await new Promise(ok=>http.close(ok));}
}

test('a landing incondicional reproduz a perda do Início no regresso de sessão legítima',async()=>model(async m=>{
 m.proof('confirmed');m.staticAlways(true);
 const res=await m.get('/');assert.equal(res.status,200);assert.equal(hash(Buffer.from(await res.arrayBuffer())),expected);assert.notEqual(hash(Buffer.from(shell)),expected);
}));
test('raiz anónima mantém bytes/versionamento da landing e /entrar abre sem desafio',async()=>model(async m=>{
 const res=await m.get('/');assert.equal(res.status,200);assert.equal(hash(Buffer.from(await res.arrayBuffer())),expected);
 assert.equal(res.headers.has('www-authenticate'),false);assert.equal(res.headers.has('set-cookie'),false);assert.equal(res.headers.get('cache-control'),'no-store');
 const head=await m.get('/',{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
 const login=await m.get('/entrar');assert.equal(login.status,200);assert.equal(await login.text(),entry);assert.equal(login.headers.has('www-authenticate'),false);
}));
test('prova sintética confirmada permite Início no regresso normal, refresh e callback OAuth modelado; logout regressa à landing',async()=>model(async m=>{
 m.proof('confirmed');
 for(let i=0;i<2;i++){const res=await m.get('/');assert.equal(res.status,200);assert.equal(await res.text(),shell);assert.equal(res.headers.get('cache-control'),'no-store');}
 const callback=await m.get('/fixture-oauth-return');assert.equal(callback.status,303);assert.equal(callback.headers.get('location'),'/');
 assert.equal(await (await m.get(callback.headers.get('location'))).text(),shell);
 m.proof('anonymous');const res=await m.get('/');assert.equal(hash(Buffer.from(await res.arrayBuffer())),expected);
}));
test('ausência de prova: headers ficcionais não deslocam a landing e erro de verificação não concede shell',async()=>model(async m=>{
 const headers={cookie:'fixture=none','x-fixture-session':'confirmed','x-review':'fixture-only'};
 const anon=await m.get('/',{headers});assert.equal(hash(Buffer.from(await anon.arrayBuffer())),expected);
 for(const value of ['unknown','error']){m.proof(value);const res=await m.get('/',{headers});assert.equal(res.status,503);assert.equal(await res.text(),unavailable);assert.equal(res.headers.get('cache-control'),'no-store');}
}));
