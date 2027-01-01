import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const previous='9f22da82f7b7ad2298e04084d19c2c9f7288e284',root=resolve(import.meta.dirname,'..');
async function load(src,outfile){
 await build({stdin:{contents:"export {createDb,tableOf} from './core/store'; export {seat,chatIds} from './core/chats';",resolveDir:src,loader:'ts'},outfile,bundle:true,platform:'node',format:'esm',nodePaths:[join(root,'node_modules')],logLevel:'silent'});
 return import(pathToFileURL(outfile).href);
}
test('linhas legadas mantêm acesso; política nova exige impedir downgrade depois de criar canais reservados',async()=>{
 const tmp=mkdtempSync(join(tmpdir(),'lusorae-stage-compat-'));
 try{
   const old=join(tmp,'old');mkdirSync(old);
   execFileSync('tar',['-xf','-','-C',old],{input:execFileSync('git',['archive',previous,'core'],{cwd:root,maxBuffer:20*1024*1024})});
   const a=await load(old,join(tmp,'old.mjs')),b=await load(root,join(tmp,'new.mjs'));
   const rows=new Map(),d=a.createDb((table,id,row)=>rows.set(table+':'+id,JSON.stringify(row)));
   d.groups.put({id:'group',privacy:'publico',name:'Sintética'});
   for(const user of ['ana','rui'])d.members.put({id:'group:'+user,group:'group',user,state:'membro',role:'membro',at:10});
   const row={id:'channel',group:'group',kind:'canal',at:10};
   d.chats.put(row);
   const newer=b.createDb();
   for(const [key,value] of rows)b.tableOf(newer,key.split(':')[0]).load(JSON.parse(value));
   const ctx={db:newer,me:'rui',now:20,env:{}};
   assert.equal(newer.chats.get('channel').id,'channel');
   assert.ok(b.seat(ctx,row));
   const reserved={...row,only:['ana']};
   assert.equal(b.seat(ctx,reserved),undefined);
   assert.ok(b.seat({...ctx,me:'ana'},reserved));
   assert.deepEqual(b.chatIds(ctx,reserved),['ana']);
   // O código antigo funciona com as linhas antigas, mas não compreende a política nova.
   // Esta incompatibilidade é a razão do bloqueio de downgrade, não uma permissão de uso.
   assert.ok(a.seat({...ctx,db:d},reserved));
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
