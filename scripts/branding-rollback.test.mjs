import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

// Release efetivamente ativa antes da ampliação de temas/capas/tons. Nunca usa dados reais.
const previous = '8121e6dde68f1548a2cae80d8ebc3fa8f504fc6c';
const root = resolve(import.meta.dirname, '..');
const now = Date.UTC(2026, 11, 28, 12);
const env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
async function moduleOf(source, outfile) {
  await build({ stdin: { contents: "export {call} from './core/index'; export {createDb,tableOf} from './core/store'; export {createUser} from './core/people'; export {THEMES} from './core/types'; export {COVER_KEYS,FIRST_COVER,LAST_COVER} from './core/covers';", resolveDir: source, loader: 'ts' }, outfile, bundle: true, platform: 'node', format: 'esm', nodePaths: [join(root, 'node_modules')], logLevel: 'silent' });
  return import(pathToFileURL(outfile).href);
}
function world(code, rows = new Map()) {
  const db = code.createDb((table, id, row) => {if (row === null) rows.delete(table + '\0' + id); else rows.set(table + '\0' + id, JSON.stringify(row));});
  for (const [key, json] of rows) code.tableOf(db, key.split('\0')[0]).load(JSON.parse(json));
  const ctx = me => ({db,env,me,now}), call = (me,name,input) => code.call(ctx(me),name,input);
  return {db,rows,ctx,call};
}

test('registos sintéticos: versão antiga → nova → rollback → nova, sem converter nem apagar valores', async () => {
  const temp = mkdtempSync(join(tmpdir(), 'lusorae-rollback-'));
  try {
    const old = join(temp, 'old'); mkdirSync(old);
    execFileSync('tar', ['-xf', '-', '-C', old], {input: execFileSync('git',['archive',previous,'core'],{cwd:root,maxBuffer:20*1024*1024})});
    const prev = await moduleOf(old, join(temp,'previous.mjs')), next = await moduleOf(root, join(temp,'candidate.mjs'));
    assert.deepEqual(next.THEMES.slice(0,prev.THEMES.length),prev.THEMES);
    assert.deepEqual(next.COVER_KEYS.slice(0,prev.COVER_KEYS.length),prev.COVER_KEYS);
    assert.equal(next.FIRST_COVER,prev.FIRST_COVER);
    assert.deepEqual(next.THEMES.slice(prev.THEMES.length),['ria','varandas','esplanada']);
    const a=world(prev); for(const id of ['ana','rui']) prev.createUser(a.ctx(''),{id,handle:id,name:id,birth:'1990-05-05'});
    await a.call('ana','setFriend',{who:'rui',on:true}); await a.call('rui','setFriend',{who:'ana',on:true});
    const chat=(await a.call('ana','openChat',{who:'rui'})).id;
    const group=(await a.call('ana','createGroup',{name:'Clube sintético',about:'',topic:'',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1,floor:prev.LAST_COVER})).id;
    const story=(await a.call('ana','addStory',{text:'Legado',tone:5,audience:'amigos',stickers:[]})).id;
    await a.call('ana','updateProfile',{floor:prev.LAST_COVER}); await a.call('ana','updateChat',{id:chat,theme:'azulejo'});
    // Recarrega o JSON legado com a versão candidata, sem migração.
    const b=world(next,new Map(a.rows));
    assert.equal((await b.call('rui','getProfile',{who:'ana'})).floor,prev.LAST_COVER);
    assert.equal((await b.call('rui','getGroup',{id:group})).floor,prev.LAST_COVER);
    assert.equal((await b.call('rui','getChat',{id:chat})).theme,'azulejo');
    assert.equal((await b.call('rui','getReels',{who:'ana'}))[0].stories.find(s=>s.id===story).tone,5);
    await b.call('ana','updateProfile',{floor:next.LAST_COVER}); await b.call('ana','updateGroup',{id:group,floor:next.LAST_COVER});
    for (const theme of ['ria','varandas','esplanada']) {await b.call('ana','updateChat',{id:chat,theme}); assert.equal((await b.call('rui','getChat',{id:chat})).theme,theme);}
    const novel=(await b.call('ana','addStory',{text:'Novo fundo',tone:12,audience:'amigos',stickers:[]})).id;
    // Rollback do código anterior: carrega todos os novos valores e preserva-os em escritas não relacionadas.
    const rollback=world(prev,new Map(b.rows));
    assert.equal((await rollback.call('rui','getProfile',{who:'ana'})).floor,next.LAST_COVER);
    assert.equal((await rollback.call('rui','getGroup',{id:group})).floor,next.LAST_COVER);
    assert.equal((await rollback.call('rui','getChat',{id:chat})).theme,'esplanada');
    assert.equal((await rollback.call('rui','getReels',{who:'ana'}))[0].stories.find(s=>s.id===novel).tone,12);
    await rollback.call('ana','updateProfile',{bio:'Texto durante rollback'}); await rollback.call('ana','updateGroup',{id:group,about:'Texto durante rollback'});
    await rollback.call('ana','sendMessage',{chat,text:'Mensagem durante rollback'});
    // A validação antiga não permite criar novos índices ou temas; recusa sem corromper o registo.
    await assert.rejects(rollback.call('ana','updateProfile',{floor:next.LAST_COVER}));
    await assert.rejects(rollback.call('ana','updateGroup',{id:group,floor:next.LAST_COVER}));
    await assert.rejects(rollback.call('ana','updateChat',{id:chat,theme:'ria'}));
    await assert.rejects(rollback.call('ana','editStory',{id:novel,text:'Mudança não suportada',tone:12,audience:'amigos',stickers:[]}));
    const restored=world(next,new Map(rollback.rows));
    assert.equal((await restored.call('rui','getProfile',{who:'ana'})).floor,next.LAST_COVER);
    assert.equal((await restored.call('rui','getGroup',{id:group})).floor,next.LAST_COVER);
    assert.equal((await restored.call('rui','getChat',{id:chat})).theme,'esplanada');
    const fresh=(await restored.call('rui','getReels',{who:'ana'}))[0].stories.find(s=>s.id===novel);
    assert.equal(fresh.tone,12); assert.equal(fresh.text,'Novo fundo');
    assert.ok((await restored.call('rui','getMessages',{chat})).items.some(m=>m.text==='Mensagem durante rollback'));
    assert.equal(restored.db.users.get('ana').bio,'Texto durante rollback');
    assert.equal(restored.db.groups.get(group).about,'Texto durante rollback');
  } finally {rmSync(temp,{recursive:true,force:true});}
});
