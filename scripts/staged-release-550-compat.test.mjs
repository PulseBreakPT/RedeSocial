import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const previous='f3f37b4d72bd9a1f45424f98fe314464c58ecd05',root=resolve(import.meta.dirname,'..');
async function load(src,outfile,modern){
 await build({stdin:{contents:"export {createDb,tableOf} from './core/store';"+(modern?"export {jaVedada} from './core/porteiro';":""),resolveDir:src,loader:'ts'},outfile,bundle:true,platform:'node',format:'esm',nodePaths:[join(root,'node_modules')],logLevel:'silent'});
 return import(pathToFileURL(outfile).href);
}
test('linhas legadas preservadas; novas tabelas de perguntas e moderação exigem piso sem downgrade',async()=>{
 const tmp=mkdtempSync(join(tmpdir(),'lusorae-550-compat-'));
 try{
   const old=join(tmp,'old');mkdirSync(old);
   execFileSync('tar',['-xf','-','-C',old],{input:execFileSync('git',['archive',previous,'core'],{cwd:root,maxBuffer:40*1024*1024})});
   const a=await load(old,join(tmp,'old.mjs'),false),b=await load(root,join(tmp,'new.mjs'),true);
   const writes=[],d=a.createDb((table,id,row)=>writes.push({table,id,row:JSON.stringify(row)}));
   d.groups.put({id:'group',privacy:'publico',name:'Sintética'});
   const newer=b.createDb();
   for(const {table,row} of writes)b.tableOf(newer,table).load(JSON.parse(row));
   assert.deepEqual(newer.groups.get('group'),d.groups.get('group'));
   const ask={id:'a',scope:'rede',user:'u',text:'Pergunta sintética',at:10,state:'fila'};
   newer.asks.put(ask);assert.deepEqual(newer.asks.by('scope','rede'),[ask]);
   const mark='1234567890abcdef';newer.vedadas.put({id:mark,at:10});
   assert.equal(b.jaVedada({db:newer},[mark]),true);
   assert.equal(a.tableOf(d,'asks'),undefined);
   assert.equal(a.tableOf(d,'vedadas'),undefined);
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
