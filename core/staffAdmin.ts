import { active, age, as, audit, ban, changed, need, notify, person, read, write, type Ctx } from './ctx';
import { CAPABILITIES, CAPABILITY_LABEL, allRoles, permissionsFor, roleById, requireStaffCapability, eligibleCaseAssignee } from './staffAccess';
import { id, list, none, obj, one, opt, text, int, Fault } from './schema';
import { second } from './duas';
import { DAY, fold, newId } from './text';
const boss=(x:Ctx)=>{if(x.db.users.get(x.me)?.role!=='admin') ban('Só a administração gere os cargos.');};
const invalidate=(x:Ctx,extra:string[]=[])=>
 changed(x,[...x.db.users.all().filter(u=>u.role!=='pessoa').map(u=>u.id),...extra],'mod','me','people');
const validInvite=(x:Ctx,i:import('./types').StaffInviteRow)=>i.state==='pending' && i.until>x.now && active(x,x.db.users.get(i.by)) && x.db.users.get(i.by)?.role==='admin' && i.roles.every(r=>roleById(x,r.id)?.version===r.version);
const release=(x:Ctx,who:string)=>{for(const r of x.db.reports.by('state','aberta')) if(r.on===who&&!eligibleCaseAssignee(x,r,who)) x.db.reports.patch(r.id,{on:undefined,log:[...r.log??[],{at:x.now,who:x.me,what:'Responsável deixou de ter autorização para o caso'}].slice(-50)});};
export const staffAdminOps={
 getStaffRoles:read('mod',none,x=>{
  requireStaffCapability(x,'staffRead');
  const users=x.db.users.all().filter(u=>u.role!=='pessoa');
  return {roles:allRoles(x).map(r=>({...r,builtIn:r.id.startsWith('preset-'),assigned:users.filter(u=>u.staffRoles?.includes(r.id)).length})),
   team:users.map(u=>({person:person(x,u),role:u.role,roles:u.staffRoles,permissions:permissionsFor(x,u),status:u.status,protected:x.env.access?.(u.id)?.two,me:u.id===x.me})),canManage:x.db.users.get(x.me)?.role==='admin',
   invites:x.db.users.get(x.me)?.role==='admin'?x.db.staffInvites.all().sort((a,b)=>b.at-a.at).slice(0,200).map(i=>({id:i.id,person:person(x,i.who),at:i.at,until:i.until,state:i.state,valid:validInvite(x,i),roles:i.roles.map(r=>roleById(x,r.id)?.name??'Cargo retirado')})):[]};
 }),
 saveStaffRole:write('mod',obj({id:opt(id),version:opt(int(1,1e9)),name:text(60,2),permissions:list(one(...CAPABILITIES),CAPABILITIES.length,1),reason:text(300,5)}),(x,i)=>{
  boss(x);const old=i.id?need(x.db.staffRoles.get(i.id),'Este cargo não é editável.'):undefined;
  if(old && i.version!==old.version) throw new Fault('O cargo foi alterado por outra pessoa. Atualiza antes de guardar.','conflito');
  if(allRoles(x).some(r=>r.id!==old?.id && fold(r.name)===fold(i.name))) throw new Fault('Já existe um cargo com esse nome.','conflito');
  const permissions=[...new Set(i.permissions)];
  // Juntar permissões a um cargo que já está entregue é dar poder a quem o tem.
  const more=old&&x.db.users.all().some(u=>u.staffRoles?.includes(old.id))?permissions.filter(p=>!old.permissions.includes(p)):[];
  const waiting=more.length?second(x,'saveStaffRole',i,`Juntar permissões ao cargo ${old!.name}: ${more.map(p=>CAPABILITY_LABEL[p]).join(', ')}`,old!.id):undefined;if(waiting)return waiting;
  const row=x.db.staffRoles.put({id:old?.id??newId('cargo'),name:i.name,permissions,at:x.now,by:x.me,version:(old?.version??0)+1});
  if(old) for(const u of x.db.users.all().filter(u=>u.staffRoles?.includes(row.id))) {release(x,u.id); x.env.signOut?.(u.id);}
  audit(x,old?`Cargo editado: ${old.name} → ${row.name}; ${old.permissions.join(',')} → ${permissions.join(',')}. ${i.reason}`:`Cargo criado: ${row.name}; ${permissions.join(',')}. ${i.reason}`,row.id);
  invalidate(x);return {id:row.id};
 }),
 deleteStaffRole:write('mod',obj({id,version:int(1,1e9),reason:text(300,5)}),(x,i)=>{
  boss(x);const r=need(x.db.staffRoles.get(i.id),'Este cargo não é eliminável.');
  if(r.version!==i.version) throw new Fault('O cargo foi alterado por outra pessoa.','conflito');
  if(x.db.users.all().some(u=>u.staffRoles?.includes(r.id))) ban('Retira este cargo às pessoas antes de o eliminar.');
  x.db.staffRoles.del(r.id);audit(x,`Cargo eliminado: ${r.name}. ${i.reason}`,r.id);invalidate(x);
 }),
 setStaffRoles:write('mod',obj({who:id,roles:list(id,12),reason:text(300,5)}),(x,i)=>{
  boss(x);const u=need(x.db.users.get(i.who));
  if(u.id===x.me || u.role==='admin') ban('Não podes alterar os próprios privilégios nem os de outro administrador por aqui.');
  const roles=[...new Set(i.roles)];
  if(roles.some(r=>!roleById(x,r))) throw new Fault('Há um cargo que já não existe.');
  if(roles.length && (!active(x,u)||u.memorial||!(age(u.birth,x.now)>=18))) ban('A equipa é só para contas ativas de maiores de 18 anos.');
  if(roles.length && x.staffVerified===true && !x.env.access?.(u.id)?.two) ban('A pessoa deve ativar autenticação em dois passos ou uma chave de acesso antes de entrar na equipa.');
  if(u.staffRoles!==undefined && [...u.staffRoles].sort().join()===[...roles].sort().join()) return;
  const waiting=roles.length?second(x,'setStaffRoles',i,`Dar a ${u.name} os cargos: ${roles.map(r=>roleById(x,r)!.name).join(', ')}`,u.id):undefined;if(waiting)return waiting;
  const before=u.staffRoles?.map(r=>roleById(x,r)?.name??r).join(', ')??u.role, after=roles.map(r=>roleById(x,r)!.name).join(', ');
  x.db.users.patch(u.id,{role:roles.length?'moderador':'pessoa',staffRoles:roles.length?roles:undefined});
  release(x,u.id);
  x.env.signOut?.(u.id);
  audit(x,`Cargos: ${before} → ${after||'sem cargo'}. ${i.reason}`,u.id);invalidate(x,[u.id]);
 }),
 inviteStaff:write('mod',obj({who:id,roles:list(id,12,1),reason:text(300,5)}),(x,i)=>{
  boss(x);const u=need(x.db.users.get(i.who));
  if(u.id===x.me||u.role!=='pessoa'||!active(x,u)||u.memorial||!(age(u.birth,x.now)>=18))ban('O convite destina-se a uma conta ativa de uma pessoa adulta fora da equipa.');
  const roles=[...new Set(i.roles)].map(id=>{const r=need(roleById(x,id),'Este cargo já não existe.');return {id:r.id,version:r.version};});
  const pending=x.db.staffInvites.by('who',u.id).find(r=>validInvite(x,r));
  if(pending)throw new Fault('Esta pessoa já tem um convite pendente. Cancela o anterior antes de substituir.','conflito');
  const waiting=second(x,'inviteStaff',i,`Convidar ${u.name} para a equipa: ${roles.map(o=>roleById(x,o.id)!.name).join(', ')}`,u.id);if(waiting)return waiting;
  const r=x.db.staffInvites.put({id:newId('si'),who:u.id,by:x.me,roles,at:x.now,until:x.now+14*DAY,state:'pending',reason:i.reason});
  notify(as(x,'sistema'),u.id,'moderacao',{href:'/definicoes/seguranca',key:r.id,text:'Tens um convite para fazer parte da equipa do Lusorae. Consulta os cargos e decide.'});
  audit(x,`Convite para a equipa: ${roles.map(o=>roleById(x,o.id)!.name).join(', ')}. ${i.reason}`,u.id);invalidate(x,[u.id]);return {id:r.id};
 }),
 cancelStaffInvite:write('mod',obj({id,reason:text(300,5)}),(x,i)=>{
  boss(x);const r=need(x.db.staffInvites.get(i.id));if(r.state!=='pending')ban('Este convite já teve uma resposta.');
  x.db.staffInvites.patch(r.id,{state:'cancelled',answered:x.now});audit(x,`Convite cancelado: ${i.reason}`,r.who);invalidate(x,[r.who]);
 }),
 getMyStaffInvites:read('mod',none,x=>x.db.staffInvites.by('who',x.me).filter(i=>i.state==='pending').map(i=>({id:i.id,at:i.at,until:i.until,valid:validInvite(x,i),roles:i.roles.map(r=>({name:roleById(x,r.id)?.name??'Cargo retirado',permissions:roleById(x,r.id)?.permissions??[]}))}))),
 answerStaffInvite:write('mod',obj({id,accept:one('sim','nao')}),(x,i)=>{
  const r=need(x.db.staffInvites.get(i.id));if(r.who!==x.me||r.state!=='pending')ban('Não tens este convite pendente.');
  if(i.accept==='nao'){x.db.staffInvites.patch(r.id,{state:'declined',answered:x.now});audit(x,'Recusou convite para a equipa',r.id);invalidate(x,[x.me]);return;}
  if(!validInvite(x,r))throw new Fault('O convite expirou ou os cargos mudaram. Pede outro à administração.','conflito');
  const u=need(x.db.users.get(x.me));if(u.role!=='pessoa'||!active(x,u)||u.memorial||!(age(u.birth,x.now)>=18))ban('A conta já não pode aceitar este convite.');
  if(x.staffVerified===false)ban('Antes de aceitar, entra com verificação em dois passos ou uma chave de acesso protegida.');
  x.db.users.patch(u.id,{role:'moderador',staffRoles:r.roles.map(k=>k.id)});
  x.db.staffInvites.patch(r.id,{state:'accepted',answered:x.now});
  audit(x,'Aceitou convite para a equipa',r.id);invalidate(x,[u.id]);
 }),

};
