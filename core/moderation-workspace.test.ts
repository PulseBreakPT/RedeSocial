import { describe, expect, it } from 'vitest';
import { call, type In, type OpName, type Out } from './index';
import type { Ctx, Env } from './ctx';
import { createUser } from './people';
import { createDb } from './store';
const T0 = Date.UTC(2026, 11, 25), H = 36e5;
function world() {
  const d = createDb(),pushes: unknown[]=[],emitted: {to:string[];event:unknown}[]=[]; let now = T0;
  const env: Env = { online: () => false, emit: (to,event)=>{emitted.push({to,event});}, push: (to,event)=>{pushes.push({to,event});}, dropMedia: () => {}, limits: false, after: (_, fn) => fn() };
  const ctx = (me: string): Ctx => ({ db: d, env, me, now }), run = <K extends OpName>(me: string, method: K, input: In<K>) => { now += 1; return call(ctx(me), method, input) as Promise<Out<K>>; };
  for (const id of ['ana','rui','eva','gil','sol','luz']) createUser(ctx(''),{id,handle:id,name:id,birth:'1990-05-05'});
  d.users.patch('ana',{role:'admin'}); d.users.patch('sol',{role:'admin'}); d.users.patch('eva',{role:'moderador'});
  const report = async (target: string, what: In<'report'>['what']='publicacao', who='gil', reason:In<'report'>['reason']='spam') => { await run(who,'report',{target,what,reason,note:'Relato original'}); return d.reports.by('by',who).find(r=>r.target===target)!.id; };
  const post = (audience:In<'publish'>['audience']='publico') => run('rui','publish',{text:'Texto de teste',media:[],audience});
  return {d,run,report,post,ctx,pushes,emitted,advance:(ms:number)=>now+=ms};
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
  it('decisão em conta suspensa e resposta a recurso ficam só na lista privada mesmo com avisos desligados',async()=>{
    const w=world(),p=await w.post(),r=await w.report(p.id);
    for(const id of ['rui','gil']){const u=w.d.users.get(id)!;w.d.users.patch(id,{settings:{...u.settings,avisos:{...u.settings.avisos,sistema:false}}});}
    w.pushes.length=0;w.emitted.length=0;
    await w.run('eva','decide',{id:r,do:'suspender7',why:'Fundamento para teste'});
    expect(w.d.users.get('rui')?.status).toBe('suspensa');
    const mine=await w.run('rui','getNotices',undefined),reporter=await w.run('gil','getNotices',undefined);
    expect(mine).toEqual(expect.arrayContaining([expect.objectContaining({kind:'moderacao',who:[],href:'/definicoes/casos'})]));
    expect(reporter).toEqual(expect.arrayContaining([expect.objectContaining({kind:'moderacao',who:[],href:'/definicoes/casos'})]));
    expect((await w.run('luz','getNotices',undefined)).some(n=>n.kind==='moderacao')).toBe(false);
    await w.run('rui','appeal',{report:r,text:'Rever a decisão de suspensão'});
    const [a]=await w.run('ana','getAppeals',undefined);
    await w.run('ana','answerAppeal',{id:a!.id,on:false,answer:'Mantida após revisão'});
    expect((await w.run('rui','getNotices',undefined)).some(n=>n.kind==='recurso')).toBe(true);
    expect(w.pushes).toEqual([]);expect(w.emitted.some(e=>(e.event as {t?:string}).t==='aviso')).toBe(false);
  });
  it('reversões formais permanecem no historial e não expõem a resposta privada de um recurso',async()=>{
    const w=world(),p=await w.post(),r=await w.report(p.id),linked=await w.report(p.id,'publicacao','luz');
    await w.run('eva','decide',{id:r,do:'remover',why:'Fundamento original público'});
    expect(w.d.reports.get(linked)?.actionCase).toBe(r);
    await w.run('rui','appeal',{report:r,text:'Revisão da medida comum por favor'});
    await expect(w.run('rui','appeal',{report:linked,text:'Revisão repetida da medida comum'})).rejects.toThrow('medida comum');
    expect((await w.run('rui','getMyCases',undefined)).received.every(k=>k.appeal?.state==='aberto')).toBe(true);
    // Simula duplicação legada anterior à nova restrição.
    w.d.appeals.put({id:'recurso-legado',user:'rui',report:linked,text:'Pedido antigo',at:T0,state:'aberto'});
    await expect(w.run('ana','restoreCase',{id:r,why:'Rever a decisão anterior'})).rejects.toThrow('recurso pendente');
    const a=w.d.appeals.by('report',r)[0]!;
    await w.run('ana','answerAppeal',{id:a.id,on:true,answer:'Informação pessoal do recorrente, teste'});
    expect(w.d.posts.get(p.id)?.status).toBe('publicado');
    expect(w.d.appeals.get('recurso-legado')).toMatchObject({state:'aceite'});
    expect((await w.run('rui','getMyCases',undefined)).received).toHaveLength(2);
    expect((await w.run('rui','getMyCases',undefined)).received.every(k=>k.restored&&k.decision==='Decisão anterior anulada')).toBe(true);
    for(const who of ['gil','luz']) {const sent=(await w.run(who,'getMyCases',undefined)).sent[0]!;expect(sent.acted).toBe(false);expect(sent.why).toContain('anulada');expect(JSON.stringify(sent)).not.toContain('Informação pessoal');}
  });
  it('um restauro independente sem recurso mantém nova fundamentação e o registo original',async()=>{
    const w=world(),p=await w.post(),r=await w.report(p.id);
    await w.run('eva','decide',{id:r,do:'remover',why:'Fundamento anterior'});
    await w.run('ana','restoreCase',{id:r,why:'Erro comprovado na análise'});
    expect((await w.run('rui','getMyCases',undefined)).received[0]).toMatchObject({restored:true,decision:'Decisão anterior anulada',why:'Erro comprovado na análise'});
    expect(w.d.reports.get(r)?.log?.map(k=>k.what).join(' ')).toContain('Fundamento anterior');
    expect((await w.run('gil','getMyCases',undefined)).sent[0]).toMatchObject({acted:false,why:'Erro comprovado na análise'});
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
  it('exige visibilidade da cadeia de comentários e mantém denúncia pelo autor após ocultar',async()=>{
    const w=world(),p=await w.post();
    w.d.comments.put({id:'c-root',post:p.id,author:'eva',text:'Comentário sintético',at:T0});
    w.d.comments.put({id:'c-reply',post:p.id,author:'luz',text:'Resposta sintética',parent:'c-root',at:T0});
    await w.run('rui','setLink',{who:'eva',kind:'restringe',on:true});
    await expect(w.report('c-root','comentario','gil')).rejects.toThrow('acesso');
    await expect(w.report('c-reply','comentario','gil')).rejects.toThrow('acesso');
    expect(w.d.reports.size).toBe(0);
    await w.run('rui','setComment',{id:'c-root',hidden:true});
    await w.report('c-root','comentario','rui','assedio');
    await w.report('c-reply','comentario','rui','assedio');
    expect(w.d.reports.size).toBe(2);
    await w.run('rui','setLink',{who:'eva',kind:'restringe',on:false});
    await w.run('rui','setComment',{id:'c-root',hidden:false});
    await w.run('gil','block',{who:'eva',on:true});
    await expect(w.report('c-reply','comentario','gil')).rejects.toThrow('acesso');
    await w.report('eva','pessoa','gil','assedio'); // não é preciso desbloquear para denunciar a conta
    await w.run('gil','block',{who:'eva',on:false});
    await w.report('c-reply','comentario','gil');
    expect(w.d.reports.size).toBe(4);
  });
  it('recusa cadeia inconsistente ou cíclica em vez de copiar prova sem acesso',async()=>{
    const w=world(),p=await w.post(),other=await w.run('rui','publish',{text:'Segundo texto distinto para teste',media:[],audience:'publico'});
    expect(other.id).not.toBe(p.id);
    w.d.comments.put({id:'loop',post:p.id,author:'eva',text:'Teste',parent:'loop',at:T0});
    w.d.comments.put({id:'parent-other',post:other.id,author:'eva',text:'Teste',at:T0});
    w.d.comments.put({id:'cross',post:p.id,author:'eva',text:'Teste',parent:'parent-other',at:T0});
    await expect(w.report('loop','comentario')).rejects.toThrow('acesso');
    await expect(w.report('cross','comentario')).rejects.toThrow('acesso');
    expect(w.d.reports.size).toBe(0);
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
  it('nega a denúncia por assento histórico quando o acesso à sala foi revogado, ou a sala terminou', async()=>{
    const w=world(), room={id:'privada',kind:'direto' as const,host:'rui',video:true,title:'Título privado sintético',audience:'amigos' as const,at:T0,peak:2,hearts:0};
    w.d.rooms.put(room); w.d.roomMembers.put({id:'privada:gil',room:'privada',user:'gil',role:'ouvinte',peer:'x',mic:false,cam:false,hand:false,at:T0});
    await expect(w.report(room.id,'sala')).rejects.toThrow('acesso'); expect(w.d.reports.size).toBe(0);
    await w.run('rui','setFriend',{who:'gil',on:true}); await w.run('gil','setFriend',{who:'rui',on:true});
    await w.run('rui','block',{who:'gil',on:true}); // reproduz também o assento legado, caso o bloqueio tenha feito limpeza
    w.d.roomMembers.put({id:'privada:gil',room:'privada',user:'gil',role:'ouvinte',peer:'x',mic:false,cam:false,hand:false,at:T0});
    await expect(w.report(room.id,'sala')).rejects.toThrow('acesso'); expect(w.d.reports.size).toBe(0);
    w.d.rooms.patch(room.id,{audience:'publico',ended:T0+1});
    w.d.roomMembers.put({id:'privada:luz',room:'privada',user:'luz',role:'ouvinte',peer:'y',mic:false,cam:false,hand:false,at:T0});
    await expect(w.report(room.id,'sala','luz')).rejects.toThrow('acesso'); expect(w.d.reports.size).toBe(0);
  });
  it('a pertença à comunidade é verificada de novo mesmo quando existe um assento de direto legado', async()=>{
    const w=world(), group=await w.run('rui','createGroup',{name:'Grupo de teste',about:'',topic:'teste',tone:0,privacy:'publico',rules:[],askJoin:false,askPost:false});
    await w.run('gil','joinGroup',{id:group.id});
    const room=await w.run('rui','startRoom',{kind:'sala',group:group.id,video:false,peer:'host'});
    await w.run('gil','joinRoom',{id:room.id,peer:'gil'});
    const seat=w.d.roomMembers.get(`${room.id}:gil`)!;
    await w.run('gil','leaveGroup',{id:group.id}); w.d.roomMembers.put(seat);
    await expect(w.report(room.id,'sala')).rejects.toThrow('acesso'); expect(w.d.reports.size).toBe(0);
  });
  it('não fecha denúncias sobre motivos distintos nem expõe notas administrativas a utilizadores',async()=>{
    const w=world(),p=await w.post(),a=await w.report(p.id),b=await w.report(p.id,'publicacao','luz','odio');
    await w.run('eva','setCase',{id:a,note:'Nota reservada'}); await w.run('eva','decide',{id:a,do:'nada',why:'Não há infração'});
    expect(w.d.reports.get(b)?.state).toBe('aberta'); expect(JSON.stringify(await w.run('rui','getMyCases',undefined))).not.toContain('Nota reservada');
  });

  it('não deixa volume de spam ultrapassar risco infantil ou de violência; alegações não classificam contas como falsas',async()=>{
    const w=world(),p=await w.post();
    await w.report(p.id,'publicacao','gil','spam');
    for(let i=0;i<30;i++)w.d.reports.put({id:'repetida-'+i,by:'voz-'+i,owner:'rui',target:p.id,what:'publicacao',reason:'spam',note:'Relato sintético',proof:'prova',at:T0,state:'aberta',weight:900});
    await w.run('luz','report',{target:p.id,what:'publicacao',reason:'menores',note:'Relato sintético'});
    await w.run('luz','report',{target:p.id,what:'publicacao',reason:'violencia',note:'Relato sintético'});
    const sorted=await w.run('ana','getReports',{state:'aberta'});
    expect(sorted.slice(0,2).map(r=>r.reason).sort()).toEqual(['menores','violencia']);
    expect((await w.run('ana','getSuspects',undefined)).find(r=>r.person.id==='rui')).toBeUndefined();
  });

  it('uma denúncia posterior de risco distinto não desaparece nem multiplica o mesmo motivo', async()=>{
    const w=world(),p=await w.post();
    const send=(reason:In<'report'>['reason'])=>w.run('gil','report',{target:p.id,what:'publicacao',reason,note:'Relato sintético'});
    await send('spam'); await send('menores'); await send('menores'); await send('autolesao'); await send('autolesao');
    const cases=w.d.reports.by('by','gil').filter(r=>r.target===p.id);
    expect(cases.map(r=>r.reason).sort()).toEqual(['autolesao','menores','spam']);
    expect(cases.find(r=>r.reason==='menores')!.weight).toBe(100);
    expect(cases.find(r=>r.reason==='autolesao')!.weight).toBe(80);
    expect(cases.find(r=>r.reason==='menores')!.due!).toBeLessThan(cases.find(r=>r.reason==='spam')!.due!);
    expect(w.d.notices.by('user','rui').filter(n=>n.kind==='apoio')).toHaveLength(1);
    expect(w.d.posts.get(p.id)?.status).toBe('publicado');
    expect(w.d.users.get('rui')?.status).toBe('ativa');
  });
  it('preserva nova informação de risco infantil no caso existente, sem duplicar nem atrasar revisão',async()=>{
    const w=world(),p=await w.post(),original=await w.report(p.id,'publicacao','gil','menores');
    const initial=w.d.reports.get(original)!;
    await w.run('ana','requestCaseReview',{id:original,why:'Revisão por outra pessoa'});
    w.emitted.length=0; w.pushes.length=0;
    const more={what:'publicacao',target:p.id,reason:'menores',note:'Informação de segurança sintética adicional'} as const;
    await w.run('gil','report',more);await w.run('gil','report',more);
    expect(w.d.reports.by('by','gil')).toHaveLength(1);
    expect(w.d.reports.get(original)).toMatchObject({note:initial.note,proof:initial.proof,weight:initial.weight,due:initial.due,phase:'revisao',again:'ana',talk:[{by:'pessoa',text:more.note}]});
    expect(w.emitted.flatMap(e=>e.to)).toEqual(expect.arrayContaining(['ana','sol','gil']));
    expect(w.emitted.flatMap(e=>e.to)).not.toContain('eva');expect(w.emitted.flatMap(e=>e.to)).not.toContain('rui');expect(w.pushes).toEqual([]);
    await w.run('gil','addToReport',{id:original,text:more.note});expect(w.d.reports.get(original)?.talk).toHaveLength(1);
    await expect(w.run('luz','addToReport',{id:original,text:'Acesso indevido'})).rejects.toThrow();
    expect((await w.run('gil','getMyCases',undefined)).sent[0]?.talk).toEqual(expect.arrayContaining([expect.objectContaining({text:more.note})]));
    expect(await w.run('eva','getReports',{state:'aberta'})).toEqual([]);
    expect(JSON.stringify(await w.run('rui','getMyCases',undefined))).not.toContain(more.note);
  });
  it('casos sensíveis de menores não aparecem por via dos relacionados na fila comum',async()=>{
    const w=world(),p=await w.post();
    await w.report(p.id,'publicacao','gil','spam'); await w.report(p.id,'publicacao','luz','menores');
    const minors=w.d.reports.by('by','luz').find(r=>r.reason==='menores')!;
    const ordinary=await w.run('eva','getReports',{state:'aberta'});
    expect(ordinary).toHaveLength(1); expect(ordinary[0]!.related).toEqual([]);
    expect(JSON.stringify(ordinary)).not.toContain(minors.id);
    const privileged=await w.run('ana','getReports',{state:'aberta'});
    expect(privileged).toHaveLength(2); expect(privileged.find(r=>r.reason==='spam')!.related).toEqual([{id:minors.id,reason:'menores',state:'aberta'}]);
    await w.run('ana','decide',{id:minors.id,do:'avisar',why:'Análise humana concluída'});
    expect((await w.run('eva','getReports',{state:'aberta'}))[0]!.history).toBe(0);
  });

  it('atribui casos de menores só a pessoas com capacidade atual e liberta-os ao perder essa capacidade',async()=>{
    const w=world(),p=await w.post(),r=await w.report(p.id,'publicacao','gil','menores');
    await expect(w.run('ana','setCase',{id:r,to:'eva'})).rejects.toThrow('autorização atual');
    w.d.users.patch('eva',{staffRoles:['preset-menores']});
    await w.run('ana','setCase',{id:r,to:'eva'}); expect(w.d.reports.get(r)?.on).toBe('eva');
    await w.run('ana','setStaffRoles',{who:'eva',roles:['preset-mod'],reason:'Alteração de funções no teste'});
    expect(w.d.reports.get(r)?.on).toBeUndefined();
    await expect(w.run('eva','decide',{id:r,do:'nada',why:'Sem autorização'})).rejects.toThrow();
    await w.run('sol','setCase',{id:r,take:true});expect(w.d.reports.get(r)?.on).toBe('sol');
  });
  it('escalonar retira atribuição incompatível e um responsável já inelegível não bloqueia a fila',async()=>{
    const w=world(),p=await w.post(),r=await w.report(p.id);
    await w.run('ana','setCase',{id:r,to:'eva'});await w.run('eva','setCase',{id:r,up:true});expect(w.d.reports.get(r)).toMatchObject({up:true,on:undefined});
    await w.run('ana','setCase',{id:r,up:false,to:'eva'});expect(w.d.reports.get(r)?.on).toBe('eva');
    w.d.users.patch('eva',{staffRoles:['preset-sup']}); // simula revogação/estado legado
    expect((await w.run('sol','getReports',{state:'aberta'}))[0]?.on).toBeUndefined();
    await w.run('sol','setCase',{id:r,take:true});expect(w.d.reports.get(r)?.on).toBe('sol');
  });
  it('exige fundamento mesmo sem medida e não divulga notas originais em decisões legadas', async()=>{
    const w=world(),p=await w.post();
    await w.run('gil','report',{target:p.id,what:'publicacao',reason:'spam',note:'Nota confidencial da pessoa que denunciou'});
    const r=w.d.reports.by('by','gil')[0]!.id;
    await expect(w.run('eva','decide',{id:r,do:'nada',why:'   '})).rejects.toThrow('Explica a decisão');
    expect(w.d.reports.get(r)?.state).toBe('aberta');
    await w.run('eva','decide',{id:r,do:'avisar',why:'Explicação específica após análise'});
    expect((await w.run('rui','getMyCases',undefined)).received[0]?.why).toBe('Explicação específica após análise');
    expect(JSON.stringify(w.d.notices.by('user','rui'))).not.toContain('Explicação específica');
    w.d.reports.patch(r,{decisionWhy:undefined});
    const legacy=await w.run('rui','getMyCases',undefined);
    expect(legacy.received[0]?.why).toContain('não tem uma fundamentação registada');
    expect(JSON.stringify(legacy)).not.toContain('Nota confidencial');
  });
});

it('historial processual permite chegar a decisões e denúncias além das primeiras 50, sem consultar terceiros',async()=>{
 const w=world();
 for(let n=0;n<57;n++){
  const suffix=String(n).padStart(3,'0');
  w.d.reports.put({id:'sint-sent-'+suffix,by:'gil',owner:'rui',target:'ps-'+suffix,what:'publicacao',reason:'spam',note:'Nota de teste',proof:'prova',at:T0,closed:T0+1,state:'fechada',weight:10,decision:'nada',decisionWhy:'Sem medida'});
  w.d.reports.put({id:'sint-received-'+suffix,by:'rui',owner:'gil',target:'pr-'+suffix,what:'publicacao',reason:'spam',note:'Nota de teste',proof:'prova própria',at:T0,closed:T0+1,state:'fechada',weight:10,decision:'avisar',decisionWhy:'Aviso'});
 }
 w.d.reports.put({id:'caso-alheio',by:'luz',owner:'rui',target:'private',what:'publicacao',reason:'spam',note:'privado',proof:'segredo',at:T0,state:'aberta',weight:10});
 const first=await w.run('gil','getMyCases',{take:25,receivedSkip:0,sentSkip:0});
 const second=await w.run('gil','getMyCases',{take:25,receivedSkip:25,sentSkip:25});
 const last=await w.run('gil','getMyCases',{take:25,receivedSkip:50,sentSkip:50});
 expect(first).toMatchObject({receivedTotal:57,sentTotal:57});
 expect([first,second,last].flatMap(p=>p.sent.map(r=>r.id))).toEqual(Array.from({length:57},(_,n)=>'sint-sent-'+String(n).padStart(3,'0')));
 expect([first,second,last].flatMap(p=>p.received.map(r=>r.id))).toHaveLength(57);
 expect(JSON.stringify([first,second,last])).not.toContain('caso-alheio');
 await w.run('gil','appeal',{report:last.sent.at(-1)!.id,text:'Peço nova análise deste caso'});
 expect((await w.run('gil','getMyCases',{take:25,sentSkip:50,receivedSkip:0})).sent.at(-1)?.appeal?.state).toBe('aberto');
 w.d.users.patch('gil',{status:'suspensa',until:T0+H});
 expect((await w.run('gil','getMyCases',{take:25,sentSkip:50,receivedSkip:50})).received).toHaveLength(7);
 await expect(w.run('gil','getMyCases',{take:101})).rejects.toThrow();
 await expect(w.run('gil','getMyCases',{sentSkip:-1})).rejects.toThrow();
});

it('recurso não pode ser decidido pelo moderador original mesmo que seja o único elegível',async()=>{
 const w=world(),p=await w.post(),r=await w.report(p.id);
 w.d.users.patch('ana',{role:'pessoa'});w.d.users.patch('sol',{role:'pessoa'});
 await w.run('eva','decide',{id:r,do:'nada',why:'Sem infração na primeira análise'});
 await w.run('gil','appeal',{report:r,text:'Falta verificar o contexto'});
 const a=w.d.appeals.by('report',r)[0]!;
 expect((await w.run('eva','getAppeals',undefined))[0]?.mine).toBe(true);
 for(const on of [true,false])await expect(w.run('eva','answerAppeal',{id:a.id,on,answer:'Revisão própria indevida'})).rejects.toThrow(/outra pessoa/);
 expect(w.d.appeals.get(a.id)?.state).toBe('aberto');
 expect((await w.run('gil','getMyCases',undefined)).sent[0]?.appeal?.state).toBe('aberto');
 w.d.users.patch('ana',{role:'admin'});
 await w.run('ana','answerAppeal',{id:a.id,on:true,answer:'Reabrir para revisão independente'});
 expect(w.d.appeals.get(a.id)?.state).toBe('aceite');
 expect(w.d.reports.get(r)).toMatchObject({state:'aberta',again:'eva'});
});
