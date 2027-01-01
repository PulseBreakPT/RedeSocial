// Fluxos operacionais persistentes. Informação privada só entra aqui por pedido explícito do titular.
import { active, as, audit, ban, changed, notify, type Ctx } from './ctx';
import { staffAllowed, permissionsFor } from './staffAccess';
import { Fault } from './schema';
import { HOUR, newId } from './text';
import { privacyResponseTarget } from './privacyDeadlines';
import { isLegalIntake, isChildSafetyIntake } from './legalDeadlines';

export const OPS_KINDS = ['alertas', 'tarefas', 'support', 'privacidade', 'seguranca', 'incidentes', 'backups', 'experiencias', 'comunicacao', 'conhecimento'] as const;
export type OpsKind = typeof OPS_KINDS[number];
export const OPS_STATES = ['novo', 'em_curso', 'aguarda', 'em_revisao', 'resolvido', 'arquivado', 'rascunho', 'publicado', 'agendado', 'pausado', 'ativo'] as const;
export type OpsState = typeof OPS_STATES[number];
export const OPS_PRIORITIES = ['normal', 'media', 'alta', 'critica'] as const;
export type OpsPriority = typeof OPS_PRIORITIES[number];
export interface OpsRecordRow {
  id: string; kind: OpsKind; title: string; body: string; at: number; updated: number; rev: number; author: string; owner?: string; assigned?: string; category?: string; state: OpsState; priority: OpsPriority; due?: number; previous?: string;
  publishedAt?: number; scheduled?: number; publishedBy?: string; readBy?: string[];
  history: { at: number; by: string; action: string; note: string; public?: boolean }[];
  versions?: { at: number; by: string; title: string; body: string }[];
}
export interface OpsPilotRow { id: string; on: boolean; at: number }
const K: Record<OpsKind, 'support'|'privacy'|'security'|'operations'|'training'> = { support: 'support', privacidade: 'privacy', seguranca: 'security', alertas: 'operations', tarefas: 'operations', incidentes: 'operations', backups: 'operations', experiencias: 'operations', comunicacao: 'operations', conhecimento: 'training' };
export const ownerKind = (kind: OpsKind) => kind === 'support' || kind === 'privacidade';
export const can = (x: Ctx, kind: OpsKind) => active(x, x.db.users.get(x.me)) && staffAllowed(x, K[kind]) && (!['backups','experiencias','comunicacao'].includes(kind) || x.db.users.get(x.me)?.role === 'admin');
export const allowed = (x: Ctx, kind: OpsKind) => { if (!can(x, kind)) ban('Não tens permissão para esta área.'); };
// Acesso a casos de segurança infantil requer simultaneamente as competências de segurança e menores.
export const canReadRecord=(x:Ctx,r:OpsRecordRow)=>can(x,r.kind)&&(!isChildSafetyIntake(r.category)||staffAllowed(x,'minors'));
export const staffFor = (x: Ctx, kind: OpsKind) => x.db.users.all().filter(u=>active(x,u)&&permissionsFor(x,u).includes(K[kind])&&(!['backups','experiencias','comunicacao'].includes(kind)||u.role==='admin'));
export const staffForRecord=(x:Ctx,r:OpsRecordRow)=>staffFor(x,r.kind).filter(u=>!isChildSafetyIntake(r.category)||permissionsFor(x,u).includes('minors'));
export const boss = (x:Ctx) => x.db.users.get(x.me)?.role==='admin';
function refresh(x: Ctx, r: OpsRecordRow) { changed(x, [...new Set([...staffForRecord(x,r).map((u)=>u.id), ...(r.owner ? [r.owner] : [])])], 'mod', 'me'); }
export const effectiveDue=(r:OpsRecordRow)=>r.kind==='privacidade'?Math.min(r.due??Infinity,privacyResponseTarget(r.at)):isLegalIntake(r.category)?r.due??r.at:r.due;
export const overdueAt=(r:OpsRecordRow,now:number)=>{const due=effectiveDue(r);return !closed(r)&&due!==undefined&&due<=now;};
export function ownOpsView(r: OpsRecordRow) { const { id, kind, title, body, state, category, at, updated, rev } = r; return { id, kind, title, body, state, category, at, updated, due:effectiveDue(r), rev, history: r.history.filter((h)=>h.public).map(({ at, action, note })=>({ at, action, note })) }; }
export const closed = (r: OpsRecordRow) => ['resolvido','arquivado'].includes(r.state);
export function make(x: Ctx, kind: OpsKind, title: string, body: string, priority: OpsPriority, extras: Partial<OpsRecordRow> = {}) {
  const r = x.db.opsRecords.put({ id: newId('op'), kind, title, body, priority, state: ['conhecimento','comunicacao','experiencias'].includes(kind) ? 'rascunho' : 'novo', at: x.now, updated: x.now, rev: 1, author: x.me, history: [{at:x.now,by:x.me,action:'Criado',note:'Registo aberto.', ...(ownerKind(kind) && { public: true })}], ...extras });
  audit(x, `Operações, ${kind}: abriu registo`, r.id); refresh(x,r); return r;
}
export function change(x: Ctx, r: OpsRecordRow, patch: Partial<OpsRecordRow>, action: string, note: string, publicly = false) {
  const next = x.db.opsRecords.patch(r.id, { ...patch, rev:r.rev+1, updated:x.now, history:[...r.history,{ at:x.now, by:x.me, action, note, ...(publicly && {public:true}) }] });
  audit(x, `Operações, ${r.kind}: ${action}`, r.id); refresh(x,next); return next;
}
/** Torna o comunicado visível somente se não sobrescrever outro aviso vigente. */
export function publishNotice(x: Ctx, r: OpsRecordRow) {
  if (r.body.length > 200) throw new Fault('O aviso público pode ter até 200 caracteres.');
  const a = x.db.site.get('aviso'); if (a && (a.until ?? Infinity)>x.now && a.at !== r.publishedAt) throw new Fault('Há outro aviso ativo. Retira-o primeiro.', 'conflito');
  x.db.site.put({ id:'aviso',text:r.body, by:x.me, at:x.now, until:x.now+24*HOUR });
  changed(x,x.db.users.all().map(u=>u.id),'me'); return x.now;
}
export function withdrawNotice(x: Ctx,r: OpsRecordRow) { const a=x.db.site.get('aviso'); if (a && a.at===r.publishedAt && a.by===r.publishedBy && a.text===r.body) { x.db.site.del('aviso'); changed(x,x.db.users.all().map(u=>u.id),'me'); } }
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
