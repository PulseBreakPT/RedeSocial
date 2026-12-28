// Server-only delivery queue; no public route, case content or automatic authority reports.
import { createHash } from 'node:crypto';
import type { AuthEnv, Vault } from '../core/auth';
import { active, as, notify, type Ctx } from '../core/ctx';
import { eligibleCaseAssignee, permissionsFor } from '../core/staffAccess';
import { isChildSafetyIntake } from '../core/legalDeadlines';
import type { Config } from './config';

export const SAFETY_MAILBOX='seguranca-infantil@lusorae.pt', SAFETY_SMTP_ACCOUNT='geral@lusorae.pt';
const MIN=60_000, ORIGIN='https://lusorae.pt';
const KEY='childSafetyAlertV1', BATCH=2*MIN, ACK_TARGET=15*MIN, REPEAT=60*MIN;
const SUBJECT='Lusorae — ação reservada urgente';
const BODY='Há trabalho prioritário a verificar no painel restrito do Lusorae. Inicia sessão pela ligação habitual, consulta a moderação e a área de segurança, assume a tarefa e faz a avaliação humana sem demora. Se não estiveres disponível, assegura a passagem a outra pessoa autorizada. Este aviso não confirma qualquer infração nem substitui a ação legalmente exigida.\n\n'+ORIGIN+'/moderacao\n'+ORIGIN+'/administracao?ver=seguranca\n\nNão respondas com dados pessoais ou conteúdos sensíveis.';
export interface ChildSafetyAlertStatus { enabled:boolean; mailConfigured:boolean; open:number; unacknowledged:number; overdue:number; deliveryFailure:boolean; noEligibleStaff:boolean; backupDesignated:false }
interface Item { key:string; at:number; ack:boolean; readers:string[]; area:'mod'|'security' }
interface Entry { key:string; first:number; ack:boolean; noticed:number; noticeAt:number; mailed:number; mailAt:number }
interface State { version:1; nextMail:number; nextNotice:number; failures:number; entries:Entry[] }
const empty=():State=>({version:1,nextMail:0,nextNotice:0,failures:0,entries:[]});
const natural=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
function readState(vault:Vault):State|undefined {
  const raw=vault.kv.get(KEY)?.value;if(raw===undefined)return empty();
  try {const s=JSON.parse(raw) as State;
    if(s.version!==1||!natural(s.nextMail)||!natural(s.nextNotice)||!natural(s.failures)||!Array.isArray(s.entries)||s.entries.some(e=>!e||!/^[a-f0-9]{64}$/.test(e.key)||typeof e.ack!=='boolean'||![e.first,e.noticed,e.noticeAt,e.mailed,e.mailAt].every(natural))||new Set(s.entries.map(e=>e.key)).size!==s.entries.length)return undefined;
    return s;
  }catch{return undefined;}
}
const digest=(kind:string,id:string)=>createHash('sha256').update(kind+'\0'+id).digest('hex');
/** Restrição em profundidade: serviço real canónico, opção explícita e SMTP Hostinger com TLS implícito. Nunca usa um destino fornecido pelo utilizador, SMS ou serviços de teste. */
export function childSafetyConfig(cfg:Pick<Config,'production'|'url'|'smtp'|'childSafetyAlerts'>){
  const enabled=cfg.production&&cfg.url===ORIGIN&&cfg.childSafetyAlerts===true;
  let mailConfigured=false;
  if(enabled&&cfg.smtp)try{const u=new URL(cfg.smtp);mailConfigured=u.protocol==='smtps:'&&u.hostname==='smtp.hostinger.com'&&(!u.port||u.port==='465')&&decodeURIComponent(u.username).toLowerCase()===SAFETY_SMTP_ACCOUNT&&!!u.password&&!u.hash&&['','/'].includes(u.pathname);}catch{/* falha fechada */}
  return {enabled,mailConfigured};
}
function candidates(x:Ctx):Item[]{
  const reports=x.db.reports.by('state','aberta').filter(r=>r.reason==='menores'), legal=x.db.opsRecords.by('kind','seguranca').filter(r=>isChildSafetyIntake(r.category)&&!['resolvido','arquivado'].includes(r.state));
  if(!reports.length&&!legal.length)return [];
  const c={...x,staffVerified:true}, staff=x.db.users.all().filter(u=>active(x,u)&&!!x.env.access?.(u.id)?.two);
  return [
    ...reports.map(r=>{
      const readers=staff.filter(u=>eligibleCaseAssignee(c,r,u.id)).map(u=>u.id);
      // Atribuição por outra pessoa não prova receção. Só a tomada do caso, pela própria pessoa ainda elegível, confirma a triagem.
      const claim=r.log?.findLast(l=>l.what==='Ficou com o caso'||l.what==='Largou o caso'||l.what.startsWith('Atribuiu a ')||l.what.startsWith('Responsável deixou de ser elegível')||l.what.startsWith('Pediu revisão:')||l.what.startsWith('Pediu segunda revisão:'));
      return {key:digest('report',r.id),at:r.at,ack:!!r.on&&readers.includes(r.on)&&claim?.who===r.on&&claim.what==='Ficou com o caso',readers,area:'mod' as const};
    }),
    ...legal.map(r=>{
      const readers=staff.filter(u=>u.id!==r.owner&&permissionsFor(c,u).includes('security')&&permissionsFor(c,u).includes('minors')).map(u=>u.id), claim=r.history.findLast(h=>h.action==='Responsabilidade alterada');
      return {key:digest('legal',r.id),at:r.at,ack:!!r.assigned&&readers.includes(r.assigned)&&claim?.by===r.assigned,readers,area:'security' as const};
    }),
  ];
}
const ready=(now:number,e:Entry,n:number,last:number)=>n===0||!e.ack&&now>=Math.max(e.first+ACK_TARGET,last+(n===1?ACK_TARGET:REPEAT));
/** One owner process, durable batch state in vault.kv, persisted before I/O. SMTP is at-least-once: a crash after provider acceptance may repeat a generic reminder, never evidence. */
export function childSafetyAlerts(vault:Vault,cfg:ReturnType<typeof childSafetyConfig>,deliver:AuthEnv['deliver'],settle:()=>Promise<void>){
  let busy:Promise<void>|undefined, corrupt=false;
  let last:ChildSafetyAlertStatus={...cfg,open:0,unacknowledged:0,overdue:0,deliveryFailure:false,noEligibleStaff:false,backupDesignated:false};
  const syncStatus=(items:Item[],entries:Entry[],now:number,failures:number)=>{last={...cfg,open:items.length,unacknowledged:items.filter(i=>!i.ack).length,overdue:entries.filter(e=>!e.ack&&now>=e.first+ACK_TARGET).length,deliveryFailure:corrupt||!!failures||cfg.enabled&&!cfg.mailConfigured,noEligibleStaff:items.some(i=>i.readers.length===0),backupDesignated:false};};
  const save=(s:State)=>{const value=JSON.stringify(s);if(vault.kv.get(KEY)?.value!==value)vault.kv.put({id:KEY,value});};
  const run=async(x:Ctx)=>{
    const now=x.now,items=candidates(x),s=readState(vault);if(!s){if(!corrupt)console.error('Fila reservada de alertas inválida; revisão do operador necessária.');corrupt=true;syncStatus(items,[],now,1);return;}
    corrupt=false;const old=new Map(s.entries.map(e=>[e.key,e]));s.entries=items.map(i=>{const e=old.get(i.key);return !e||e.ack&&!i.ack?{key:i.key,first:e?now:Math.min(now,i.at),ack:i.ack,noticed:0,noticeAt:0,mailed:0,mailAt:0}:{...e,ack:i.ack};});
    if(!items.length){s.failures=0;s.nextMail=Math.min(s.nextMail,now+BATCH);}
    syncStatus(items,s.entries,now,s.failures);if(!cfg.enabled)return;
    const byKey=new Map(items.map(i=>[i.key,i]));
    if(now>=s.nextNotice){
      const eligible=s.entries.filter(e=>ready(now,e,e.noticed,e.noticeAt)&&byKey.get(e.key)!.readers.length), sent=new Map<string,'mod'|'security'>();
      for(const e of eligible){const i=byKey.get(e.key)!;for(const user of i.readers)if(i.area==='mod'||!sent.has(user))sent.set(user,i.area);e.noticed++;e.noticeAt=now;}
      if(eligible.length){for(const [user,area] of sent)notify(as(x,'sistema'),user,'moderacao',{href:area==='mod'?'/moderacao':'/administracao?ver=seguranca',key:'alerta-operacional-reservado',text:'Tens trabalho prioritário no painel restrito. Confirma a receção ao assumir a tarefa.'});s.nextNotice=now+BATCH;}
    }
    let pending=s.entries.filter(e=>ready(now,e,e.mailed,e.mailAt));
    if(!pending.length)s.failures=0;
    save(s);if(!cfg.mailConfigured||!pending.length||now<s.nextMail){syncStatus(items,s.entries,now,s.failures);return;}
    // Reserve the attempt durably, and account for a process crash during SMTP. Re-evaluate the open queue after the persistence boundary.
    s.failures=Math.min(s.failures+1,8);s.nextMail=now+Math.max(BATCH,Math.min(30*MIN,MIN*2**(s.failures-1)));save(s);await settle();
    const stillOpen=new Map(candidates(x).map(i=>[i.key,i]));pending=pending.filter(e=>{const i=stillOpen.get(e.key);return !!i&&ready(now,{...e,ack:i.ack},e.mailed,e.mailAt);});
    if(!pending.length){s.failures=0;save(s);await settle();syncStatus(items,s.entries,now,0);return;}
    try{await deliver(SAFETY_MAILBOX,SUBJECT,BODY,{internalChildAlert:true});for(const e of pending){e.mailed++;e.mailAt=now;}s.nextMail=now+BATCH;s.failures=0;}
    catch{console.error('Falha no transporte de alerta reservado; repetição controlada.');}
    save(s);await settle();syncStatus(items,s.entries,now,s.failures);
  };
  return {tick(x:Ctx){if(busy)return busy;busy=run(x).finally(()=>{busy=undefined;});return busy;},status:()=>({...last}),async stop(){await busy;}};
}
