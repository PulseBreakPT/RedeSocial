// Administrative permissions. No role grants access to private conversations.
import { age, type Ctx } from './ctx';
import { Fault } from './schema';
import type { ReportRow, StaffRoleRow, UserRow } from './types';
export const CAPABILITIES = ['overview','accountsRead','accountsWrite','casesRead','casesWrite','appealsRead','appealsWrite','communityRead','communityWrite','staffRead','auditRead','systemRead','siteRead','privacy','support','security','operations','insights','training','minors'] as const;
export type Capability = typeof CAPABILITIES[number];
export const CAPABILITY_LABEL: Record<Capability,string> = {
 overview:'Visão geral', accountsRead:'Consultar contas',accountsWrite:'Gerir contas',casesRead:'Consultar denúncias',casesWrite:'Tratar denúncias',appealsRead:'Consultar recursos',appealsWrite:'Rever recursos',communityRead:'Consultar comunidades',communityWrite:'Gerir comunidades',staffRead:'Consultar equipa',auditRead:'Consultar auditoria',systemRead:'Saúde dos serviços',siteRead:'Consultar avisos e pausas',privacy:'Privacidade e direitos',support:'Suporte',security:'Segurança',operations:'Operações e tarefas',insights:'Estatísticas agregadas',training:'Formação',minors:'Proteção de menores'
};
const BASIC: Capability[] = ['overview','accountsRead','accountsWrite','casesRead','casesWrite','appealsRead','appealsWrite','communityRead','communityWrite','staffRead','auditRead','siteRead','insights','training','operations'];
const preset = (id: string, name: string, permissions: Capability[]): StaffRoleRow => ({id:'preset-'+id,name,permissions,at:0,by:'sistema',version:1});
export const PRESETS = [
 preset('admin','Administrador', [...BASIC,'systemRead','support','security']),
 preset('gestor','Gestor de moderação',['overview','casesRead','casesWrite','appealsRead','appealsWrite','staffRead','insights','operations','communityRead','communityWrite']),
 preset('senior','Moderador sénior',['overview','accountsRead','accountsWrite','casesRead','casesWrite','appealsRead','appealsWrite','communityRead','communityWrite']),
 preset('mod','Moderador',['overview','accountsRead','casesRead','casesWrite','communityRead','communityWrite']),
 preset('seg','Especialista em segurança',['overview','accountsRead','accountsWrite','security','auditRead']),
 preset('menores','Especialista em proteção de menores',['overview','accountsRead','accountsWrite','casesRead','casesWrite','minors']),
 preset('rec','Revisor de recursos',['overview','appealsRead','appealsWrite']),
 preset('priv','Responsável de privacidade',['overview','privacy']),
 preset('sup','Agente de suporte',['overview','support']),
 preset('ana','Analista',['overview','insights']),
 preset('audit','Auditor',['overview','auditRead']),
 preset('junior','Staff em formação',['overview','training']),
];
export const allRoles = (x:Ctx) => [...PRESETS,...x.db.staffRoles.all()];
export const roleById = (x:Ctx,id:string) => PRESETS.find(r=>r.id===id) ?? x.db.staffRoles.get(id);
export function permissionsFor(x:Ctx,u:UserRow|undefined): Capability[] {
 if (!u || !(age(u.birth,x.now)>=18) || u.role==='pessoa' || u.memorial || u.status==='desativada' || (u.status==='suspensa' && (u.until??Infinity)>x.now)) return [];
 if(u.role==='admin') return [...CAPABILITIES];
 if(u.staffRoles===undefined) return [...BASIC];
 const out = new Set(u.staffRoles.flatMap(id=>roleById(x,id)?.permissions??[]));
 // Write and review capabilities also grant the corresponding listing.
 for(const [w,r] of [['accountsWrite','accountsRead'],['casesWrite','casesRead'],['appealsWrite','appealsRead'],['communityWrite','communityRead']] as const) if(out.has(w)) out.add(r);
 return [...out];
}
/** Equivalent complaints can share one decision. A staff member who submitted any of them
 * must remain in the reporter role, even when another reporter's case ID is selected. */
