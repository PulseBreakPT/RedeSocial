import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {consistentRelease,validateLanding,syncLanding} from './public-landing-sync.mjs';
const html=readFileSync(new URL('../docs/seguranca/assets/lusorae-public-landing.html',import.meta.url));
const sha='a'.repeat(40),state={privateRelease:'/opt/lusorae/releases/'+sha,demoRelease:'/var/www/lusorae-demo-releases/'+sha,privateMarker:'2026-12-28T00:00:00Z '+sha,demoMarker:'2026-12-28T00:00:00Z '+sha};
const digest=b=>createHash('sha256').update(b).digest('hex');
test('aceita só a página canónica e a mesma release validada nos dois lados',()=>{
 assert.equal(consistentRelease(state),sha); assert.equal(validateLanding(html),digest(html));
 for(const st of [{...state,demoMarker:'x '+ 'b'.repeat(40)},{...state,demoRelease:'/x/'+'b'.repeat(40)},{...state,privateMarker:''}])assert.equal(consistentRelease(st),undefined);
 for(const candidate of [html.toString().replace('/entrar','https://example.test/'), html.toString().replace('</body>','<script>alert(1)</script></body>'),html.toString().replace('</body>','<img src="/x"></body>'),html.toString().replace('</body>','<a href=https://example.test/>extra</a></body>'),html.toString().replace('</body>','<svg><use href=https://example.test/a.svg#x /></svg></body>'),html.toString().replace('noindex,nofollow','index,follow'),html.toString().replace('reservado a pessoas autorizadas','livre'),html.toString().replace('<main>','<main onclick="x()">')])assert.throws(()=>validateLanding(Buffer.from(candidate)));
});
test('sem promoção parcial, e rollback atómico se HTTP ou barreira falhar',()=>{
 const dir=mkdtempSync(join(tmpdir(),'landing-test-')),source=join(dir,'new.html'),target=join(dir,'index.html'),old=Buffer.from('página anterior');
 try{writeFileSync(source,html);writeFileSync(target,old);
 assert.throws(()=>syncLanding({source,target,state:{...state,demoMarker:'outro'},verify:()=>true}));assert.deepEqual(readFileSync(target),old);
 assert.throws(()=>syncLanding({source,target,state,verify:()=>false}));assert.deepEqual(readFileSync(target),old);
 assert.throws(()=>syncLanding({source,target,state,verify:()=>{throw Error('offline');}}));assert.deepEqual(readFileSync(target),old);
 const res=syncLanding({source,target,state,verify:h=>digest(readFileSync(target))===h});assert.equal(res.changed,true);assert.deepEqual(readFileSync(target),html);
 assert.equal(syncLanding({source,target,state,verify:()=>true}).changed,false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
