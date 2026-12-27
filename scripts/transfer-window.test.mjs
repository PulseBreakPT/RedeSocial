import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assertVisitEvidence,documentLoader,transferWindow} from './transfer-window.mjs';
const request=(t,id,url,at=1,redirectResponse)=>t.observe('Network.requestWillBeSent',{requestId:id,request:{url},timestamp:at,redirectResponse});
const done=(t,id,bytes,at=2)=>t.observe('Network.loadingFinished',{requestId:id,encodedDataLength:bytes,timestamp:at});
test('não considera terminada uma transferência lenta nem perde bytes duplicados',()=>{
 const t=transferWindow('https://localhost:1234');request(t,'a','https://localhost:1234/assets/main.js');request(t,'b','https://localhost:1234/assets/main.js');done(t,'a',150000);
 assert.deepEqual(t.snapshot().pending,['main.js']);assert.equal(t.snapshot().got.length,1);
 done(t,'b',150000,5);assert.deepEqual(t.snapshot().pending,[]);assert.equal(t.snapshot().got.reduce((a,v)=>a+v[1],0),300000);
});
test('falha/cancelamento termina pendência e só inclui o localhost sintético',()=>{
 const t=transferWindow('https://localhost:1234');request(t,'a','https://localhost:1234/styles.css?privado=1');request(t,'b','https://localhost:1235/not-local.js');done(t,'b',50000);
 t.observe('Network.dataReceived',{requestId:'a',encodedDataLength:120});t.observe('Network.loadingFailed',{requestId:'a',timestamp:3});assert.deepEqual(t.snapshot().pending,[]);assert.deepEqual(t.snapshot().aborted,['styles.css']);assert.deepEqual(t.snapshot().got,[['styles.css',120,1,3]]);
});
test('redirecionamentos locais contam os dois pedidos e reset isola a próxima página',()=>{
 const t=transferWindow('https://localhost:1234');request(t,'a','https://localhost:1234/a');request(t,'a','https://localhost:1234/b',2,{encodedDataLength:30});done(t,'a',50,3);
 assert.deepEqual(t.snapshot().got.map(v=>v.slice(0,2)),[['a',30],['b',50]]);t.reset();done(t,'a',200);assert.deepEqual(t.snapshot(),{revision:0,pending:[],got:[],aborted:[]});
});

test('isola o loader novo, sem ignorar pedidos do documento atual ou loader ausente',()=>{
 const t=transferWindow('https://localhost:1234');t.reset('novo');
 t.observe('Network.requestWillBeSent',{requestId:'old',request:{url:'https://localhost:1234/old.js'},timestamp:1,loaderId:'anterior'});
 t.observe('Network.requestWillBeSent',{requestId:'new',request:{url:'https://localhost:1234/new.js'},timestamp:1,loaderId:'novo'});
 request(t,'worker','https://localhost:1234/worker.js');done(t,'new',50);done(t,'old',100);
 assert.deepEqual(t.snapshot().pending,['worker.js']);done(t,'worker',40);
 assert.deepEqual(t.snapshot().got.map(v=>v.slice(0,2)),[['new.js',50],['worker.js',40]]);
});

test('distingue erro real de navegação de ausência de novo documento, sem fingir sucesso',()=>{
 assert.equal(documentLoader('entrar',{loaderId:'novo'}),'novo');
 assert.throws(()=>documentLoader('entrar',{errorText:'net::ERR_ABORTED'}),/ERR_ABORTED/);
 assert.throws(()=>documentLoader('entrar',{frameId:'mesmo'}),/loader ausente/);
 assert.throws(()=>documentLoader('entrar',{loaderId:'novo',errorText:'net::ERR_FAILED'}),/ERR_FAILED/);
});
test('não aprova zero bytes, rede incompleta, métricas ausentes ou pintura não observada',()=>{
 const valid={pending:[],got:[['index.html',2000,1,2]]},paint={pintura:800,maior:4000,salto:0};
 assert.doesNotThrow(()=>assertVisitEvidence('inicio',valid,paint));
 for(const snapshot of [{pending:['x'],got:valid.got},{pending:[],got:[]},{pending:[],got:[['x',0,1,2]]},{pending:[],got:[['x',NaN,1,2]]},{pending:[],got:[['x',2000,2,1]]}])
   assert.throws(()=>assertVisitEvidence('inicio',snapshot,paint),/rede incompleta/);
 for(const p of [{...paint,pintura:0},{...paint,maior:undefined},{...paint,salto:-1},{...paint,pintura:Infinity}])
   assert.throws(()=>assertVisitEvidence('inicio',valid,p),/pintura incompleta/);
});
