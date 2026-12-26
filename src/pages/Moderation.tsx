import { useView } from '../lib/view';
import { ShieldCheck, LayoutDashboard } from 'lucide-react';
import { useDeferredValue, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { In } from '../api/backend';
import { useDo, useGet, useGetIf, useMe } from '../api/queries';
import { PersonRow } from '../features/people';
import { Failed } from '../features/PostList';
import { REASON } from '../features/Report';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { ago } from '../lib/util';
import { ask } from '../ui/ask';
import { Area, Button, Card, Empty, Go, GoButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Filters } from '../ui/Filters';
import { Line, Menu, Pad, Row, SearchField, Select, Stack, Tag, Text } from '../ui/kit';
import { show } from '../ui/modal';

type Do = In<'decide'>['do']; type Tab = 'fila' | 'recursos' | 'memoria' | 'contas' | 'fechadas';
const None = ({ text }: { text: string }) => <Card><Empty icon={ShieldCheck} title={text}>{t('A casa está em paz. Quando alguém pedir ajuda, aparece aqui.')}</Empty></Card>, reason = (r: string) => t(REASON[r as keyof typeof REASON] ?? r);
function Decide({ id, what, onClose }: { id: string; what: string; onClose: () => void }) { const me = useMe(), [v, setV] = useState<Do>('nada'), [why, setWhy] = useState(''), go = useDo('decide', { ok: t('Decisão registada.'), also: ['posts'], done: onClose }), options: [Do, string][] = [['nada', t('Sem problema')], ['avisar', t('Avisar')], ...(what === 'publicacao' ? [['sensivel', t('Marcar como sensível')] as [Do, string]] : []), ...(what !== 'pessoa' ? [['remover', t(what === 'grupo' ? 'Pôr comunidade em pausa' : what === 'sala' ? 'Interromper sala' : 'Remover o conteúdo')]] as [Do,string][] : []), ['suspender7', t('Suspender 7 dias')], ['suspender30', t('Suspender 30 dias')], ...(me.role === 'admin' ? [['encerrar', t('Encerrar a conta')]] as [Do,string][] : [])]; return <Dialog title={t('Decidir')} onClose={onClose} foot={<Button variant="yes" disabled={go.isPending || (v !== 'nada' && why.trim().length < 5)} onClick={() => go.mutate({ id, do: v, why: why.trim() })}>{t('Confirmar')}</Button>}><Stack><Select label={t('Decisão')} value={v} onChange={setV} options={options} />{WHY[v] && <Select label={t('Frases prontas')} value="" onChange={(k) => { if (k) setWhy(k); }} options={[['', t('Escolher uma')], ...WHY[v]!.map((k) => [t(k), t(k)] as [string, string])]} />}{(v === 'encerrar' || (v === 'remover' && ['mensagem','sala'].includes(what))) && <Text kind="strong">{t('Atenção: esta intervenção é grave. Uma mensagem apagada ou uma sala terminada não pode ser recriada. O encerramento necessita de segunda revisão quando há outra pessoa da administração.')}</Text>}<Area label={t('Explicação')} hint={t('A pessoa vai ler isto e pode recorrer.')} maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} /></Stack></Dialog>; }
const WHY: Partial<Record<Do, string[]>> = { avisar: ['O que escreveste magoa quem lê. Pedimos-te que tenhas isso em conta.', 'Repetir a mesma mensagem muitas vezes incomoda os outros.'], sensivel: ['Pode chocar quem não está à espera. Fica visível, com aviso.'], remover: ['Ataca uma pessoa ou um grupo, e isso não é permitido aqui.', 'Mostra dados ou imagens de alguém sem autorização.', 'Parece uma burla e pode prejudicar outras pessoas.'], suspender7: ['Voltaste a quebrar as regras depois de um aviso.'], suspender30: ['Quebraste as regras várias vezes, mesmo depois de avisos.'], encerrar: ['Esta conta faz-se passar por outra pessoa.'] };
type What = NonNullable<In<'getReports'>['what']>;
const KINDS: Record<What,string> = { publicacao:'Publicações', comentario:'Comentários', historia:'Histórias', mensagem:'Mensagens denunciadas', grupo:'Comunidades', evento:'Eventos', canal:'Canais', sala:'Diretos e salas', pessoa:'Contas' };
const PHASE: Record<string,string> = {triagem:'Em triagem',investigacao:'Em investigação',informacao:'Aguardar informação',revisao:'Em revisão',resolvido:'Resolvido'};
type Case = NonNullable<ReturnType<typeof useCases>['data']>[number]; const useCases = () => useGet('getReports', { state: 'aberta' });
function Reports({ state, what, media, sanctions = false, changeState }: { state:'aberta'|'fechada'; what?: What; media?: boolean; sanctions?: boolean; changeState?: () => void }) {
  const [params]=useSearchParams(), selected=params.get('caso')??'';
  const [only,setOnly] = useState<NonNullable<In<'getReports'>['reason']>|''>(''),[show1,setShow]=useState(''),[phase,setPhase]=useState(''),[q,setQ]=useState(selected),[page,setPage]=useState(0),[kind,setKind]=useState<What|''>('');
  useEffect(()=>{setQ(selected);setPage(0);},[selected]);
  const me=useMe(), query=useDeferredValue(q), take=50, {data:rows,error,refetch,isFetching} = useGet('getReports',{state, ...(what || kind ? {what: what || kind || undefined} : {}), ...(media ? {media:true}:{}), ...(query ? {q:query}:{}), ...(only ? {reason:only}:{}), take, skip: page*take });
  const data = rows?.filter(r => (!sanctions || r.decision !== 'nada') && (!phase || r.phase===phase) && (!show1 || (show1==='meus' ? r.on?.id===me.id : show1==='livres' ? !r.on : show1==='cima'?!!r.up:show1==='alta'?r.level===3||r.weight>=60:show1==='atraso'?r.due<Date.now():r.again)));
  const reset=()=>{setOnly('');setShow('');setPhase('');setKind('');setQ('');setPage(0);};
  return <Stack gap={16}><Card><Pad><Stack>
    <Line between wrap><Text kind="strong">{t(state==='aberta'?'Fila por decidir':'Decisões registadas')}</Text><Line wrap><Button small disabled={isFetching} onClick={()=>void refetch()}>{t('Atualizar')}</Button>{changeState&&<Button small onClick={changeState}>{t(state==='aberta'?'Ver decididas':'Ver por decidir')}</Button>}</Line></Line>
    <SearchField label={t('Pesquisar número de caso, conteúdo ou motivo')} value={q} maxLength={100} onChange={v=>{setQ(v);setPage(0);}} />
    <Filters>{!what&&!media&&<Select compact label={t('Tipo de conteúdo')} value={kind} onChange={v=>{setKind(v);setPage(0);}} options={[['',t('Todos os tipos')],...Object.entries(KINDS).map(([v,n])=>[v as What,t(n)] as const)]}/>}
    <Select compact label={t('Motivo')} value={only} onChange={v=>{setOnly(v);setPage(0);}} options={[['',t('Todos os motivos')],...Object.keys(REASON).map(v=>[v as NonNullable<In<'getReports'>['reason']>,reason(v)] as const)]}/>
    {state==='aberta'&&<><Select compact label={t('Casos')} value={show1} onChange={setShow} options={[['',t('Todos os casos')],['meus',t('Os meus')],['livres',t('Sem ninguém')],['alta',t('Gravidade alta')],['atraso',t('Prazo ultrapassado')],['cima',t('Na administração')],['outra',t('Segunda revisão')]]}/><Select compact label={t('Fase')} value={phase} onChange={setPhase} options={[['',t('Todas as fases')],...Object.entries(PHASE).filter(([v])=>v!=='resolvido').map(([v,n])=>[v,t(n)] as const)]}/></>}
    {(only||show1||phase||kind||q)&&<Button small onClick={reset}>{t('Limpar filtros')}</Button>}</Filters>
    {!!rows?.length&&<Text kind="small">{t('Página {n}',{n:page+1})}, {data?.length ?? 0} / {rows?.length ?? 0} {t('casos nesta página')}</Text>}
  </Stack></Pad></Card>{error?<Failed error={error}/>:data&&!data.length?<None text={t('Nada por ver nesta página')}/>:data?.map(r=><Card key={r.id}><Pad><Stack gap={12}>
    <Line wrap><Tag>{KINDS[r.what]}</Tag><Tag blue={r.level===3||r.weight>=60}>{reason(r.reason)}</Tag><Tag>{PHASE[r.phase]??r.phase}</Tag>{r.auto&&<Tag>{t('Sinal automático, por confirmar')}</Tag>}{r.up&&<Tag blue>{t('Na administração')}</Tag>}{r.again&&<Tag>{t('Segunda revisão')}</Tag>}{r.on&&<Tag>{r.on.id===me.id?t('É teu'):t('Com {name}',{name:r.on.name})}</Tag>}{state==='aberta'&&r.due<Date.now()&&<Tag blue>{t('Prazo ultrapassado')}</Tag>}</Line>
    <Text kind="strong">{r.id}</Text><Text kind="small">{ago(r.at)}. {state==='aberta'? t('Prazo: {when}',{when:new Date(r.due).toLocaleString('pt-PT')}):t('Decisão: {what}',{what:r.decision??''})}</Text>
    <Text>{r.proof}</Text>{r.note&&<><Text kind="strong">{t('Relato original')}</Text><Text>{r.note}</Text></>}{r.decisionWhy&&<><Text kind="strong">{t('Fundamentação')}</Text><Text>{r.decisionWhy}</Text></>}
    {r.talk?.map((k,i)=><Text key={i} kind="muted">{k.by==='equipa'?t('Perguntámos:'):t('Respondeu:')} {k.text}</Text>)}<Text kind="muted">{t('De')} <Go to={`/perfil/${r.owner.handle}`}><strong>{r.owner.name}</strong></Go>{r.by&&<>, {t('denunciado por {name}',{name:r.by.name})}</>}{r.outside&&<>, {t('denunciado por {name}',{name:r.outside.name??t('alguém anónimo')})}</>}</Text>
    {r.history>0&&<Text kind="small">{t('Decisões anteriores: {n}',{n:r.history})}</Text>}
    {!!r.related.length&&<details><summary>{t('Casos relacionados: {n}',{n:r.related.length})}</summary><ul>{r.related.map(c=><Row key={c.id} flat title={c.id} sub={`${reason(c.reason)}, ${c.state}`}/>)}</ul></details>}
    <Line wrap>{state==='aberta'&&<Button variant="primary" disabled={r.on?.id!==undefined&&r.on.id!==me.id&&me.role!=='admin'||r.up&&me.role!=='admin'||r.owner.id===me.id||r.by?.id===me.id} onClick={()=>show(close=><Decide id={r.id} what={r.what} onClose={close}/>)}>{t('Decidir')}</Button>}{r.href&&<GoButton to={r.href}>{t('Ver no sítio')}</GoButton>}<CaseMenu r={r}/></Line>
  </Stack></Pad></Card>)}{(page>0||(rows?.length??0)>=take)&&<Line between wrap><Button disabled={page===0} onClick={()=>setPage(v=>Math.max(0,v-1))}>{t('Anterior')}</Button><Button disabled={!rows||rows.length<take} onClick={()=>setPage(v=>v+1)}>{t('Seguinte')}</Button></Line>}</Stack>;
}
const LEVELS = ['baixa', 'média', 'alta'];
/** Tudo o que se faz a um caso além de o decidir. Cada passo fica no registo, com quem o deu. */
function Assign({r,onClose}:{r:Case;onClose:()=>void}) {
  const {data}=useGet('getTeam'), [to,setTo]=useState(''), put=useDo('setCase',{ok:t('Caso atribuído.'),done:onClose});
  return <Dialog title={t('Atribuir caso')} onClose={onClose} foot={<Button variant="yes" disabled={!to||put.isPending} onClick={()=>put.mutate({id:r.id,to})}>{t('Atribuir')}</Button>}><Select label={t('Pessoa responsável')} value={to} onChange={setTo} options={[['',t('Escolher')],...data?.filter(a=>a.person.id!==r.owner.id&&a.person.id!==r.by?.id&&(!r.up||a.role==='admin')).map(a=>[a.person.id,`${a.person.name}, ${a.open} ${t('casos')}`] as const)??[]]}/></Dialog>;
}
function CaseMenu({r}:{r:Case}) {
  const me=useMe(), set=useDo('setCase',{ok:t('Feito.')}), query=useDo('askReporter',{ok:t('Pergunta enviada.')}), review=useDo('reviewCase',{ok:t('Voltou à fila para revisão.')}),
    restore=useDo('restoreCase',{ok:t('Restaurado.'),also:['posts','people']}), proposal=useDo('requestCaseReview',{ok:t('Revisão pedida.')});
  const why=(title:string,label:string,run:(v:string)=>void,max=300)=>async()=>{const v=await ask({title,field:{label,long:true,min:5,max}});if(v)run(v);};
  const open=r.state==='aberta', mine=r.on?.id===me.id, allowed=(!r.on||mine||me.role==='admin')&&(!r.up||me.role==='admin')&&r.owner.id!==me.id&&r.by?.id!==me.id,
    irreversible=r.decision==='remover'&&['mensagem','sala'].includes(r.what), original=!r.actionCase;
  return <Menu label={t('Opções do caso')} items={()=>[
    open&&allowed&&{label:mine?t('Largar o caso'):t('Ficar com o caso'),on:mine,run:()=>set.mutate({id:r.id,take:!mine})},
    open&&allowed&&me.role==='admin'&&{label:t('Atribuir a outra pessoa'),run:()=>show(close=><Assign r={r} onClose={close}/>)},
    ...(open&&allowed?LEVELS.map((name,i)=>({label:t('Gravidade {n}',{n:t(name)}),on:r.level===i+1,run:()=>set.mutate({id:r.id,level:i+1})})):[]),
    open&&allowed&&{label:t('Em investigação'),run:()=>set.mutate({id:r.id,phase:'investigacao'})},
    open&&allowed&&{label:t('Aguardar informação'),run:()=>set.mutate({id:r.id,phase:'informacao'})},
    open&&allowed&&{label:t('Adicionar nota interna'),run:why(t('Nota do caso'),t('Nota'),note=>set.mutate({id:r.id,note}),600)},
    open&&allowed&&{label:t('Pedir revisão independente'),run:why(t('Pedir segunda opinião'),t('Motivo'),text=>proposal.mutate({id:r.id,why:text}))},
    open&&allowed&&!r.up&&{label:t('Passar para a administração'),run:()=>set.mutate({id:r.id,up:true})},
    open&&allowed&&r.up&&me.role==='admin'&&{label:t('Devolver à moderação'),run:()=>set.mutate({id:r.id,up:false})},
    open&&allowed&&r.by&&{label:t('Pedir mais informação'),note:t('A quem denunciou'),run:why(t('O que precisas de saber?'),t('Pergunta'),text=>query.mutate({id:r.id,text}))},
    !open&&allowed&&original&&!irreversible&&{label:t('Pedir segunda revisão'),note:t('Reabre o caso'),run:why(t('Porque deve ser visto outra vez?'),t('Motivo'),text=>review.mutate({id:r.id,why:text}))},
    !open&&allowed&&original&&!irreversible&&r.decision!=='nada'&&r.decision!=='avisar'&&{label:t('Restaurar'),note:t('Desfaz a decisão e avisa a pessoa'),run:why(t('Porque voltamos atrás?'),t('Motivo'),text=>restore.mutate({id:r.id,why:text}))},
    r.log.length>0&&{label:t('Ver o registo'),run:()=>show(close=><Dialog title={t('Registo do caso')} onClose={close}><ul>{r.log.map((l,i)=><Row key={i} flat title={l.what} sub={`${l.who.name}, ${ago(l.at)}`}/>)}</ul></Dialog>)}
  ]}/>;
}
function Appeals() { const { data } = useGet('getAppeals'), go = useDo('answerAppeal', { also: ['posts'] }), say = (id: string, on: boolean) => async () => { const answer = await ask({ title: on ? t('Aceitar o recurso') : t('Recusar o recurso'), field: { label: t('Resposta'), long: true, max: 500, min: 5 } }); if (answer) go.mutate({ id, on, answer }); }; return data && !data.length ? <None text={t('Sem recursos')} /> : data?.map((a) => <Card key={a.id}><ul><PersonRow who={a.person} why={`${t(a.decision)}: ${a.why}`}><span /></PersonRow></ul><Pad><Stack><Text kind="muted">{a.proof}</Text><Text>{a.text}</Text>{a.reporter && <Text kind="muted">Aceitar reabre a denúncia para revisão, sem aplicar uma medida automaticamente.</Text>}{a.mine ? <Text kind="muted">{t('Foste tu que decidiste. Outra pessoa tem de analisar.')}</Text> : <Line gap={8}><Button variant="yes" onClick={say(a.id, true)}>{t('Aceitar')}</Button><Button variant="no" onClick={say(a.id, false)}>{t('Recusar')}</Button></Line>}</Stack></Pad></Card>); }
/** Contas de quem morreu, e quem diz que foi engano. */
export function Memorials() {
  const { data } = useGet('getMemorials'), go = useDo('decideMemorial', { ok: t('Decisão registada.'), also: ['people'] }), say = (m: NonNullable<typeof data>[number], on: boolean) => async () => { const answer = await ask({ title: on ? m.kind === 'engano' ? t('Devolver a conta?') : t('Pôr a conta em memória?') : t('Recusar o pedido?'), text: on && m.kind === 'memoria' && m.then === 'apagar' ? t('A pessoa pediu que a conta fosse apagada. Não dá para desfazer.') : undefined, field: { label: t('Resposta'), long: true, max: 500, min: 5 }, danger: on && m.kind === 'memoria' }); if (answer) go.mutate({ id: m.id, on, answer }); };
  return data && !data.length ? <None text={t('Não há pedidos')} /> : data?.map((m) => <Card key={m.id}><ul><PersonRow who={m.person} why={m.kind === 'engano' ? t('Diz que a conta está em memória por engano') : t('Última visita: {when}', { when: ago(m.seen) })}><Tag blue={m.kind === 'engano'}>{m.kind === 'engano' ? t('Engano') : t('Em memória')}</Tag></PersonRow></ul><Pad><Stack><Text>{m.note}</Text>{m.kind === 'memoria' && <Text kind="muted">{t('Pedido de {name}', { name: m.by.name })}{m.trusted && `, ${t('é o contacto de confiança')}`}{`, ${ago(m.at)}`}</Text>}{m.back && <Text kind="strong">{t('A pessoa usou a conta depois do pedido. Não a ponhas em memória.')}</Text>}{m.mine ? <Text kind="muted">{t('O pedido é teu. Outra pessoa da equipa tem de decidir.')}</Text> : <Line gap={8}><Button variant="yes" disabled={m.back || go.isPending} onClick={say(m, true)}>{m.kind === 'engano' ? t('Devolver a conta') : t('Pôr em memória')}</Button><Button variant="no" disabled={go.isPending} onClick={say(m, false)}>{t('Recusar')}</Button></Line>}</Stack></Pad></Card>);
}
function Suspects() { const { data } = useGet('getSuspects'); return data && !data.length ? <None text={t('Nenhuma conta suspeita')} /> : <Card><ul>{data?.map((k) => <PersonRow key={k.person.id} who={k.person} why={k.why.join(', ')}><Tag>{k.score}</Tag></PersonRow>)}</ul></Card>; }
export type ModerationSection = 'publicacoes'|'comentarios'|'historias'|'media'|'comunidades-moderacao'|'eventos'|'diretos'|'mensagens'|'tendencias'|'denuncias'|'sancoes'|'recursos'|'regras'|'qualidade';
const SECTION_KIND: Partial<Record<ModerationSection,What>> = {publicacoes:'publicacao',comentarios:'comentario',historias:'historia','comunidades-moderacao':'grupo',eventos:'evento',diretos:'sala',mensagens:'mensagem'};
function Quality() {
  const {data:p,error,refetch}=useGet('getPanel',{days:30}), minutes=(ms:number|null)=>ms===null?'—':`${Math.round(ms/60000)} min`;
  return <Card><Pad><Stack><Line between wrap><Text kind="strong">{t('Qualidade nos últimos 30 dias')}</Text><Button small onClick={()=>void refetch()}>{t('Atualizar')}</Button></Line>{error?<Failed error={error}/>:p&&<><Row title={t('Casos decididos')} sub={String(p.care.decided)}/><Row title={t('Mediana de resolução')} sub={minutes(p.care.median)}/><Row title={t('Resolvidos em 24 h')} sub={p.care.day===null?'—':`${p.care.day}%`}/><Row title={t('Recursos aceites / respondidos')} sub={`${p.care.turned} / ${p.care.answered}`}/><Row title={t('Casos pendentes graves')} sub={String(p.queue.grave)}/><Text kind="muted">{t('Não comparar pessoas só pelo número de casos encerrados; considerar complexidade, decisão e recurso.')}</Text></>}</Stack></Pad></Card>;
}
function Trends() { const {data,error,refetch}=useGet('getFeedHealth');return <Stack><Card><Pad><Stack><Line between wrap><Text kind="strong">{t('Qualidade das recomendações')}</Text><Button small onClick={()=>void refetch()}>{t('Atualizar')}</Button></Line>{error?<Failed error={error}/>:data?<><Text>{data.enough?`${data.acted}% ${t('vistas com interação')}`:t('Ainda sem amostra suficiente para conclusões.')}</Text><Text kind="small">{data.seen} {t('vistas')}, {data.people} {t('pessoas')}</Text><Text>{t('Os sinais não provam manipulação. Investiga a publicação denunciada antes de aplicar medidas.')}</Text></>:null}</Stack></Pad></Card><Reports state="aberta" what="publicacao"/></Stack>; }
export function ModerationWorkspace({initial='denuncias'}:{initial?:ModerationSection}) {
  const [state,setState]=useState<'aberta'|'fechada'>(initial==='sancoes'?'fechada':'aberta');
  if(initial==='recursos')return <Appeals/>;
  if(initial==='qualidade')return <Quality/>;
  if(initial==='tendencias')return <Trends/>;
  if(initial==='regras')return <Card><Pad><Stack><Text kind="strong">{t('Regras da comunidade')}</Text><Text>{t('Aplica apenas as regras em vigor. Fundamenta cada decisão e explica a possibilidade de recurso.')}</Text><GoButton to="/regras">{t('Consultar regras públicas')}</GoButton><Text kind="muted">{t('A publicação de novas versões das regras exige revisão e comunicação à comunidade.')}</Text></Stack></Pad></Card>;
  return <Reports state={initial==='sancoes'?'fechada':state} what={SECTION_KIND[initial]} media={initial==='media'} sanctions={initial==='sancoes'} {...(initial!=='sancoes'&&{changeState:()=>setState(v=>v==='aberta'?'fechada':'aberta')})}/>;
}
export default function Moderation() { const me = useMe(), [tab, setTab] = useView<Tab>('ver', 'fila', ['fila', 'recursos', 'memoria', 'contas', 'fechadas']), staff = me.role !== 'pessoa', { data: open } = useGetIf(staff, 'getReports', { state: 'aberta' }), { data: appeals } = useGetIf(staff, 'getAppeals'), { data: gone } = useGetIf(staff, 'getMemorials'); if (me.role === 'pessoa') return <Page title={t('Moderação')}><None text={t('Só a equipa de moderação vê isto.')} /></Page>; return <Page title={t('Moderação')} sub={t('Cuidar de quem cá está')} actions={<GoButton icon={LayoutDashboard} to="/administracao">{t('Administração')}</GoButton>} tabs={[{ id: 'fila', label: t('Por decidir'), count: open?.length ?? 0 }, { id: 'recursos', label: t('Recursos'), count: appeals?.length ?? 0 }, { id: 'memoria', label: t('Em memória'), count: gone?.length ?? 0 }, { id: 'contas', label: t('Contas suspeitas') }, { id: 'fechadas', label: t('Decididas') }]} tab={tab} onTab={(v: Tab) => setTab(v)}><Stack gap={24}>{tab === 'fila' ? <Reports state="aberta" /> : tab === 'fechadas' ? <Reports state="fechada" /> : tab === 'recursos' ? <Appeals /> : tab === 'memoria' ? <Memorials /> : <Suspects />}</Stack></Page>; }
