// Fluxos operacionais persistentes. Informação privada só entra aqui por pedido explícito do titular.
import { active, as, audit, ban, changed, need, notify, read, write, type Ctx } from './ctx';
import { staffAllowed, permissionsFor } from './staffAccess';
import { bool, Fault, id, int, none, obj, one, opt, text } from './schema';
import { DAY, fold, HOUR, newId } from './text';
import { privacyResponseTarget } from './privacyDeadlines';
import { LEGAL_INTAKE, LEGAL_INTAKE_KINDS, legalIntakeDeadline, isLegalIntake, isChildSafetyIntake } from './legalDeadlines';

export const OPS_KINDS = ['alertas', 'tarefas', 'support', 'privacidade', 'seguranca', 'incidentes', 'backups', 'experiencias', 'comunicacao', 'conhecimento'] as const;
export type OpsKind = typeof OPS_KINDS[number];
export const OPS_STATES = ['novo', 'em_curso', 'aguarda', 'em_revisao', 'resolvido', 'arquivado', 'rascunho', 'publicado', 'agendado', 'pausado', 'ativo'] as const;
export type OpsState = typeof OPS_STATES[number];
export const OPS_PRIORITIES = ['normal', 'media', 'alta', 'critica'] as const;
export type OpsPriority = typeof OPS_PRIORITIES[number];
const PRIVACY_TYPES = ['acesso', 'correcao', 'eliminacao', 'conservacao', 'outro'] as const;
const SUPPORT_TYPES = ['conta', 'seguranca', 'erro', 'acessibilidade', 'outro'] as const;
export interface OpsRecordRow {
  id: string; kind: OpsKind; title: string; body: string; at: number; updated: number; rev: number; author: string; owner?: string; assigned?: string; category?: string; state: OpsState; priority: OpsPriority; due?: number; previous?: string;
  publishedAt?: number; scheduled?: number; publishedBy?: string; readBy?: string[];
  history: { at: number; by: string; action: string; note: string; public?: boolean }[];
  versions?: { at: number; by: string; title: string; body: string }[];
}
export interface OpsPilotRow { id: string; on: boolean; at: number }
const K: Record<OpsKind, 'support'|'privacy'|'security'|'operations'|'training'> = { support: 'support', privacidade: 'privacy', seguranca: 'security', alertas: 'operations', tarefas: 'operations', incidentes: 'operations', backups: 'operations', experiencias: 'operations', comunicacao: 'operations', conhecimento: 'training' };
const ownerKind = (kind: OpsKind) => kind === 'support' || kind === 'privacidade';
const can = (x: Ctx, kind: OpsKind) => active(x, x.db.users.get(x.me)) && staffAllowed(x, K[kind]) && (!['backups','experiencias','comunicacao'].includes(kind) || x.db.users.get(x.me)?.role === 'admin');
const allowed = (x: Ctx, kind: OpsKind) => { if (!can(x, kind)) ban('Não tens permissão para esta área.'); };
// Acesso a casos de segurança infantil requer simultaneamente as competências de segurança e menores.
const canReadRecord=(x:Ctx,r:OpsRecordRow)=>can(x,r.kind)&&(!isChildSafetyIntake(r.category)||staffAllowed(x,'minors'));
const staffFor = (x: Ctx, kind: OpsKind) => x.db.users.all().filter(u=>active(x,u)&&permissionsFor(x,u).includes(K[kind])&&(!['backups','experiencias','comunicacao'].includes(kind)||u.role==='admin'));
const staffForRecord=(x:Ctx,r:OpsRecordRow)=>staffFor(x,r.kind).filter(u=>!isChildSafetyIntake(r.category)||permissionsFor(x,u).includes('minors'));
const boss = (x:Ctx) => x.db.users.get(x.me)?.role==='admin';
function refresh(x: Ctx, r: OpsRecordRow) { changed(x, [...new Set([...staffForRecord(x,r).map((u)=>u.id), ...(r.owner ? [r.owner] : [])])], 'mod', 'me'); }
const effectiveDue=(r:OpsRecordRow)=>r.kind==='privacidade'?Math.min(r.due??Infinity,privacyResponseTarget(r.at)):isLegalIntake(r.category)?r.due??r.at:r.due;
const overdueAt=(r:OpsRecordRow,now:number)=>{const due=effectiveDue(r);return !closed(r)&&due!==undefined&&due<=now;};
export function ownOpsView(r: OpsRecordRow) { const { id, kind, title, body, state, category, at, updated, rev } = r; return { id, kind, title, body, state, category, at, updated, due:effectiveDue(r), rev, history: r.history.filter((h)=>h.public).map(({ at, action, note })=>({ at, action, note })) }; }
const closed = (r: OpsRecordRow) => ['resolvido','arquivado'].includes(r.state);
const titleText = text(120, 4), bodyText = text(3000, 5), notes = text(1000, 3);
const nextStates: Record<OpsState, OpsState[]> = { novo: ['em_curso','aguarda','em_revisao'], em_curso: ['aguarda','em_revisao','resolvido'], aguarda: ['em_curso','em_revisao'], em_revisao: ['em_curso','resolvido'], resolvido: ['em_curso','arquivado'], arquivado: ['em_curso','rascunho'], rascunho: ['publicado','agendado','ativo','arquivado'], publicado: ['rascunho','arquivado'], agendado: ['rascunho','publicado','arquivado'], ativo: ['pausado','resolvido'], pausado: ['ativo','resolvido'] };
function make(x: Ctx, kind: OpsKind, title: string, body: string, priority: OpsPriority, extras: Partial<OpsRecordRow> = {}) {
  const r = x.db.opsRecords.put({ id: newId('op'), kind, title, body, priority, state: ['conhecimento','comunicacao','experiencias'].includes(kind) ? 'rascunho' : 'novo', at: x.now, updated: x.now, rev: 1, author: x.me, history: [{at:x.now,by:x.me,action:'Criado',note:'Registo aberto.', ...(ownerKind(kind) && { public: true })}], ...extras });
  audit(x, `Operações, ${kind}: abriu registo`, r.id); refresh(x,r); return r;
}
function change(x: Ctx, r: OpsRecordRow, patch: Partial<OpsRecordRow>, action: string, note: string, publicly = false) {
  const next = x.db.opsRecords.patch(r.id, { ...patch, rev:r.rev+1, updated:x.now, history:[...r.history,{ at:x.now, by:x.me, action, note, ...(publicly && {public:true}) }] });
  audit(x, `Operações, ${r.kind}: ${action}`, r.id); refresh(x,next); return next;
}
/** Torna o comunicado visível somente se não sobrescrever outro aviso vigente. */
function publishNotice(x: Ctx, r: OpsRecordRow) {
  if (r.body.length > 200) throw new Fault('O aviso público pode ter até 200 caracteres.');
  const a = x.db.site.get('aviso'); if (a && (a.until ?? Infinity)>x.now && a.at !== r.publishedAt) throw new Fault('Há outro aviso ativo. Retira-o primeiro.', 'conflito');
  x.db.site.put({ id:'aviso',text:r.body, by:x.me, at:x.now, until:x.now+24*HOUR });
  changed(x,x.db.users.all().map(u=>u.id),'me'); return x.now;
}
function withdrawNotice(x: Ctx,r: OpsRecordRow) { const a=x.db.site.get('aviso'); if (a && a.at===r.publishedAt && a.by===r.publishedBy && a.text===r.body) { x.db.site.del('aviso'); changed(x,x.db.users.all().map(u=>u.id),'me'); } }
/** Um sinal do servidor passa a registo na área de segurança e avisa quem lá trabalha. Enquanto estiver aberto não se repete: junta-se ao que já existe, uma vez por hora. */
export function raiseSecuritySignal(x:Ctx,s:{kind:'leitura'|'recusas';user:string;count:number}|{kind:'entrada'|'sondagem';count:number}):boolean {
  const noUser=s.kind==='entrada'||s.kind==='sondagem';const u=noUser?undefined:x.db.users.get((s as {user:string}).user);if(!noUser&&!u)return false;
  const category=s.kind==='entrada'?'sinal:entrada':s.kind==='sondagem'?'sinal:sondagem':`sinal:${s.kind}:${(s as {user:string}).user}`,open=x.db.opsRecords.by('kind','seguranca').find(r=>r.category===category&&!closed(r));
  if(open){if(x.now-open.updated<HOUR)return false;change(x,open,{},'Voltou a acontecer',`Contagem em dez minutos: ${s.count}.`);}
  else {
    const [title,body]=s.kind==='leitura'?[`Leitura em massa: @${u!.handle}`,`Esta conta leu ${s.count} registos diferentes em menos de dez minutos. Pode ser uso intenso ou alguém a recolher dados. Vê a conta antes de decidir.`]
      :s.kind==='recusas'?[`Muitos acessos recusados: @${u!.handle}`,`Esta conta teve ${s.count} pedidos recusados em menos de dez minutos. É o que acontece quando alguém troca números no endereço para ver o que não é seu. Nada foi mostrado.`]
      :s.kind==='entrada'?['Ataque à entrada',`Os limites travaram ${s.count} tentativas de entrar em menos de dez minutos, somando todos os endereços. Pode ser alguém a experimentar palavras-passe.`]
      :['Sondagem de portas',`Houve ${s.count} pedidos a endereços-isco (como /.env ou /.git) em menos de dez minutos. É o rasto de robôs à procura de falhas conhecidas. Não há nada nesses endereços e não se guardou quem foi.`];
    make(x,'seguranca',title!,body!,'alta',{category});
  }
  for(const w of staffFor(x,'seguranca'))notify(x,w.id,'moderacao',{href:'/administracao?ver=seguranca',key:category,text:'Há um alerta de segurança por ver.'});
  return true;
}
export function tickOps(x:Ctx) {
  for(const r of x.db.opsRecords.by('kind','comunicacao')) if(r.state==='agendado' && (r.scheduled??Infinity)<=x.now){
    const y=as(x,r.publishedBy??r.author); if(!can(y,r.kind)) { change(x,r,{state:'rascunho',scheduled:undefined},'Publicação não executada','A conta responsável perdeu a autorização.'); continue; }
    try {const at=publishNotice(y,r); change(y,r,{state:'publicado',publishedAt:at,scheduled:undefined},'Publicado pelo agendamento','Aviso de 24 horas.');} catch(e) {change(y,r,{state:'rascunho',scheduled:undefined},'Publicação não executada',e instanceof Fault?e.message:'Falhou o agendamento.');}
  }
}
export function forgetOpsUser(x:Ctx, who:string) { const d=x.db; d.opsPilots.del(who); for(const r of d.opsRecords.all()) {
  if(r.category===`sinal:leitura:${who}`||r.category===`sinal:recusas:${who}`){ d.opsRecords.del(r.id); continue; }
  if(r.owner===who){ d.opsRecords.del(r.id); continue; }
  if(r.assigned===who || r.author===who || r.publishedBy===who || r.readBy?.includes(who) || r.history.some(h=>h.by===who) || r.versions?.some(v=>v.by===who)) d.opsRecords.patch(r.id,{ assigned:r.assigned===who?undefined:r.assigned, author:r.author===who?'apagado':r.author,publishedBy:r.publishedBy===who?undefined:r.publishedBy,readBy:r.readBy?.filter(id=>id!==who),history:r.history.map(h=>h.by===who?{...h,by:'apagado'}:h),versions:r.versions?.map(v=>v.by===who?{...v,by:'apagado'}:v) });
} }
const kindSchema = one(...OPS_KINDS), prioritySchema=one(...OPS_PRIORITIES);
const signals=(x:Ctx)=>{
  const d=x.db, open=d.reports.by('state','aberta'), late=open.filter(r=>x.now-r.at>DAY), critical=open.filter(r=>r.level===3||r.up||r.weight>=60), machine=x.env.status?.(), metrics=machine?.minutes;
  const queue=d.posts.by('status','agendado').filter(p=>p.at<x.now-2*6e4).length+d.messages.by('due','sim').filter(m=>m.due!<x.now-2*6e4).length;
  const failures=metrics?.reduce((a,b)=>a+b.bad,0), all=metrics?.reduce((a,b)=>a+b.n,0), due=d.opsRecords.all().filter(r=>canReadRecord(x,r)&&overdueAt(r,x.now)), legalOpen=can(x,'seguranca')?d.opsRecords.by('kind','seguranca').filter(r=>isLegalIntake(r.category)&&canReadRecord(x,r)&&!closed(r)):[], legalLate=legalOpen.filter(r=>overdueAt(r,x.now)).length;
  const child=can(x,'seguranca')&&staffAllowed(x,'minors')?x.env.childSafetyAlertStatus?.():undefined;
  return [
    ...(child?[{id:'alerta-reservado-infantil',title:'Segurança infantil — alertas reservados',value:child.unacknowledged,detail:`${child.overdue} sem confirmação após a meta interna; ${child.enabled?'alerta ativo':'alerta desativado'}; ${!child.mailConfigured?'SMTP não configurado':child.deliveryFailure?'falha de entrega':'transporte sem falha registada'}. ${child.noEligibleStaff?'Há casos sem equipa elegível. ':''}${child.backupDesignated?'Suplência designada.':'Suplência humana não designada.'}`,href:'/administracao?ver=seguranca',priority:'critica' as const,alertState:child}]:[]),
    {id:'denuncias-graves', title:'Denúncias a priorizar', value:critical.length, detail:'Gravidade alta, escalamento ou peso de triagem ≥ 60.',href:'/moderacao', priority:'critica'},
    {id:'denuncias-atrasadas',title:'Denúncias há mais de 24 h',value:late.length,detail:'Tempo desde a abertura; não é um julgamento de culpa.',href:'/moderacao',priority:'alta'},
    {id:'fila-atrasada',title:'Tarefas automáticas atrasadas',value:queue,detail:'Publicações e mensagens agendadas em atraso. Não revela conteúdo.',href:'/administracao?ver=sistema',priority:'media'},
    {id:'erros-servidor',title:'Erros internos na última hora',value:failures??null,detail:all===undefined?'Telemetria indisponível neste ambiente.':`${all} pedidos medidos; apenas respostas 5xx.`,href:'/administracao?ver=sistema',priority:'alta'},
    {id:'prazos-legais',title:'Encaminhamentos legais urgentes',value:can(x,'seguranca')?legalOpen.length:null,detail:can(x,'seguranca')?`Diligência imediata em todos os casos abertos; ${legalLate} com meta provisória atingida e ${legalOpen.length-legalLate} antes da meta. Não é uma decisão jurídica.`:'Só a equipa de segurança pode consultar.',href:'/administracao?ver=seguranca',priority:'critica'},
    {id:'prazos-operacoes',title:'Prazos operacionais ultrapassados',value:due.length,detail:'Só registos das tuas áreas autorizadas.',href:'/administracao?ver=tarefas',priority:'alta'},
  ] as const;
};

