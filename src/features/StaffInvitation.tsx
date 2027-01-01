import { useDo, useGet } from '../api/queries';
import { CAPABILITY_LABEL } from '../../core/staffAccess';
import { Button } from '../ui/controls';
import { Line, Stack, Text } from '../ui/kit';
import { Secao } from '../ui/Linhas';
export function StaffInvitationCard(){
 const {data}=useGet('getMyStaffInvites'),go=useDo('answerStaffInvite',{also:['me','people'],ok:'Resposta registada.'});
 if(!data?.length)return null;
 return <Secao title="Convites para a equipa do Lusorae">{data.map(i=><Stack key={i.id}>
  <Text kind="muted">{i.valid?'A administração convidou-te para estes cargos. Consulta as responsabilidades antes de aceitar.':'O convite expirou ou os cargos mudaram. Solicita um novo.'}</Text>
  {i.roles.map(r=><Stack key={r.name} gap={4}><Text kind="strong">{r.name}</Text><Text kind="small">{r.permissions.map(p=>CAPABILITY_LABEL[p]).join(', ')}</Text></Stack>)}
  <Text kind="small">Para aceitar fora da demonstração, entra com verificação em dois passos ou chave de acesso protegida.</Text>
  <Line wrap><Button small variant="yes" disabled={!i.valid||go.isPending} onClick={()=>go.mutate({id:i.id,accept:'sim'})}>Aceitar convite</Button><Button variant="secondary" small disabled={go.isPending} onClick={()=>go.mutate({id:i.id,accept:'nao'})}>Recusar</Button></Line>
 </Stack>)}</Secao>;
}
