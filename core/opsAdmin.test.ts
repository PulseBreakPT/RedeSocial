import { describe, expect, it } from 'vitest';
import type { Ctx, Env } from './ctx';
import { call, type In, type OpName, type Out } from './index';
import { createDb, tableOf, type Wrote } from './store';
import { createUser, eraseUser } from './people';
import { tickOps } from './opsAdmin';
import { legalUtcMinute } from './legalDeadlines';
const T0=Date.UTC(2026,11,25,15), nil=undefined as never;
function world(){const saved=new Map<string,unknown>(),wrote:Wrote=(table,id,row)=>{if(row===null)saved.delete(`${table}|${id}`);else saved.set(`${table}|${id}`,JSON.parse(JSON.stringify(row)));};const db=createDb(wrote);let now=T0;const env:Env={online:()=>false,emit:()=>{},push:()=>{},dropMedia:()=>{},limits:false,after:()=>{}};const ctx=(me:string):Ctx=>({db,env,me,now}),as=<K extends OpName>(me:string,k:K,i:In<K>)=>{now+=1000;return call(ctx(me),k,i) as Promise<Out<K>>;};for(const id of ['ana','eva','rui','gil'])createUser(ctx(''),{id,handle:id,name:id,birth:'1990-01-01'});db.users.patch('ana',{role:'admin'});db.users.patch('eva',{role:'admin'});return{db,ctx,as,pass:(ms:number)=>now+=ms,tick:()=>tickOps(ctx('sistema')),saved};}
const help={kind:'support' as const,category:'erro' as const,title:'Erro na conta',body:'Não consigo abrir a página.'},record={kind:'tarefas' as const,title:'Rever a fila',body:'Verificar casos por atribuir.',priority:'alta' as const};
const list=(kind:In<'getOpsRecords'>['kind'])=>({kind,q:'',offset:0,take:30});
describe('fluxos operacionais',()=>{
 it('regista urgência jurídica pelo momento real, sem redefinir o relógio, com isolamento e revisão independente',async()=>{
   const w=world(),trigger=T0-2*3600000, input={kind:'terrorismo' as const, trigger, reference:'SINTETICO-001'};
   await expect(w.as('rui','createLegalIntake',input)).rejects.toMatchObject({code:'proibido'});
   await expect(w.as('ana','createLegalIntake',{...input,trigger:T0+864e5})).rejects.toThrow();
   const {id}=await w.as('ana','createLegalIntake',input); expect(await w.as('ana','createLegalIntake',input)).toEqual({id,status:'existente',due:trigger+3600000});
   expect(w.db.opsRecords.get(id)).toMatchObject({due:trigger+3600000,priority:'critica',category:'legal:terrorismo'});
   expect((await w.as('ana','getOpsSignals',nil)).find(s=>s.id==='prazos-legais')?.value).toBe(1);
   await expect(w.as('ana','updateOpsRecord',{id,rev:1,action:'prazo',due:T0+864e5,note:'Adiar arbitrariamente'})).rejects.toMatchObject({code:'proibido'});
   await w.as('ana','updateOpsRecord',{id,rev:1,action:'assumir',note:'Verificar ordem'});
   await w.as('ana','updateOpsRecord',{id,rev:2,action:'estado',state:'em_revisao',note:'Triagem de teste'});
   await expect(w.as('ana','updateOpsRecord',{id,rev:3,action:'estado',state:'resolvido',note:'Não basta a própria revisão'})).rejects.toMatchObject({code:'proibido'});
   await w.as('eva','updateOpsRecord',{id,rev:3,action:'estado',state:'resolvido',note:'Encaminhamento sintético revisto, sem envio externo.'});
   expect(w.db.opsRecords.get(id)?.state).toBe('resolvido');
   expect((await w.as('ana','getOpsSignals',nil)).find(s=>s.id==='prazos-legais')?.value).toBe(0);
 });
 it('separa CSAM confirmado de suspeita urgente, restringe registo e nunca envia comunicações externas',async()=>{
   const w=world(),trigger=T0-600000, input={kind:'csam' as const, trigger, reference:'SINTETICO-CSAM-01'};
   w.db.users.patch('rui',{role:'moderador',staffRoles:['preset-seg','preset-gestor']});
   w.db.users.patch('gil',{role:'moderador',staffRoles:['preset-menores']});
   let sent=0; w.ctx('ana').env.write=()=>{sent++}; w.ctx('ana').env.push=()=>{sent++};
   await expect(w.as('rui','createLegalIntake',input)).rejects.toMatchObject({code:'proibido'});
   await expect(w.as('gil','createLegalIntake',input)).rejects.toMatchObject({code:'proibido'});
   const suspect=await w.as('ana','createLegalIntake',{kind:'crime',trigger:trigger-1000,reference:input.reference});
   const {id}=await w.as('ana','createLegalIntake',input); expect(id).not.toBe(suspect.id);
   expect(w.db.opsRecords.get(id)).toMatchObject({due:trigger,priority:'critica',category:'legal:csam'});
   expect(await w.as('ana','createLegalIntake',{...input,trigger:T0})).toMatchObject({id,status:'mantido',due:trigger});
   const limited=await w.as('rui','getOpsRecords',list('seguranca'));
   expect(limited.legalKinds).not.toContain('csam'); expect(limited.items.map(r=>r.id)).toEqual([suspect.id]);
   expect((await w.as('rui','getOpsSignals',nil)).find(s=>s.id==='prazos-legais')?.value).toBe(1);
   expect((await w.as('ana','getOpsRecords',list('seguranca'))).legalKinds).toContain('csam');
   await expect(w.as('ana','createOpsRecord',{...record,signal:'prazos-legais'})).rejects.toMatchObject({code:'proibido'});
   await expect(w.as('ana','createOpsRecord',{...record,signal:'prazos-operacoes'})).rejects.toMatchObject({code:'proibido'});
   expect((await w.as('rui','getOpsRecords',{...list('seguranca'),q:'CSAM confirmado'})).total).toBe(0);
   await expect(w.as('rui','updateOpsRecord',{id,rev:1,action:'nota',note:'Nota de teste'})).rejects.toMatchObject({code:'proibido'});
   await expect(w.as('ana','updateOpsRecord',{id,rev:1,action:'atribuir',assigned:'rui',note:'Atribuição sem competência'})).rejects.toMatchObject({code:'proibido'});
   await w.as('ana','updateOpsRecord',{id,rev:1,action:'assumir',note:'Exercício interno sem dados'});
   await w.as('ana','updateOpsRecord',{id,rev:2,action:'estado',state:'em_revisao',note:'Simulação de encaminhamento concluída, sem enviar.'});
   await expect(w.as('ana','updateOpsRecord',{id,rev:3,action:'estado',state:'resolvido',note:'Não basta a própria revisão'})).rejects.toMatchObject({code:'proibido'});
   await w.as('eva','updateOpsRecord',{id,rev:3,action:'estado',state:'resolvido',note:'Exercício sintético verificado; não houve notificação a autoridades.'});
   expect(w.db.opsRecords.get(id)?.state).toBe('resolvido'); expect(w.db.opsRecords.get(suspect.id)?.state).toBe('novo');expect(sent).toBe(0);
 });
 it('alerta antes da meta, preserva a hora anterior e exige revisão após correção fundamentada',async()=>{
   const w=world(),trigger=T0-600000, input={kind:'terrorismo' as const,trigger,reference:'LEGAL-TESTE'};
   const first=await w.as('ana','createLegalIntake',input),id=first.id,old=w.db.opsRecords.get(id)!;
   expect(first).toMatchObject({status:'criado',due:trigger+3600000});
   expect((await w.as('ana','getOpsSignals',nil)).find(k=>k.id==='prazos-legais')).toMatchObject({value:1,detail:expect.stringContaining('0 com meta')});
   expect((await w.as('ana','createLegalIntake',{...input,trigger:T0}))).toMatchObject({status:'mantido',due:old.due});
   const earlier=trigger-7200000;
   await expect(w.as('ana','createLegalIntake',{...input,trigger:earlier})).rejects.toThrow('Fundamenta');
   expect(await w.as('eva','createLegalIntake',{...input,trigger:earlier,correction:'Hora de receção anterior confirmada em teste.'})).toMatchObject({status:'antecipado',due:earlier+3600000,id});
   const revised=w.db.opsRecords.get(id)!;expect(revised.body).toBe(old.body);expect(revised).toMatchObject({state:'em_revisao',priority:'critica',rev:2});expect(revised.history.at(-1)?.note).toContain(new Date(old.due!).toISOString());
   expect((await w.as('ana','getOpsSignals',nil)).find(k=>k.id==='prazos-legais')).toMatchObject({value:1,detail:expect.stringContaining('1 com meta')});
   await expect(w.as('eva','updateOpsRecord',{id,rev:2,action:'estado',state:'resolvido',note:'A própria pessoa não valida a correção.'})).rejects.toMatchObject({code:'proibido'});
   w.db.users.patch('gil',{role:'admin'});
   await w.as('gil','updateOpsRecord',{id,rev:2,action:'estado',state:'resolvido',note:'Outra pessoa verificou a evidência sintética.'});
   expect((await w.as('ana','getOpsSignals',nil)).find(k=>k.id==='prazos-legais')?.value).toBe(0);
   const more=earlier-3600000;
   await w.as('eva','createLegalIntake',{...input,trigger:more,correction:'Nova evidência sintética do momento inicial.'});
   expect(w.db.opsRecords.get(id)).toMatchObject({due:more+3600000,state:'em_revisao'});
   expect((await w.as('ana','getOpsSignals',nil)).find(k=>k.id==='prazos-legais')?.value).toBe(1);
 });
 it('interpreta o evento sem ambiguidade de hora de verão e recusa datas inválidas',()=>{
   expect(legalUtcMinute('2026-10-25T01:30')).toBe(Date.UTC(2026,9,25,1,30));
   expect(legalUtcMinute('2026-10-25T00:30')).toBe(Date.UTC(2026,9,25,0,30));
   for(const value of ['2026-02-31T12:00','2026-03-29T24:00','2026-12-01T10:00+01:00',''])expect(legalUtcMinute(value)).toBeUndefined();
 });
 it('distingue as quatro referências de tempo de triagem sem prazos jurídicos universais',async()=>{
   const w=world(); for(const [kind,h] of [['terrorismo',1],['lista',48],['crime',0],['dados',72]] as const) {
     const {id}=await w.as('ana','createLegalIntake',{kind,trigger:T0,reference:'SINTETICO-'+kind}); expect(w.db.opsRecords.get(id)?.due).toBe(T0+h*3600000);
   }
 });
 it('impede leitura e escrita de pessoa comum e separa pedidos privados e notas internas',async()=>{const w=world(),{id}=await w.as('rui','openHelpRequest',help);expect(await w.as('rui','openHelpRequest',help)).toEqual({id});await expect(w.as('gil','replyHelpRequest',{id,rev:1,text:'Quero ver isto'})).rejects.toMatchObject({code:'proibido'});await expect(w.as('gil','getOpsRecords',list('support'))).rejects.toMatchObject({code:'proibido'});await expect(w.as('gil','createOpsRecord',record)).rejects.toMatchObject({code:'proibido'});await w.as('ana','updateOpsRecord',{id,rev:1,action:'nota',note:'Nota interna reservada'});await w.as('ana','updateOpsRecord',{id,rev:2,action:'responder',note:'Resposta pública para o titular'});expect(JSON.stringify(await w.as('rui','getMyHelpRequests',nil))).toContain('Resposta pública');expect(JSON.stringify(await w.as('rui','getMyHelpRequests',nil))).not.toContain('Nota interna');expect(await w.as('gil','getMyHelpRequests',nil)).toHaveLength(0);expect(JSON.stringify(await w.as('rui','exportData',{}))).not.toContain('Nota interna');await expect(w.as('ana','exportOpsRecords',{kind:'support'})).rejects.toMatchObject({code:'proibido'});eraseUser(w.ctx('rui'),'rui');expect(w.db.opsRecords.has(id)).toBe(false);});
 it('atribui, deteta conflito de concorrência, rejeita transições e persiste histórico',async()=>{const w=world(),{id}=await w.as('ana','createOpsRecord',record);await expect(w.as('ana','updateOpsRecord',{id,rev:1,action:'atribuir',assigned:'rui',note:'Não autorizado'})).rejects.toMatchObject({code:'proibido'});const r=await w.as('ana','updateOpsRecord',{id,rev:1,action:'assumir',note:'Vou tratar do registo'});expect(r).toMatchObject({assigned:'ana',state:'em_curso',rev:2});await expect(w.as('eva','updateOpsRecord',{id,rev:1,action:'nota',note:'Versão desatualizada'})).rejects.toMatchObject({code:'conflito'});await expect(w.as('ana','updateOpsRecord',{id,rev:2,action:'estado',state:'publicado',note:'Estado inadequado'})).rejects.toMatchObject({code:'invalido'});await w.as('ana','updateOpsRecord',{id,rev:2,action:'estado',state:'resolvido',note:'Fila verificada'});const reload=createDb();for(const [key,row] of w.saved){const [table]=key.split('|');tableOf(reload,table!)?.load(row as never);}expect(reload.opsRecords.get(id)).toMatchObject({state:'resolvido',rev:3,history:expect.arrayContaining([expect.objectContaining({note:'Fila verificada'})])});});
 it('preserva a meta de resposta RGPD conservadora também em registos antigos',async()=>{const w=world(),{id}=await w.as('rui','openHelpRequest',{...help,kind:'privacidade',category:'acesso'}),at=Date.UTC(2027,0,31,15),target=Date.UTC(2027,1,28);w.db.opsRecords.patch(id,{at,due:at+30*864e5});expect((await w.as('ana','getOpsRecords',list('privacidade'))).items.find(r=>r.id===id)?.due).toBe(target);expect((await w.as('rui','getMyHelpRequests',nil)).find(r=>r.id===id)?.due).toBe(target);await expect(w.as('ana','updateOpsRecord',{id,rev:1,action:'prazo',due:target+864e5,note:'Adiar sem preservar o prazo'})).rejects.toMatchObject({code:'proibido'});await expect(w.as('ana','updateOpsRecord',{id,rev:1,action:'prazo',note:'Apagar meta inicial'})).rejects.toMatchObject({code:'proibido'});w.pass(Date.UTC(2027,2,1)-T0);expect((await w.as('ana','getOpsRecords',list('privacidade'))).overdue).toBe(1);});
 it('exige revisão independente no pedido de privacidade',async()=>{const w=world(),{id}=await w.as('rui','openHelpRequest',{...help,kind:'privacidade',category:'acesso'});await w.as('ana','updateOpsRecord',{id,rev:1,action:'assumir',note:'Em análise'});await w.as('ana','updateOpsRecord',{id,rev:2,action:'estado',state:'em_revisao',note:'Confirma a resposta'});await expect(w.as('ana','updateOpsRecord',{id,rev:3,action:'estado',state:'resolvido',note:'Finalizado'})).rejects.toMatchObject({code:'proibido'});await w.as('eva','updateOpsRecord',{id,rev:3,action:'estado',state:'resolvido',note:'Revisão concluída'});expect(w.db.opsRecords.get(id)?.state).toBe('resolvido');});
 it('publica aviso agendado, cancela só o próprio e não sobrescreve aviso existente',async()=>{const w=world(),{id}=await w.as('ana','createOpsRecord',{...record,kind:'comunicacao'});await w.as('ana','updateOpsRecord',{id,rev:1,action:'estado',state:'agendado',scheduled:T0+300000,note:'Agendamento autorizado'});expect(w.db.site.has('aviso')).toBe(false);w.pass(300000);w.tick();expect(w.db.site.get('aviso')).toMatchObject({text:record.body,by:'ana'});expect(w.db.opsRecords.get(id)?.state).toBe('publicado');await w.as('ana','setNotice',{text:'Outro aviso ativo'});await w.as('ana','updateOpsRecord',{id,rev:3,action:'estado',state:'arquivado',note:'Terminado o comunicado'});expect(w.db.site.get('aviso')?.text).toBe('Outro aviso ativo');const {id:second}=await w.as('ana','createOpsRecord',{...record,kind:'comunicacao'});await expect(w.as('ana','updateOpsRecord',{id:second,rev:1,action:'estado',state:'publicado',note:'Tentativa de sobrepor'})).rejects.toMatchObject({code:'conflito'});});
 it('o piloto é consentido, específico e reversível',async()=>{const w=world(),{id}=await w.as('ana','createOpsRecord',{...record,kind:'experiencias'});await expect(w.as('rui','setOpsPilot',{on:true})).rejects.toMatchObject({code:'invalido'});await w.as('ana','updateOpsRecord',{id,rev:1,action:'estado',state:'ativo',note:'Piloto disponível'});expect((await w.as('rui','getOpsPilot',nil)).summary).toBeUndefined();await w.as('rui','openHelpRequest',help);await w.as('rui','setOpsPilot',{on:true});expect((await w.as('rui','getOpsPilot',nil)).summary).toEqual({open:1,resolved:0});expect((await w.as('gil','getOpsPilot',nil)).summary).toBeUndefined();await w.as('ana','updateOpsRecord',{id,rev:2,action:'estado',state:'pausado',note:'A avaliar resultados'});expect((await w.as('rui','getOpsPilot',nil)).summary).toBeUndefined();await w.as('rui','setOpsPilot',{on:false});expect((await w.as('rui','getOpsPilot',nil)).on).toBe(false);});
 it('permite versionar e confirmar leitura de artigo publicado',async()=>{const w=world(),{id}=await w.as('ana','createOpsRecord',{...record,kind:'conhecimento'});await w.as('ana','updateOpsRecord',{id,rev:1,action:'editar',note:'Nova versão',body:'Conteúdo melhorado.'});await w.as('ana','updateOpsRecord',{id,rev:2,action:'repor-versao',version:0,note:'Repor versão inicial'});await w.as('ana','updateOpsRecord',{id,rev:3,action:'estado',state:'publicado',note:'Revisão final'});await w.as('eva','updateOpsRecord',{id,rev:4,action:'confirmar-leitura',note:'Li o artigo'});expect(w.db.opsRecords.get(id)).toMatchObject({body:record.body,readBy:['eva'],versions:expect.arrayContaining([expect.objectContaining({body:'Conteúdo melhorado.'})])});});
 it('permite priorizar e ajustar prazo sem modificar o conteúdo original',async()=>{const w=world(),{id}=await w.as('rui','openHelpRequest',help);await w.as('ana','updateOpsRecord',{id,rev:1,action:'priorizar',priority:'critica',note:'Prioridade operacional'});await w.as('ana','updateOpsRecord',{id,rev:2,action:'prazo',due:T0+864e5,note:'Prazo ajustado'});expect(w.db.opsRecords.get(id)).toMatchObject({body:help.body,priority:'critica',due:T0+864e5});});
 it('cópias do servidor exigem administração e serviço configurado',async()=>{const w=world();await expect(w.as('rui','getOpsBackups',nil)).rejects.toMatchObject({code:'proibido'});expect(await w.as('ana','getOpsBackups',nil)).toEqual({configured:false,items:[]});await expect(w.as('ana','runOpsBackup',{action:'criar',why:'Criar ponto seguro'})).rejects.toThrow(/configurou/);});
 it('indisponibilidade de telemetria não é zero inventado',async()=>{const w=world();expect((await w.as('ana','getOpsSignals',nil)).find(s=>s.id==='erros-servidor')?.value).toBeNull();});
});
