// Instruções internas versionadas: as regras públicas continuam em /regras.
// Uma proposta nunca altera as regras públicas nem dispara sanções automaticamente.
import { audit, ban, changed, isStaff, need, read, write, type Ctx } from './ctx';
import { REASONS } from './mod';
import { Fault, id, int, none, obj, one, opt, text } from './schema';
import { DAY, newId } from './text';
import { TERMS } from './terms';

export interface AdminRuleVersion {
  id: string; key: string; version: number; reason: string; title: string; guidance: string; examples: string;
  severity: number; terms: string; author: string; created: number; predecessor?: string;
  state: 'rascunho' | 'publicada' | 'arquivada' | 'rejeitada'; reviewedBy?: string; reviewedAt?: number; decision?: string;
}
const team = (x: Ctx) => { if (!isStaff(x)) ban('Só a equipa consulta orientações de moderação.'); };
const admin = (x: Ctx) => { if (x.db.users.get(x.me)?.role !== 'admin') ban('Só a administração altera orientações.'); };
const announce = (x: Ctx) => changed(x,x.db.users.all().filter(u=>u.role !== 'pessoa').map(u=>u.id),'mod');
export const adminRuleOps = {
  getAdminRules: read('mod',none,x=> {team(x); return { currentTerms:TERMS, items:x.db.adminRules.all().sort((a,b)=>b.created-a.created).map(r=>({...r, authorName:x.db.users.get(r.author)?.name ?? 'Conta indisponível', reviewerName:r.reviewedBy ? x.db.users.get(r.reviewedBy)?.name ?? 'Conta indisponível' : undefined})) };}),
  proposeAdminRule: write('mod',obj({ previous:opt(id), reason:one(...REASONS), title:text(100,5), guidance:text(1800,20), examples:text(1000), severity:int(1,4) }), (x,i)=>{
    admin(x); const prev=i.previous ? need(x.db.adminRules.get(i.previous),'Versão anterior não encontrada.') : undefined;
    if(prev && prev.state==='rascunho') throw new Fault('Resolve a proposta pendente antes de criar outra.','conflito');
    const key=prev?.key ?? newId('regra'), versions=x.db.adminRules.by('key',key);
    if(versions.some(v=>v.state==='rascunho')) throw new Fault('Já existe uma proposta pendente para esta orientação.','conflito');
    const row:AdminRuleVersion={id:newId('rgv'),key,version:Math.max(0,...versions.map(v=>v.version))+1,reason:i.reason,title:i.title,guidance:i.guidance,examples:i.examples,severity:i.severity,terms:TERMS,author:x.me,created:x.now,predecessor:prev?.id,state:'rascunho'};
    x.db.adminRules.put(row);audit(x,`Propôs orientação ${row.title} v${row.version}`,row.id);announce(x);return {id:row.id};
  }),
  decideAdminRule:write('mod',obj({id,decision:one('publicar','rejeitar'),why:text(500,5)}),(x,i)=>{
    admin(x);const r=need(x.db.adminRules.get(i.id));if(r.state!=='rascunho')throw new Fault('Proposta já revista.','conflito');
    if(r.author===x.me)ban('Outra pessoa da administração deve rever a proposta.');
    if(i.decision==='publicar' && r.terms!==TERMS)throw new Fault('As regras públicas mudaram; cria uma nova proposta.','conflito');
    if(i.decision==='publicar') for(const v of x.db.adminRules.by('key',r.key))if(v.state==='publicada')x.db.adminRules.patch(v.id,{state:'arquivada'});
    x.db.adminRules.patch(r.id,{state:i.decision==='publicar'?'publicada':'rejeitada',reviewedBy:x.me,reviewedAt:x.now,decision:i.why});audit(x,`${i.decision==='publicar'?'Publicou':'Rejeitou'} orientação ${r.title} v${r.version}: ${i.why}`,r.id);announce(x);
  }),
  archiveAdminRule:write('mod',obj({id,why:text(500,5)}),(x,i)=>{
    admin(x);const r=need(x.db.adminRules.get(i.id));if(r.state!=='publicada')throw new Fault('A orientação não está publicada.','conflito');
    x.db.adminRules.patch(r.id,{state:'arquivada'});audit(x,`Arquivou orientação ${r.title} v${r.version}: ${i.why}`,r.id);announce(x);
  }),
  getModerationQuality:read('mod',obj({days:int(7,90)}),(x,i)=>{
    team(x); const from=x.now-i.days*DAY, cases=x.db.reports.all(), closed=cases.filter(r=>r.state==='fechada' && (r.closed??0)>=from && !!r.mod), pending=cases.filter(r=>r.state==='aberta');
    const appeals=x.db.appeals.all().filter(a=>a.at>=from), resolved=appeals.filter(a=>a.state!=='aberto'), turned=resolved.filter(a=>a.state==='aceite');
    const byKind=new Map<string,{total:number;closed:number;open:number}>();
    for(const r of cases.filter(r=>r.at>=from)){const k=byKind.get(r.what)??{total:0,closed:0,open:0};k.total++;if(r.state==='fechada')k.closed++;else k.open++;byKind.set(r.what,k);}
    const times=closed.map(r=>Math.max(0,(r.closed??r.at)-r.at)).sort((a,b)=>a-b),mid=times.length>>1;
    return {days:i.days,measuredAt:x.now,closed:closed.length,open:pending.length,unassigned:pending.filter(r=>!r.on).length,olderThanDay:pending.filter(r=>r.at<x.now-DAY).length,reopened:cases.filter(r=>r.again && r.log?.some(l=>l.at>=from)).length,appeals:appeals.length,appealsResolved:resolved.length,overturned:turned.length,overturnRate:resolved.length>=10?Math.round(100*turned.length/resolved.length):null,median:times.length?times.length%2?times[mid]!:(times[mid-1]!+times[mid]!)/2:null,byKind:[...byKind].map(([kind,v])=>({kind,...v})).sort((a,b)=>b.total-a.total),sample:closed.slice().sort((a,b)=>(b.closed??0)-(a.closed??0)).slice(0,10).map(r=>({id:r.id,what:r.what,reason:r.reason,decision:r.decision,at:r.at,closed:r.closed,reviewed:!!r.again}))};
  }),
};
