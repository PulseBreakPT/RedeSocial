import {useQuery} from '@tanstack/react-query';
import {Download,Eye,Moon} from 'lucide-react';
import {Casos} from '../legal/Casos';
import {useRef,useState,type FormEvent} from 'react';
import {Link} from 'react-router';
import {auth,DEMO} from '../api/backend';
import {queryClient,useAuth} from '../api/queries';
import {Frame} from '../legal/Frame';
import {PRIVACY_CONTACT} from '../legal/dono';
import {Button,Field,Heading} from '../ui/controls';
import {Stack,Text,Wrong} from '../ui/kit';
import {t} from '../lib/i18n';
import {clearStoryDrafts} from '../lib/storyDrafts';

const PATH='/apagar-conta';
function DeleteForm({who,onDone}:{who:{id:string;handle:string};onDone:()=>void}){
 const proof=useQuery({queryKey:['apagar-prova',who.id],queryFn:async()=>({password:(await auth('security')).password})});
 const [handle,setHandle]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef(false);
 const matches=handle.trim().toLowerCase().replace(/^@/,'')===who.handle;
 const submit=async(e:FormEvent)=>{
  e.preventDefault();if(!matches||pending.current||!proof.data||proof.data.password&&!password)return;
  pending.current=true;setBusy(true);setError('');
  try{
   const r=await auth('deleteAccount',{handle:handle.trim(),...(proof.data.password&&{proof:password})});
   if(!r.ok)throw new Error('Não foi possível confirmar o apagamento.');
   clearStoryDrafts(who.id);
   setHandle('');setPassword('');onDone();
  }catch(e){setError(t((e as Error).message));setPassword('');}
  finally{pending.current=false;setBusy(false);}
 };
 return <Stack gap={16}>
  <Heading>Confirmar apagamento</Heading>
  <Text>Conta ativa: @{who.handle}. Confirma que é a conta que queres apagar.</Text>
  <Text kind="muted">Por segurança, se a sessão já não for recente, será necessário entrar de novo com as tuas credenciais. A autenticação em dois passos mantém-se quando estiver ativa.</Text>
  <Link to="/entrar?apagar=1">Entrar novamente com as credenciais</Link>
  {proof.isError?<><Wrong>Não conseguimos verificar a sessão. Volta a entrar ou tenta novamente.</Wrong><Button type="button" onClick={()=>void proof.refetch()}>Tentar novamente</Button></>:!proof.data?<Text kind="muted">A confirmar a sessão…</Text>:<form onSubmit={e=>void submit(e)}>
   <Stack gap={16}>
    <Field label="Nome de utilizador a apagar" autoComplete="off" autoCapitalize="none" maxLength={21} required value={handle} onChange={e=>setHandle(e.target.value)}/>
    {proof.data.password&&<Field label="Palavra-passe atual" type="password" autoComplete="current-password" maxLength={200} required value={password} onChange={e=>setPassword(e.target.value)}/>}
    <Text>Apagar é definitivo e não equivale a desativar a conta.</Text>
    <Wrong>{error}</Wrong>
    <Button type="submit" variant="danger" disabled={busy||!matches||proof.data.password&&!password}>{busy?'A apagar…':DEMO?'Apagar conta de demonstração':'Apagar a minha conta definitivamente'}</Button>
   </Stack>
  </form>}
 </Stack>;
}
export default function DeleteAccount(){
 const {data:state,error,refetch,isFetching}=useAuth(),[done,setDone]=useState(false);
 const who=state?.accounts.find(a=>a.id===state.me);
 const complete=()=>{setDone(true);queryClient.removeQueries({predicate:q=>q.queryKey[0]!=='auth'});void queryClient.invalidateQueries({queryKey:['auth']});};
 return <Frame path={PATH} title="Apagar conta e dados — Lusorae" lead="Podes apagar a tua conta e pedir a eliminação dos dados associados diretamente neste navegador, sem reinstalar a aplicação.">
  <Stack gap={24}>
   {!done&&<Casos title="Antes de apagares" list={[[Download,'Leva o que é teu','Fotografias, publicações e mensagens','/definicoes/dados'],[Moon,'Só queres descansar?','Faz uma pausa, sem perderes nada','/ajuda#pausa'],[Eye,'É por causa de quem vê?','Muda a privacidade da conta','/definicoes/privacidade']]}/>}
   {DEMO&&<Text kind="muted">Estás na demonstração: aqui só podes apagar dados locais de demonstração. Para a tua conta no serviço real, usa <a href="https://lusorae.pt/apagar-conta">lusorae.pt/apagar-conta</a>.</Text>}
   {done?<div role="status"><Heading>Apagamento confirmado</Heading><Text>O pedido de apagamento da conta foi executado. Consulta abaixo os limites e a conservação necessária.</Text></div>:error?<Stack gap={12}><Wrong>Não conseguimos confirmar a sessão. Tenta novamente.</Wrong><Button type="button" disabled={isFetching} onClick={()=>void refetch()}>Tentar novamente</Button></Stack>:!state||isFetching&&!who?<Text kind="muted"><span role="status">A confirmar a sessão…</span></Text>:who?<DeleteForm key={who.id} who={who} onDone={complete}/>:<Stack gap={12}><Heading>Pedir apagamento da conta</Heading><Text>A autenticação é necessária para te proteger de pedidos feitos por outra pessoa. Podes entrar com o método que já utilizas e voltar a esta página. Não precisas de criar uma nova conta nem de justificar a decisão.</Text><Link to="/entrar?apagar=1">Entrar para apagar a conta</Link></Stack>}
   <Stack gap={8}><Heading>O que acontece aos dados</Heading><Text>O perfil, as publicações, credenciais, sessões e dados próprios associados são retirados pelo processo de apagamento. As mensagens que enviaste podem ficar com quem as recebeu sem o teu nome. Cópias que outras pessoas já guardaram fora da rede não são recuperáveis por este pedido.</Text><Text>Podem ser conservados apenas os dados necessários a finalidades legítimas, como segurança, prova de decisões de moderação ou obrigações legais, durante os prazos aplicáveis. Consulta a <Link to="/privacidade">Política de privacidade</Link>, incluindo os prazos e direitos.</Text><Text>Se quiseres conservar uma cópia antes de apagar, podes <Link to="/definicoes/dados">exportar os teus dados</Link>.</Text></Stack>
   <Stack gap={8}><Heading>Se já não conseguires entrar</Heading><Text>Tenta primeiro recuperar o acesso em <Link to="/entrar?apagar=1">Entrar</Link>. O envio de códigos depende dos serviços de comunicação realmente disponíveis.</Text>{PRIVACY_CONTACT?<Text>Se continuar impossível, contacta <a href={'mailto:'+PRIVACY_CONTACT}>{PRIVACY_CONTACT}</a> para pedir apagamento e receber orientação de verificação da identidade. Não envies palavras-passe nem códigos.</Text>:<Text kind="muted">O contacto oficial de proteção de dados ainda não foi validado. Na beta privada, essa via para quem perdeu acesso ainda não está disponível. Consulta <Link to="/contactos">Contactos</Link> para conhecer o estado atual.</Text>}</Stack>
  </Stack>
 </Frame>;
}