export const opsAdmin = {
  getOpsBackups: read('mod',none,async(x)=>{allowed(x,'backups');return {configured:!!x.env.backups,items:x.env.backups?await x.env.backups.list():[]};}),
  runOpsBackup: write('mod',obj({action:one('criar','validar'),id:opt(id),why:notes}),(x,i)=>{allowed(x,'backups');const port=need(x.env.backups,'O operador ainda não configurou uma pasta e chave privadas de cópia.');return (async()=>{const result=i.action==='criar'?await port.create():await port.verify(need(i.id,'Escolhe uma cópia.'));audit(x,`Cópia de base de dados: ${i.action}, ${i.why}`,result.id);changed(x,staffFor(x,'backups').map(u=>u.id),'mod');return result;})();}),
  getOpsRecords: read('mod',obj({kind:kindSchema,q:text(80),state:opt(one(...OPS_STATES)),offset:int(0,100000),take:int(1,100)}),(x,i)=>{
    allowed(x,i.kind); const f=fold(i.q), rows=x.db.opsRecords.by('kind',i.kind).filter(r=>canReadRecord(x,r)&&(i.kind!=='conhecimento'||boss(x)||r.state==='publicado')).filter(r=>!f||fold(`${r.id} ${r.title} ${r.body}`).includes(f)).sort((a,b)=>Number(closed(a))-Number(closed(b))||OPS_PRIORITIES.indexOf(b.priority)-OPS_PRIORITIES.indexOf(a.priority)||b.updated-a.updated||a.id.localeCompare(b.id));
    const hit=rows.filter(r=>!i.state||r.state===i.state); return {total:hit.length, open:rows.filter(r=>!closed(r)).length, overdue: rows.filter(r=>overdueAt(r,x.now)).length, items:hit.slice(i.offset,i.offset+i.take).map(r=>i.kind==='conhecimento'&&!boss(x)?{...r,versions:undefined,history:r.history.filter(h=>h.by===x.me&&h.action==='Leitura confirmada'),readBy:r.readBy?.filter(id=>id===x.me)}:r.kind==='privacidade'?{...r,due:effectiveDue(r)}:r), staff:staffFor(x,i.kind).map(u=>({id:u.id,name:u.name,childSafety:permissionsFor(x,u).includes('minors')})), legalKinds:LEGAL_INTAKE_KINDS.filter(k=>k!=='csam'||staffAllowed(x,'minors')), me:x.me,canEdit:i.kind!=='conhecimento'||boss(x),pilot: i.kind==='experiencias'?{volunteers:x.db.opsPilots.all().filter(p=>p.on).length,implemented:'Pré-visualização do resumo de pedidos'}:undefined};
  }),
  /** Registo reservado de sinal/ordem alegada. O relógio parte do evento comunicado, não do momento de abrir a ficha. */
  createLegalIntake: write('mod',obj({kind:one(...LEGAL_INTAKE_KINDS),trigger:int(0,9e15),reference:text(48,4),correction:opt(text(500,10))}),(x,i)=>{
    allowed(x,'seguranca'); if(i.kind==='csam'&&!staffAllowed(x,'minors'))ban('É necessária competência de proteção de menores.'); if(i.trigger>x.now)throw new Fault('O momento do evento não pode estar no futuro.');
    if(!/^[A-Za-z0-9][A-Za-z0-9_-]{3,47}$/.test(i.reference))throw new Fault('Usa uma referência interna sem nomes, dados pessoais ou conteúdo.');
    const rule=LEGAL_INTAKE[i.kind], title=`${rule.title} — ${i.reference}`, category=`legal:${i.kind}`, previous=x.db.opsRecords.by('kind','seguranca').find(r=>r.category===category&&fold(r.title)===fold(title)), due=legalIntakeDeadline(i.kind,i.trigger);
    if(previous){
      const before=effectiveDue(previous)!;
      if(due>=before)return{id:previous.id,status:due===before?'existente' as const:'mantido' as const,due:before};
      if(!i.correction)throw new Fault('O evento indicado é anterior. Fundamenta a correção sem dados pessoais; a meta não pode ser adiada.');
      // Aumenta a urgência, não substitui o registo original nem permite encerrar sem nova avaliação independente.
      change(x,previous,{due,priority:'critica',state:'em_revisao'},'Estado: em_revisao',`Correção do evento assinalado: ${new Date(i.trigger).toISOString()}; meta anterior: ${new Date(before).toISOString()}; meta antecipada: ${new Date(due).toISOString()}. Motivo: ${i.correction}`);
      return{id:previous.id,status:'antecipado' as const,due};
    }
    const body=`Referência interna: ${i.reference}. Evento assinalado em ${new Date(i.trigger).toISOString()}. Referência condicional: ${rule.law}. ${rule.trigger} Prazo de triagem provisório: ${rule.hours===0?'imediato':rule.hours+' horas após o evento'}. Verificar por canal independente, não copiar provas sensíveis nem transmitir dados sem autorização específica. Não constitui decisão jurídica nem envio.`;
    return{id:make(x,'seguranca',title,body,'critica',{category,due}).id,status:'criado' as const,due};
  }),
  createOpsRecord: write('mod',obj({kind:kindSchema,title:titleText,body:bodyText,priority:prioritySchema,due:opt(int(0,9e15)),signal:opt(id)}),(x,i)=>{
    allowed(x,i.kind); if(i.kind==='conhecimento'&&!boss(x))ban('Só a administração publica artigos internos.'); if(ownerKind(i.kind)) ban('Os pedidos têm de ser apresentados pelo titular.');
    if(i.kind==='comunicacao'&&i.body.length>200) throw new Fault('O aviso pode ter até 200 caracteres.');
    if(i.due!==undefined&&i.due<=x.now) throw new Fault('O prazo tem de ser futuro.');
    if(i.signal){if(i.signal==='alerta-reservado-infantil')ban('Consulta este alerta apenas na área reservada de segurança.');if(!['alertas','tarefas'].includes(i.kind))throw new Fault('Sinal inválido.'); if(['prazos-legais','prazos-operacoes'].includes(i.signal)&&x.db.opsRecords.all().some(r=>isChildSafetyIntake(r.category)&&canReadRecord(x,r)&&!closed(r)))ban('Consulta os encaminhamentos reservados na área de segurança. Não copies agregados para tarefas partilhadas.'); const s=signals(x).find(k=>k.id===i.signal); if(!s||!s.value)throw new Fault('O sinal já não está ativo.'); const old=x.db.opsRecords.by('kind',i.kind).find(r=>r.category===i.signal&&!closed(r)); if(old)return{id:old.id}; return{id:make(x,i.kind,s.title,s.detail,s.priority as OpsPriority,{category:i.signal}).id};}
    if(i.kind==='experiencias'&&x.db.opsRecords.by('kind',i.kind).some(r=>!closed(r)&&r.state!=='arquivado'))throw new Fault('Só existe um piloto implementado. Arquiva o anterior antes de criar outro.','conflito');
    return {id:make(x,i.kind,i.title,i.body,i.priority,{due:i.due,...(i.kind==='experiencias'&&{category:'resumo-pedidos'})}).id};
  }),
  updateOpsRecord: write('mod',obj({id,rev:int(1,1e9),action:one('assumir','atribuir','desatribuir','nota','responder','editar','estado','confirmar-leitura','repor-versao','priorizar','prazo'),note:notes,assigned:opt(id),state:opt(one(...OPS_STATES)),priority:opt(prioritySchema),due:opt(int(0,9e15)),title:opt(titleText),body:opt(bodyText),scheduled:opt(int(0,9e15)),version:opt(int(0,1e6))}),(x,i)=>{
    const r=need(x.db.opsRecords.get(i.id)); if(!canReadRecord(x,r))ban('Não tens permissão para este registo.'); if(r.kind==='conhecimento'&&!boss(x)&&i.action!=='confirmar-leitura')ban('Só a administração edita artigos internos.'); if(r.rev!==i.rev)throw new Fault('O registo foi alterado. Atualiza antes de continuar.','conflito');
    if(r.owner===x.me)ban('Outra pessoa da equipa tem de tratar do teu próprio pedido.');
    if(isLegalIntake(r.category)&&['editar','repor-versao','prazo','priorizar'].includes(i.action))ban('O evento original e prioridade ficam preservados. Para antecipar a meta, volta a registar a mesma referência com fundamentação.');
    if(i.action==='assumir'||i.action==='atribuir'||i.action==='desatribuir') {const who=i.action==='assumir'?x.me:i.action==='atribuir'?i.assigned:undefined; if(who===r.owner)ban('O titular não pode ser responsável pelo próprio pedido.');if(who&&!staffForRecord(x,r).some(u=>u.id===who))ban('O responsável não tem permissão para esta área.');if(i.action==='atribuir'&&!who)throw new Fault('Escolhe o responsável.');return change(x,r,{assigned:who,...(who&&r.state==='novo'&&{state:'em_curso' as const})},'Responsabilidade alterada',i.note);}
    if(i.action==='priorizar'){if(!i.priority)throw new Fault('Escolhe a prioridade.');return change(x,r,{priority:i.priority},'Prioridade alterada',i.note);}
    if(i.action==='prazo'){if(r.kind==='privacidade'&&(i.due===undefined||i.due>privacyResponseTarget(r.at)))ban('A meta interna inicial de resposta não pode ser removida ou adiada além da referência conservadora. Regista prorrogações jurídicas fundamentadas sem apagar o alerta original.');if(i.due!==undefined&&i.due<=x.now)throw new Fault('O prazo tem de ser futuro.');return change(x,r,{due:i.due},'Prazo alterado',i.note);}
    if(i.action==='nota')return change(x,r,{},'Nota interna',i.note);
    if(i.action==='responder'){if(!ownerKind(r.kind)||!r.owner)ban('Este registo não é um pedido de utilizador.');const n=change(x,r,{},'Resposta da equipa',i.note,true);notify(as(x,'sistema'),r.owner!,'moderacao',{href:'/definicoes/apoio',key:`ops:${r.id}:${n.rev}`,text:'Tens uma resposta a um pedido de apoio.'});return n;}
    if(i.action==='confirmar-leitura'){if(r.kind!=='conhecimento'||r.state!=='publicado')ban('Só se confirma a leitura de um artigo publicado.');if(r.readBy?.includes(x.me))return r;return change(x,r,{readBy:[...r.readBy??[],x.me]},'Leitura confirmada','');}
    if(i.action==='editar'||i.action==='repor-versao'){
      if(ownerKind(r.kind))ban('O texto original do pedido não pode ser alterado.');if(['publicado','agendado','ativo'].includes(r.state))ban('Volta a rascunho ou pausa antes de editar.');
      const v=i.action==='repor-versao'?need(r.versions?.[i.version??-1]):undefined, title=v?.title??i.title??r.title,body=v?.body??i.body??r.body;if(r.kind==='comunicacao'&&body.length>200)throw new Fault('O aviso pode ter até 200 caracteres.');if(i.due!==undefined&&i.due<=x.now)throw new Fault('O prazo tem de ser futuro.');
      return change(x,r,{title,body,priority:i.priority??r.priority,due:i.due??r.due,versions:[...r.versions??[],{at:x.now,by:x.me,title:r.title,body:r.body}],readBy:[]},v?'Versão reposta':'Registo editado',i.note);
    }
    const state=need(i.state,'Escolhe um estado.');if(!nextStates[r.state].includes(state))throw new Fault('Transição de estado inválida.');
    if(r.kind==='conhecimento'&&!['rascunho','publicado','arquivado'].includes(state)||r.kind==='comunicacao'&&!['rascunho','publicado','agendado','arquivado'].includes(state)||r.kind==='experiencias'&&!['rascunho','ativo','pausado','resolvido','arquivado'].includes(state)||!['conhecimento','comunicacao','experiencias'].includes(r.kind)&&['rascunho','publicado','agendado','pausado','ativo'].includes(state))throw new Fault('Esse estado não serve para este tipo de registo.');
    if(isLegalIntake(r.category)&&state==='resolvido'&&(r.state!=='em_revisao'||r.assigned===x.me||r.author===x.me||r.history.findLast(h=>h.action==='Estado: em_revisao')?.by===x.me||i.note.trim().length<20))ban('O encaminhamento requer revisão por outra pessoa e nota da evidência de conclusão. Não executa comunicações externas.');
    if(r.kind==='backups'&&state==='resolvido'&&(r.state!=='em_revisao'||r.assigned===x.me||r.author===x.me||r.history.findLast(h=>h.action==='Estado: em_revisao')?.by===x.me))ban('Um pedido de restauro ou verificação exige revisão independente. A operação técnica não é executada aqui.');
    if(r.kind==='privacidade'&&state==='resolvido'&&(r.state!=='em_revisao'||r.author===x.me||r.assigned===x.me||r.history.findLast(h=>h.action==='Estado: em_revisao')?.by===x.me))ban('A conclusão de um pedido de privacidade exige segunda revisão.');
    const patch:Partial<OpsRecordRow>={state};
    if(r.kind==='comunicacao') {if(state==='publicado'){patch.publishedAt=publishNotice(x,r);patch.publishedBy=x.me;patch.scheduled=undefined;}else if(state==='agendado'){if(!i.scheduled||i.scheduled<=x.now||i.scheduled>x.now+30*DAY)throw new Fault('Escolhe uma data nos próximos 30 dias.');patch.scheduled=i.scheduled;patch.publishedBy=x.me;} else {withdrawNotice(x,r);patch.scheduled=undefined;}}
    const n=change(x,r,patch,`Estado: ${state}`,i.note,ownerKind(r.kind)); if(r.owner)notify(as(x,'sistema'),r.owner,'moderacao',{href:'/definicoes/apoio',key:`ops:${r.id}:${n.rev}`,text:'O estado do teu pedido de apoio mudou.'}); return n;
  }),
  openHelpRequest: write('me',obj({kind:one('support','privacidade'),category:one(...SUPPORT_TYPES,...PRIVACY_TYPES.filter(k=>k!=='outro')),title:titleText,body:bodyText}),(x,i)=>{
    const categories:readonly string[]=i.kind==='support'?SUPPORT_TYPES:PRIVACY_TYPES;if(!categories.includes(i.category))throw new Fault('Escolhe uma categoria válida.');
    const existing=x.db.opsRecords.by('owner',x.me);if(existing.filter(r=>!closed(r)).length>=10)throw new Fault('Já tens dez pedidos abertos. Responde aos anteriores primeiro.','limite');const same=existing.find(r=>r.kind===i.kind&&!closed(r)&&r.title===i.title&&r.body===i.body);if(same)return{id:same.id};
    // O mesmo assunto no mesmo dia continua no pedido que já está aberto: a equipa lê tudo de seguida. Os de privacidade contam prazos, por isso ficam cada um por si.
    const near=i.kind==='support'&&i.category!=='outro'?existing.find(r=>r.kind==='support'&&r.category===i.category&&!closed(r)&&r.at>x.now-DAY):undefined;if(near){change(x,near,{},'Mais pormenores do titular',`${i.title}\n${i.body}`,true);return{id:near.id,joined:true};}
    const r=make(x,i.kind,i.title,i.body,i.kind==='privacidade'||i.category==='seguranca'?'alta':'normal',{owner:x.me,category:i.category,due:i.kind==='privacidade'?privacyResponseTarget(x.now):x.now+3*DAY});return{id:r.id};
  },true),
  getMyHelpRequests: read('me',none,(x)=>x.db.opsRecords.by('owner',x.me).sort((a,b)=>b.updated-a.updated).map(ownOpsView)),
  replyHelpRequest: write('me',obj({id,rev:int(1,1e9),text:notes}),(x,i)=>{const r=need(x.db.opsRecords.get(i.id));if(r.owner!==x.me)ban('Este pedido não é teu.');if(r.rev!==i.rev)throw new Fault('Atualiza o pedido primeiro.','conflito');if(r.state==='arquivado')ban('Este pedido está arquivado. Abre um novo.');return ownOpsView(change(x,r,{state:'em_curso'},'Resposta do titular',i.text,true));},true),
  getOpsSignals:read('mod',none,(x)=>{const general=staffAllowed(x,'operations')||staffAllowed(x,'insights'),reserved=can(x,'seguranca')&&staffAllowed(x,'minors');if(!general&&!reserved)ban('Não tens permissão para esta área.');const rows=signals(x);return general?rows:rows.filter(s=>s.id==='alerta-reservado-infantil');}),
  exportOpsRecords:read('mod',obj({kind:kindSchema}),(x,i)=>{allowed(x,i.kind);if(ownerKind(i.kind)||i.kind==='seguranca')ban('Não se exportam casos pessoais em massa.');return x.db.opsRecords.by('kind',i.kind).slice(0,1000).map(({id,kind,state,priority,at,updated,due})=>({id,kind,state,priority,at,updated,due}));}),
  getOpsPilot:read('me',none,(x)=>({on:x.db.opsPilots.get(x.me)?.on??false, available:x.db.opsRecords.by('kind','experiencias').some(r=>r.state==='ativo'), summary:x.db.opsPilots.get(x.me)?.on&&x.db.opsRecords.by('kind','experiencias').some(r=>r.state==='ativo')?{open:x.db.opsRecords.by('owner',x.me).filter(r=>!closed(r)).length,resolved:x.db.opsRecords.by('owner',x.me).filter(closed).length}:undefined})),
  setOpsPilot:write('me',obj({on:bool}),(x,i)=>{if(i.on&&!x.db.opsRecords.by('kind','experiencias').some(r=>r.state==='ativo'))throw new Fault('Não há piloto ativo.');x.db.opsPilots.put({id:x.me,on:i.on,at:x.now});changed(x,[x.me],'me');}),
};