export function caseParty(x:Ctx,r:ReportRow,who:string){
 return who===r.owner||who===r.by||x.db.reports.by('target',r.target).some(k=>k.what===r.what&&k.reason===r.reason&&k.by===who);
}
/** Eligibility depends on the case, not only on a generic staff role. */
export function eligibleCaseAssignee(x:Ctx,r:ReportRow,who:string|undefined,up=r.up){
 if(!who||caseParty(x,r,who)||who===r.again)return false;
 const u=x.db.users.get(who),caps=permissionsFor(x,u),owner=x.db.users.get(r.owner);
 if(!u||!caps.includes('casesWrite')||r.reason==='menores'&&!caps.includes('minors'))return false;
 if((up||owner&&owner.role!=='pessoa')&&u.role!=='admin')return false;
 // In real authenticated staff contexts the account must retain strong auth.
 return x.staffVerified!==true||!!x.env.access?.(who)?.two;
}
export const currentCaseAssignee=(x:Ctx,r:ReportRow)=>eligibleCaseAssignee(x,r,r.on)?r.on:undefined;
export const staffAllowed = (x:Ctx,cap:Capability) => x.staffVerified!==false && permissionsFor(x,x.db.users.get(x.me)).includes(cap);
export const requireStaffCapability = (x:Ctx,cap:Capability) => {if(!staffAllowed(x,cap)) throw new Fault('Não tens a permissão necessária para esta operação administrativa.','proibido');};
/** For UI. An omitted staffPermissions is the legacy response. */
export function hasStaffPermission(me:{role:UserRow['role'];staffPermissions?:Capability[]},cap:Capability) {
 return me.staffPermissions ? me.staffPermissions.includes(cap) : me.role==='admin' || (me.role==='moderador' && BASIC.includes(cap));
}
const PUBLIC_MOD = new Set(['report','getMyCases','addToReport','appeal','getMyStaffInvites','answerStaffInvite','getMyAccountReviews','requestAccountReview','replyAccountReview','openHelpRequest','getMyHelpRequests','replyHelpRequest','setOpsPilot','getOpsPilot']);
const DYNAMIC = new Set(['getOpsRecords','createLegalIntake','createOpsRecord','updateOpsRecord','exportOpsRecords','getOpsSignals','getOpsBackups','runOpsBackup']);
const ADMIN_ONLY = new Set(['saveAdminConfig','restoreAdminConfig','exportAccountSummary','setRole','verify','setNotice','setBrake','endSessions','purgePost','saveStaffRole','deleteStaffRole','setStaffRoles','inviteStaff','cancelStaffInvite','proposeAdminRule','decideAdminRule','archiveAdminRule','setAdminTrend','restoreAdminTrend']);
const MAP: Record<string,Capability> = {
 getAdminConfig:'siteRead',
 getAdminTrends:'casesRead',getPanel:'overview',getAccounts:'accountsRead',getAccount:'accountsRead',getSuspects:'accountsRead',
 suspendAccount:'accountsWrite',staffNote:'accountsWrite',dropStaffNote:'accountsWrite',liftSuspension:'accountsWrite',
 getReports:'casesRead',decide:'casesWrite',setCase:'casesWrite',askReporter:'casesWrite',reviewCase:'casesWrite',restoreCase:'casesWrite',
 getAppeals:'appealsRead',answerAppeal:'appealsWrite',getMemorials:'casesRead',decideMemorial:'casesWrite',
 getClubs:'communityRead',freezeGroup:'communityWrite',getTeam:'staffRead',getStaffRoles:'staffRead',getLog:'auditRead',
 getAskIdeas:'communityRead',pickAskIdea:'communityWrite',getSite:'siteRead',getSystem:'systemRead',getFeedHealth:'insights',getRetention:'insights',
 requestCaseReview:'casesWrite',getCaseMetrics:'casesRead',getAdminRules:'casesRead',getModerationQuality:'overview',getAccountReviews:'accountsRead',getAccountSignals:'accountsRead',openAccountReview:'accountsWrite',editAccountReview:'accountsWrite',createAccountCase:'accountsWrite',warnAccount:'accountsWrite'
};
// Every privileged RPC passes here before the operation runs. Custom roles fail closed on unmapped administration operations.
export function staffScope(x:Ctx,name:string,topic:string):Ctx {
 const u=x.db.users.get(x.me);
 if(PUBLIC_MOD.has(name)) return x;
 const cap=MAP[name], administrative=!!cap || ADMIN_ONLY.has(name) || DYNAMIC.has(name) || topic==='mod';
 if(!administrative) return x;
 if(!u||!(age(u.birth,x.now)>=18))throw new Fault('A administração exige uma conta adulta com idade válida.','proibido');
 if(x.staffVerified===false && u?.role!=='pessoa') throw new Fault('A administração exige uma sessão autenticada em dois passos.','proibido');
 if(ADMIN_ONLY.has(name)) {if(u?.role!=='admin') throw new Fault('Só a administração pode fazer isto.','proibido');}
 else if(cap) requireStaffCapability(x,cap);
 else if(DYNAMIC.has(name)) { if(!permissionsFor(x,u).length) throw new Fault('Só a equipa pode fazer isto.','proibido'); }
 else if(u?.staffRoles!==undefined || u?.role==='pessoa') throw new Fault('Operação administrativa sem permissão atribuída.','proibido');
 return {...x, staffScope:x.me};
}
