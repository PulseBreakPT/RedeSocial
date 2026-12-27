// @vitest-environment node
// Ensaio de recuperação exclusivamente no contentor PostgreSQL descartável da CI.
import { execFileSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { initializeErasureLifecycle, prepareErasure, confirmErasure, planErasureRecovery } from './deletionJournal';
import { describe, expect, it } from 'vitest';
import { createDb, tableOf, type Wrote } from '../core/store';
import { createVault, closeSessions, purge } from '../core/auth';
import { createUser, eraseUser } from '../core/people';
import type { Ctx } from '../core/ctx';
import { config } from './config';
import { postgres, type Change } from './storage';

const container = process.env.CI_PG_RECOVERY_CONTAINER, raw = process.env.TEST_DATABASE_URL;
function isolatedTarget(value: string) {
  const u = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(u.protocol) || !['127.0.0.1','localhost','[::1]'].includes(u.hostname) || u.pathname !== '/largo_test' || u.username !== 'largo_test' || u.search || u.hash) throw Error('A base descartável local largo_test é obrigatória.');
  return u;
}
function ensureContainer(value: string, actions: string | undefined) {
  if (actions !== 'true' || !/^[a-f0-9]{64}$/.test(value)) throw Error('Só o contentor descartável da CI é permitido.');
}
const read = async (s: Readable) => {const chunks: Buffer[]=[];for await(const c of s)chunks.push(Buffer.from(c));return Buffer.concat(chunks);};
function envelope(data:Buffer) {
  const key=randomBytes(32),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  const bytes=Buffer.concat([cipher.update(data),cipher.final()]),tag=cipher.getAuthTag();
  return {bytes,open(input:Buffer){const dec=createDecipheriv('aes-256-gcm',key,iv);dec.setAuthTag(tag);return Buffer.concat([dec.update(input),dec.final()]);}};
}
describe('segurança do ensaio de recuperação',()=>{
  it('rejeita alvos externos, bases de produção, parâmetros extra e contentor fora da CI',()=>{
    for(const url of ['postgres://largo_test@example.invalid/largo_test','postgres://largo_test@127.0.0.1/live','postgres://root@127.0.0.1/largo_test','postgres://largo_test@127.0.0.1/largo_test?host=example.invalid'])expect(()=>isolatedTarget(url)).toThrow();
    expect(()=>ensureContainer('a'.repeat(64),undefined)).toThrow();expect(()=>ensureContainer('outro','true')).toThrow();
    expect(isolatedTarget('postgres://largo_test@127.0.0.1/largo_test').pathname).toBe('/largo_test');
  });
  it('a autenticação da cópia sintética recusa bytes alterados',()=>{
    const sample=Buffer.from('dados sintéticos'),e=envelope(sample),bad=Buffer.from(e.bytes);bad[0]^=1;
    expect(e.open(e.bytes)).toEqual(sample);expect(()=>e.open(bad)).toThrow();
  });
});
describe.skipIf(!container)('recuperação PostgreSQL isolada (sem acesso a produção)',()=>{
  it('restaura linhas e bytes reais do motor, confirma ressurreição temporal e reaplica revogações conhecidas antes de permitir acesso',async()=>{
    ensureContainer(container!,process.env.GITHUB_ACTIONS);
    const target=isolatedTarget(raw??'');
    const inspect=execFileSync('docker',['inspect','--format','{{.Config.Image}}',container!],{encoding:'utf8',timeout:10000}).trim();
    expect(inspect).toBe('postgres:17');
    const suffix=randomUUID().replaceAll('-',''),source='largo_dr_src_'+suffix,restored='largo_dr_dst_'+suffix;
    const run=(args:string[],input?:Buffer)=>execFileSync('docker',['exec','-i',container!,...args],{input,timeout:20000,maxBuffer:16*1024*1024});
    const connect=(name:string)=>{const u=new URL(target);u.pathname='/'+name;return postgres({...config,database:u.toString(),databaseSsl:false,production:false});};
    let src:Awaited<ReturnType<typeof postgres>>|undefined,dst:Awaited<ReturnType<typeof postgres>>|undefined;
    const made:string[]=[];const changes:Change[]=[];const wrote:Wrote=(table,id,row)=>changes.push({table,id,json:row===null?null:JSON.stringify(row)});
    const db=createDb(wrote),vault=createVault(wrote),dropped=new Set<string>(),now=Date.UTC(2026,11,27);
    const ctx:Ctx={db,me:'',now,env:{online:()=>false,emit:()=>{},push:()=>{},dropMedia:(files)=>files.forEach(id=>dropped.add(id)),limits:false,after:()=>{}}};
    const journalDir=mkdtempSync(tmpdir()+'/lusorae-dr-journal-'),journalKey=randomBytes(32);
    const old='dr_apagada',keep='dr_preservada',media='dr_media',other='dr_media_keep',bits=Buffer.concat([Buffer.alloc(1024*1024,23),Buffer.from('fim')]);
    try {
      for(const name of [source,restored]){run(['createdb','-U','largo_test',name]);made.push(name);}
      src=await connect(source);
      for(const id of [old,keep]){createUser(ctx,{id,handle:id,name:'Pessoa sintética '+id,birth:'1990-01-01'});vault.creds.put({id,recovery:[],ext:[],failed:0});vault.sessions.put({id:'s_'+id,user:id,at:now,seen:now,ua:'teste',ip:'127.0.0.1'});}
      for(const [id,owner] of [[media,old],[other,keep]] as const){db.media.put({id,owner,kind:'foto',mime:'image/png',name:'sintetico.png',size:bits.length,at:now});await src.files.put(id,Readable.from([bits]),bits.length);}
      // Registos relacionados reais: o restauro antigo também os ressuscita.
      const post='dr_post_keep', oldNote='dr_note_old', keepNote='dr_note_keep', oldComment='dr_comment_old';
      db.posts.put({id:post,author:keep,at:now,created:now,text:'Publicação sintética preservada',audience:'publico',status:'publicado',media:[],tagged:[],co:[],coAsked:[],edits:[],comments:'todos',views:0});
      db.comments.put({id:oldComment,post,author:old,text:'Comentário sintético',at:now});
      db.reactions.put({id:'dr_react_old',target:oldComment,user:keep,kind:'gosto',at:now});
      db.notes.put({id:oldNote,post,author:old,text:'Nota sintética apagada',source:'https://example.test',at:now});
      db.notes.put({id:keepNote,post,author:keep,text:'Nota sintética preservada',source:'https://example.test',at:now});
      db.votes.put({id:'dr_vote_old',target:post,user:old,options:['sintetica'],at:now});
      db.votes.put({id:'dr_vote_keep',target:post,user:keep,options:['sintetica'],at:now});
      db.votes.put({id:'dr_vote_old_note',target:oldNote,user:keep,options:['util'],at:now});
      db.votes.put({id:'dr_vote_keep_note',target:keepNote,user:old,options:['util'],at:now});
      db.boxes.put({id:'dr_box',user:keep,name:'Coleção sintética preservada',at:now,shared:[old]});
      await src.store.save(changes.splice(0));
      const original=run(['pg_dump','-U','largo_test','--format=custom','--no-owner','--no-acl','--dbname='+source]);
      const e=envelope(original),authenticated=e.open(e.bytes);expect(authenticated).toEqual(original);
      // Aplicação de uma eliminação na origem DEPOIS da cópia, sem gerar dados reais.
      const initialAnchor=initializeErasureLifecycle(journalDir,journalKey),pendingAnchor=prepareErasure(journalDir,journalKey,initialAnchor,old,now+1);
      expect(planErasureRecovery(journalDir,journalKey,pendingAnchor,[old,keep])).toEqual({readyForReplay:false,pendingCount:1,pendingInBackup:[old]});
      eraseUser(ctx,old);purge(vault,old);closeSessions(vault,keep);await src.files.drop([...dropped]);await src.store.save(changes.splice(0));
      expect(await src.files.size(media)).toBeUndefined();await src.store.close();src=undefined;
      const latestAnchor=confirmErasure(journalDir,journalKey,pendingAnchor,old,now+2);
      run(['pg_restore','-U','largo_test','--single-transaction','--exit-on-error','--no-owner','--no-acl','--dbname='+restored],authenticated);
      dst=await connect(restored);
      const restoredDb=createDb(wrote),restoredVault=createVault(wrote),drop=new Set<string>();
      await dst.store.load((table,row)=>{const t=table.startsWith('s_')?Object.values(restoredVault).find(t=>t.name===table):tableOf(restoredDb,table);if(!t)throw Error('Tabela inesperada');t.load(row as never);});
      expect(restoredDb.users.has(old)).toBe(true);expect(restoredVault.sessions.size).toBe(2); // Prova de que restauro sozinho ressuscita estado antigo.
      expect(await read(dst.files.get(media))).toEqual(bits);expect(await read(dst.files.get(other))).toEqual(bits);
      expect(restoredDb.media.get(other)?.size).toBe(bits.length);
      expect(restoredDb.votes.has('dr_vote_old')).toBe(true);
      expect(restoredDb.notes.has(oldNote)).toBe(true);
      expect(restoredDb.boxes.get('dr_box')?.shared).toEqual([old]);
      // O diário sintético e a âncora ficam fora da cópia da base; não existe ainda ligação à produção.
      const replayCtx={...ctx,db:restoredDb,env:{...ctx.env,dropMedia:(files:string[])=>files.forEach(id=>drop.add(id))}};
      const plan=planErasureRecovery(journalDir,journalKey,latestAnchor,restoredDb.users.all().map(u=>u.id));expect(plan).toEqual({readyForReplay:true,confirmedInBackup:[old]});
      if(!plan.readyForReplay)throw Error('Recuperação bloqueada');const selected=plan.confirmedInBackup;
      for(let attempt=0;attempt<2;attempt++){for(const who of selected){eraseUser(replayCtx,who);purge(restoredVault,who);}}
      for(const u of restoredDb.users.all())closeSessions(restoredVault,u.id);
      for(const c of restoredVault.codes.all())restoredVault.codes.del(c.id);for(const p of restoredVault.push.all())restoredVault.push.del(p.id);
      await dst.files.drop([...drop]);await dst.store.save(changes.splice(0));await dst.store.close();dst=await connect(restored);
      const after=new Set<string>(), restoredBoxes:string[][]=[];await dst.store.load((table,row)=>{after.add(table+':'+row.id);if(table==='boxes'&&row.id==='dr_box')restoredBoxes.push((row as unknown as {shared:string[]}).shared);});
      for(const key of ['users:'+old,'media:'+media,'s_creds:'+old,'s_sessions:s_'+old,'s_sessions:s_'+keep,'votes:dr_vote_old','votes:dr_vote_old_note','votes:dr_vote_keep_note','notes:'+oldNote,'comments:'+oldComment,'reactions:dr_react_old'])expect(after.has(key)).toBe(false);
      for(const key of ['users:'+keep,'media:'+other,'s_creds:'+keep,'posts:'+post,'notes:'+keepNote,'votes:dr_vote_keep','boxes:dr_box'])expect(after.has(key)).toBe(true);
      expect(restoredBoxes).toEqual([[]]);
      expect(await dst.files.size(media)).toBeUndefined();expect(await read(dst.files.get(other))).toEqual(bits);
    } finally {rmSync(journalDir,{recursive:true,force:true});await src?.store.close();await dst?.store.close();for(const name of made.reverse())run(['dropdb','-U','largo_test','--if-exists',name]);}
  },60000);
});
