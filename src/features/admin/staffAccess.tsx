import { Copy, Pencil, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { CAPABILITIES, CAPABILITY_LABEL, type Capability, hasStaffPermission } from '../../../core/staffAccess';
import type { StaffRoleRow } from '../../../core/types';
import { useDo, useGetIf, useMe } from '../../api/queries';
import { Avatar, Button, Field } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { CheckRow, Line, Row, SearchField, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { Panel } from './kit';
export { hasStaffPermission };
const whyHint='Motivo obrigatório para o registo de auditoria.';
function RoleForm({old,copy,onClose}:{old?:StaffRoleRow;copy?:boolean;onClose:()=>void}) {
 const [name,setName]=useState(copy?`${old?.name??''} (cópia)`:old?.name??''),[permissions,setPermissions]=useState<Capability[]>(old?.permissions??['overview']),[reason,setReason]=useState('');
 const save=useDo('saveStaffRole',{ok:'Cargo guardado.',done:onClose,also:['me']});
 return <Dialog title={old&&!copy?'Editar cargo':copy?'Duplicar cargo':'Criar cargo'} onClose={onClose}><Stack>
   <Field label="Nome" value={name} onChange={e=>setName(e.target.value)} maxLength={60}/>
   <Text kind="muted">As permissões aplicam-se imediatamente. Liga apenas as necessárias para o cargo.</Text>
   {CAPABILITIES.map(p=><CheckRow key={p} label={CAPABILITY_LABEL[p]} checked={permissions.includes(p)} onChange={on=>setPermissions(on?[...permissions,p]:permissions.filter(k=>k!==p))}/>)}
   <Field label="Motivo" value={reason} onChange={e=>setReason(e.target.value)} maxLength={300} hint={whyHint}/>
   <Line wrap end><Button onClick={onClose}>Cancelar</Button><Button variant="primary" disabled={save.isPending||name.trim().length<2||reason.trim().length<5||!permissions.length} onClick={()=>save.mutate({...(old&&!copy?{id:old.id,version:old.version}:{}),name,permissions,reason})}>Guardar cargo</Button></Line>
 </Stack></Dialog>;
}
function Remove({role,onClose}:{role:StaffRoleRow;onClose:()=>void}) {
 const [reason,setReason]=useState(''),go=useDo('deleteStaffRole',{ok:'Cargo eliminado.',done:onClose});
 return <Dialog title="Eliminar cargo" onClose={onClose}><Stack><Text>Eliminar {role.name}? Apenas cargos sem pessoas atribuídas podem ser eliminados.</Text><Field label="Motivo" value={reason} onChange={e=>setReason(e.target.value)} maxLength={300}/><Line end wrap><Button onClick={onClose}>Cancelar</Button><Button variant="no" disabled={reason.trim().length<5||go.isPending} onClick={()=>go.mutate({id:role.id,version:role.version,reason})}>Eliminar</Button></Line></Stack></Dialog>;
}
function Assign({roles,who,initial,onClose}:{roles:StaffRoleRow[];who?:string;initial?:string[];onClose:()=>void}) {
 const [q,setQ]=useState(''),[selected,setSelected]=useState(who??''),[picked,setPicked]=useState(initial??[]),[reason,setReason]=useState('');
 const people=useGetIf(!who&&q.trim().length>1,'getAccounts',{q:q.trim(),show:'todas',sort:'novas',take:12}),go=useDo('setStaffRoles',{ok:'Cargos atualizados.',also:['me','people'],done:onClose}),invite=useDo('inviteStaff',{ok:'Convite enviado.',done:onClose});
 return <Dialog title={who?'Atribuir cargos':'Convidar para a equipa'} onClose={onClose}><Stack>
  {!who&&<><SearchField label="Pesquisar nome ou @" value={q} onChange={v=>{setQ(v);setSelected('');}} maxLength={60}/><ul>{people.data?.items.filter(u=>u.status==='ativa'&&!u.minor&&u.role==='pessoa').map(u=><Row key={u.person.id} title={u.person.name} sub={`@${u.person.handle}`} lead={<Avatar who={u.person} size={40}/>}><Button small variant={selected===u.person.id?'primary':undefined} onClick={()=>setSelected(u.person.id)}>{selected===u.person.id?'Selecionada':'Selecionar'}</Button></Row>)}</ul></>}
  <Text kind="muted">A pessoa deve ser maior de idade e proteger a sua conta. Sem cargos, deixa de pertencer à equipa.</Text>
  {roles.map(r=><CheckRow key={r.id} label={r.name} checked={picked.includes(r.id)} onChange={on=>setPicked(on?[...picked,r.id]:picked.filter(k=>k!==r.id))}/>)}
  <Field label="Motivo" value={reason} onChange={e=>setReason(e.target.value)} maxLength={300} hint={whyHint}/>
  <Line end wrap><Button onClick={onClose}>Cancelar</Button><Button variant={who&&!picked.length?'no':'yes'} disabled={!selected||reason.trim().length<5||go.isPending||invite.isPending||!who&&!picked.length} onClick={()=>who?go.mutate({who:selected,roles:picked,reason}):invite.mutate({who:selected,roles:picked,reason})}>{who?(picked.length?'Guardar cargos':'Retirar da equipa'):'Enviar convite'}</Button></Line>
 </Stack></Dialog>;
}
function CancelInvite({id,onClose}:{id:string;onClose:()=>void}) {
 const [reason,setReason]=useState(''),go=useDo('cancelStaffInvite',{ok:'Convite cancelado.',done:onClose});
 return <Dialog title="Cancelar convite" onClose={onClose}><Stack><Field label="Motivo" value={reason} onChange={e=>setReason(e.target.value)} maxLength={300}/><Line end wrap><Button onClick={onClose}>Voltar</Button><Button variant="no" disabled={reason.trim().length<5||go.isPending} onClick={()=>go.mutate({id,reason})}>Cancelar convite</Button></Line></Stack></Dialog>;
}
export function StaffAccess() {
 const me=useMe(),allowed=hasStaffPermission(me,'staffRead'),{data,error}=useGetIf(allowed,'getStaffRoles'),[filter,setFilter]=useState('');
 if(!allowed)return <Panel title="Acesso restrito"><Text kind="muted">Não tens autorização para consultar a equipa.</Text></Panel>;
 if(error)return <Failed error={error}/>;if(!data)return <RowsSkeleton/>;
 const roles=data.roles.filter(r=>r.name.toLowerCase().includes(filter.toLowerCase()));
 return <Stack gap={16}><Panel title="Cargos e permissões" sub="Privilégios independentes por cargo, com registo de auditoria." action={data.canManage&&<Button small variant="primary" onClick={()=>show(close=><RoleForm onClose={close}/>)}>Criar cargo</Button>}>
  <Stack><SearchField label="Pesquisar cargos" value={filter} onChange={setFilter}/><ul>{roles.map(r=><Row key={r.id} lead={<ShieldCheck size={24}/>} title={r.name} sub={`${r.permissions.length} permissões, ${r.assigned} pessoas`}>
  <Button small onClick={()=>show(close=><Dialog title={r.name} onClose={close}><Stack>{r.permissions.map(p=><Text key={p}>{CAPABILITY_LABEL[p]}</Text>)}<Button onClick={close}>Fechar</Button></Stack></Dialog>)}>Pré-visualizar</Button>
  {data.canManage&&<><Button small icon={Copy} onClick={()=>show(close=><RoleForm old={r} copy onClose={close}/>)}>Duplicar</Button>{!r.builtIn&&<><Button small icon={Pencil} onClick={()=>show(close=><RoleForm old={r} onClose={close}/>)}>Editar</Button><Button variant="danger" small icon={Trash2} disabled={r.assigned>0} onClick={()=>show(close=><Remove role={r} onClose={close}/>)}>Eliminar</Button></>}</>}
  </Row>)}</ul></Stack>
 </Panel><Panel title="Atribuição de cargos" sub="Os superadministradores existentes são protegidos. Os restantes acessos são revogáveis." action={data.canManage&&<Button small icon={UserPlus} onClick={()=>show(close=><Assign roles={data.roles} onClose={close}/>)}>Convidar pessoa</Button>}>
  <ul>{data.team.map(u=><Row key={u.person.id} lead={<Avatar who={u.person} size={40}/>} title={u.person.name} sub={u.roles?.map(r=>data.roles.find(k=>k.id===r)?.name??r).join(', ')??(u.role==='admin'?'Superadministração':'Moderação clássica')}>
   <Tag>{u.permissions.length} permissões</Tag>{u.protected!==undefined&&<Tag blue={u.protected}>{u.protected?'Conta protegida':'Falta 2FA'}</Tag>}
   {data.canManage&&u.role!=='admin'&&!u.me&&<Button small onClick={()=>show(close=><Assign roles={data.roles} who={u.person.id} initial={u.roles??[]} onClose={close}/>)}>Atribuir / retirar cargos</Button>}
  </Row>)}</ul>
 </Panel>{data.canManage&&<Panel title="Convites para a equipa" sub="A atribuição de um convite só dá acesso depois de ser aceite."><ul>{data.invites.map(i=><Row key={i.id} title={i.person.name} sub={i.roles.join(', ')} lead={<Avatar who={i.person} size={40}/>}><Tag>{i.state==='pending'?(i.valid?'Pendente':'Expirado ou alterado'):i.state==='accepted'?'Aceite':i.state==='declined'?'Recusado':'Cancelado'}</Tag>{i.state==='pending'&&<Button variant="danger" small onClick={()=>show(close=><CancelInvite id={i.id} onClose={close}/>)}>Cancelar convite</Button>}</Row>)}</ul>{!data.invites.length&&<Text kind="muted">Ainda não há convites.</Text>}</Panel>}</Stack>;
}
