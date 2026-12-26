import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
const T0 = Date.UTC(2026, 11, 25), H = 36e5;
function world() {
  const d = createDb(); let now = T0;
  const env: Env = { online: () => false, emit: () => {}, push: () => {}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db: d, env, me, now }), run = <K extends OpName>(me: string, method: K, input: In<K>) => { now += 1; return call(ctx(me), method, input) as Promise<Out<K>>; };
  for (const id of ['ana','rui','eva','gil','sol','luz']) createUser(ctx(''),{id,handle:id,name:id,birth:'1990-05-05'});
  d.users.patch('ana',{role:'admin'}); d.users.patch('sol',{role:'admin'}); d.users.patch('eva',{role:'moderador'});
  const report = async (target: string, what: In<'report'>['what']='publicacao', who='gil', reason:In<'report'>['reason']='spam') => { await run(who,'report',{target,what,reason,note:'Relato original'}); return d.reports.by('by',who).find(r=>r.target===target)!.id; };
  const post = (audience:In<'publish'>['audience']='publico') => run('rui','publish',{text:'Texto de teste',media:[],audience});
  return {d,run,report,post,ctx,advance:(ms:number)=>now+=ms};
}
describe('Backoffice de moderação',()=>{
  it('quem denunciou pode recorrer de não agir, com controlo de acesso e nova revisão humana', async()=>{
    const w=world(),p=await w.post(),r=await w.report(p.id);
    await w.run('eva','decide',{id:r,do:'nada',why:'Não há infração'});
    await expect(w.run('luz','appeal',{report:r,text:'Não concordo com esta decisão'})).rejects.toThrow();
    await expect(w.run('rui','appeal',{report:r,text:'Não concordo com esta decisão'})).rejects.toThrow();
    await w.run('gil','appeal',{report:r,text:'Falta rever este contexto'});
    await expect(w.run('gil','appeal',{report:r,text:'Falta rever novamente'})).rejects.toThrow();
    expect((await w.run('gil','getMyCases',undefined)).sent[0]).toMatchObject({why:'Não há infração',appeal:{state:'aberto'}});
    const [a]=await w.run('ana','getAppeals',undefined); expect(a).toMatchObject({reporter:true,user:'gil'});
    await expect(w.run('eva','answerAppeal',{id:a!.id,on:true,answer:'Rever novamente'})).rejects.toThrow();
    await w.run('ana','answerAppeal',{id:a!.id,on:true,answer:'Rever novamente'});
    expect(w.d.reports.get(r)).toMatchObject({state:'aberta',phase:'revisao',again:'eva'});
    expect(w.d.posts.get(p.id)?.status).toBe('publicado');
    expect((await w.run('rui','getMyCases',undefined)).received).toEqual([]);
    await w.run('ana','decide',{id:r,do:'remover',why:'Infração confirmada após revisão'});
    await w.run('rui','appeal',{report:r,text:'A decisão sobre o meu conteúdo está errada'});
    expect((await w.run('rui','getMyCases',undefined)).received[0]?.appeal?.state).toBe('aberto');
    expect((await w.run('gil','getMyCases',undefined)).sent[0]?.appeal?.state).toBe('aceite');
  });
  it('não permite denunciar por adivinhação publicações privadas, histórias, comentários e mensagens de canal',async()=>{
    const w=world(),p=await w.post('eu'); await expect(w.report(p.id)).rejects.toThrow('acesso');
    w.d.stories.put({id:'priv',author:'rui',at:T0,until:T0+H,text:'história reservada',tone:0,stickers:[],audience:'amigos'});
    await expect(w.report('priv','historia')).rejects.toThrow('acesso');
    w.d.comments.put({id:'cc',post:p.id,author:'rui',text:'segredo',at:T0}); await expect(w.report('cc','comentario')).rejects.toThrow('acesso');
    w.d.chats.put({id:'xx',kind:'canal',name:'privado',group:'g',owner:'rui',admins:[],at:T0,last:T0,tone:0,pinned:[],vanish:0});
    w.d.messages.put({id:'m1',chat:'xx',from:'rui',text:'segredo',at:T0,kind:'texto',media:[],starred:[],opened:[],hiddenFor:[]});
    await expect(w.report('m1','mensagem')).rejects.toThrow('acesso'); expect(w.d.reports.size).toBe(0);
  });
  it('assignment, prazo, investigação, nota e proposta de revisão auditáveis; terceiros não alteram casos alheios',async()=>{
    const w=world(), p=await w.post(), r=await w.report(p.id);
    await expect(w.run('luz','getReports',{state:'aberta'})).rejects.toMatchObject({code:'proibido'});
    await w.run('ana','setCase',{id:r,to:'eva',level:3,note:'Rever a evidência'});
    let rows=await w.run('eva','getReports',{state:'aberta',what:'publicacao',q:r,take:10,skip:0});
    expect(rows[0]).toMatchObject({phase:'investigacao',on:{id:'eva'},level:3,due:expect.any(Number)});
    expect(rows[0]!.log.map(l=>l.what).join(' ')).toContain('Rever a evidência');
    await expect(w.run('gil','setCase',{id:r,take:true})).rejects.toThrow();
    await w.run('eva','requestCaseReview',{id:r,why:'É preciso outra opinião'});
    expect((await w.run('ana','getReports',{state:'aberta',what:'publicacao'}))[0]).toMatchObject({phase:'revisao',again:true});
    await expect(w.run('eva','decide',{id:r,do:'remover',why:'Violação das regras'})).rejects.toThrow('outra pessoa');
    await w.run('ana','decide',{id:r,do:'remover',why:'Violação das regras'});
    expect(w.d.reports.get(r)).toMatchObject({state:'fechada',note:'Relato original',decisionWhy:'Violação das regras'});
    expect((await w.run('rui','getMyCases',undefined)).received[0]!.why).toBe('Violação das regras');
  });
  it('uma comunidade denunciada pode ser posta em pausa e restaurada, sem apagar os dados',async()=>{
    const w=world(),g=await w.run('rui','createGroup',{name:'Caminhar',about:'Descrição',topic:'',privacy:'publico',rules:[],askJoin:false,askPost:false,tone:1});
    const r=await w.report(g.id,'grupo'); await w.run('eva','decide',{id:r,do:'remover',why:'Abuso confirmado'});
    expect(w.d.groups.get(g.id)?.frozen).toMatchObject({why:'Abuso confirmado'});
    await w.run('ana','restoreCase',{id:r,why:'Comprovado o engano'}); expect(w.d.groups.get(g.id)?.frozen).toBeUndefined();
  });
  it('não encerra conta sem segunda revisão independente de administração',async()=>{
    const w=world(),r=await w.report('rui','pessoa');
    await expect(w.run('eva','decide',{id:r,do:'encerrar',why:'Violação grave'})).rejects.toThrow('administração');
    await expect(w.run('ana','decide',{id:r,do:'encerrar',why:'Violação grave'})).rejects.toThrow('revisão');
    await w.run('ana','requestCaseReview',{id:r,why:'Propõe encerramento por infração grave'});
    await expect(w.run('ana','decide',{id:r,do:'encerrar',why:'Violação grave'})).rejects.toThrow('outra pessoa');
    await w.run('sol','decide',{id:r,do:'encerrar',why:'Confirmada violação grave'}); expect(w.d.users.get('rui')!.status).toBe('suspensa');
  });
  it('um live denunciado só por participante pode ser terminado; não finge que o restauro o recria',async()=>{
    const w=world(); w.d.rooms.put({id:'sala',kind:'direto',host:'rui',video:true,title:'Em direto',audience:'publico',at:T0,peak:2,hearts:0});
    await expect(w.report('sala','sala')).rejects.toThrow('acesso'); w.d.roomMembers.put({id:'sala:gil',room:'sala',user:'gil',role:'ouvinte',peer:'x',mic:false,cam:false,hand:false,at:T0});
    const r=await w.report('sala','sala'); await w.run('eva','decide',{id:r,do:'remover',why:'Interrompido por abuso'});
    expect(w.d.rooms.get('sala')?.ended).toBeGreaterThan(T0); await expect(w.run('ana','restoreCase',{id:r,why:'Outra decisão'})).rejects.toThrow('recriar');
  });
  it('não fecha denúncias sobre motivos distintos nem expõe notas administrativas a utilizadores',async()=>{
    const w=world(),p=await w.post(),a=await w.report(p.id),b=await w.report(p.id,'publicacao','luz','odio');
    await w.run('eva','setCase',{id:a,note:'Nota reservada'}); await w.run('eva','decide',{id:a,do:'nada',why:'Não há infração'});
    expect(w.d.reports.get(b)?.state).toBe('aberta'); expect(JSON.stringify(await w.run('rui','getMyCases',undefined))).not.toContain('Nota reservada');
  });
});
