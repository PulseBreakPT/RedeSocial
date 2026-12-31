import './palco.css';
import './moderation.css';
import { useHabit, useView } from '../lib/view';
import { Quadro } from '../features/pecas/Quadro';
import { Passos } from '../features/montra/portas';
import { lastReportClaim } from '../../core/childSafetyClaim';
import { Columns3, Rows3, ShieldCheck, LayoutDashboard } from 'lucide-react';
import { useDeferredValue, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { In } from '../api/backend';
import { useDo, useGet, useGetIf, useMe } from '../api/queries';
import { PersonRow } from '../features/people';
import { Failed } from '../features/PostList';
import { Caso, PHASE, reason, type Case } from '../features/comunidade/Caso';
import { REASON } from '../features/Report';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { ago } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Card, Empty, GoButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Filters } from '../ui/Filters';
import { Line, Menu, Pad, Row, SearchField, Select, Stack, Tag, Text } from '../ui/kit';
import { show } from '../ui/modal';

type Tab = 'fila' | 'recursos' | 'memoria' | 'contas' | 'fechadas';
const None = ({ text, say }: { text: string; say?: string }) => <Card><Empty icon={ShieldCheck} title={text}>{say ?? t('As denúncias novas aparecem aqui.')}</Empty></Card>;
type What = NonNullable<In<'getReports'>['what']>;
const KINDS: Record<What,string> = { publicacao:'Publicações', comentario:'Comentários', historia:'Histórias', mensagem:'Mensagens denunciadas', grupo:'Comunidades', evento:'Eventos', canal:'Canais', sala:'Diretos e salas', pessoa:'Contas' };
function Reports({ state, what, media, sanctions = false, changeState }: { state:'aberta'|'fechada'; what?: What; media?: boolean; sanctions?: boolean; changeState?: () => void }) {
  const [params]=useSearchParams(), selected=params.get('caso')??'';
  const [only,setOnly] = useState<NonNullable<In<'getReports'>['reason']>|''>(''),[show1,setShow]=useState(''),[phase,setPhase]=useState(''),[q,setQ]=useState(selected),[page,setPage]=useState(0),[kind,setKind]=useState<What|''>('');
  useEffect(()=>{setQ(selected);setPage(0);},[selected]);
  const me=useMe(), query=useDeferredValue(q), take=50, {data:rows,error,refetch,isFetching} = useGet('getReports',{state, ...(what || kind ? {what: what || kind || undefined} : {}), ...(media ? {media:true}:{}), ...(query ? {q:query}:{}), ...(only ? {reason:only}:{}), take, skip: page*take });
  const data = rows?.filter(r => (!sanctions || r.decision !== 'nada') && (!phase || r.phase===phase) && (!show1 || (show1==='meus' ? r.on?.id===me.id : show1==='livres' ? !r.on : show1==='cima'?!!r.up:show1==='alta'?r.level===3||r.weight>=60:show1==='atraso'?r.due<Date.now():r.again)));
  const [look,setLook]=useHabit<'lista'|'quadro'>('moderacao-vista','lista',['lista','quadro']), move=useDo('setCase'), board=state==='aberta'&&look==='quadro'&&!selected;
  const reset=()=>{setOnly('');setShow('');setPhase('');setKind('');setQ('');setPage(0);};
  return <Stack gap={16}><Card><Pad><Stack>
    <Line between wrap><h2 className="mo-nome">{t(state==='aberta'?'Fila por decidir':'Decisões registadas')}</h2><Line wrap>{state==='aberta'&&!selected&&<Button small icon={look==='quadro'?Rows3:Columns3} aria-pressed={look==='quadro'} onClick={()=>setLook(look==='quadro'?'lista':'quadro')}>{t(look==='quadro'?'Ver em lista':'Ver em quadro')}</Button>}<Button small disabled={isFetching} onClick={()=>void refetch()}>{t('Atualizar')}</Button>{changeState&&<Button small onClick={changeState}>{t(state==='aberta'?'Ver decididas':'Ver por decidir')}</Button>}</Line></Line>
    <SearchField label={t('Pesquisar número de caso, conteúdo ou motivo')} value={q} maxLength={100} onChange={v=>{setQ(v);setPage(0);}} />
    <Filters>{!what&&!media&&<Select compact label={t('Tipo de conteúdo')} value={kind} onChange={v=>{setKind(v);setPage(0);}} options={[['',t('Todos os tipos')],...Object.entries(KINDS).map(([v,n])=>[v as What,t(n)] as const)]}/>}
    <Select compact label={t('Motivo')} value={only} onChange={v=>{setOnly(v);setPage(0);}} options={[['',t('Todos os motivos')],...Object.keys(REASON).map(v=>[v as NonNullable<In<'getReports'>['reason']>,reason(v)] as const)]}/>
    {state==='aberta'&&<><Select compact label={t('Casos')} value={show1} onChange={setShow} options={[['',t('Todos os casos')],['meus',t('Os meus')],['livres',t('Sem ninguém')],['alta',t('Gravidade alta')],['atraso',t('Prazo ultrapassado')],['cima',t('Na administração')],['outra',t('Segunda revisão')]]}/><Select compact label={t('Fase')} value={phase} onChange={setPhase} options={[['',t('Todas as fases')],...Object.entries(PHASE).filter(([v])=>v!=='resolvido').map(([v,n])=>[v,t(n)] as const)]}/></>}
    {(only||show1||phase||kind||q)&&<Button small onClick={reset}>{t('Limpar filtros')}</Button>}</Filters>
    {!!rows?.length&&<Text kind="small">{t('Página {n}',{n:page+1})}, {data?.length ?? 0} / {rows?.length ?? 0} {t('casos nesta página')}</Text>}
  </Stack></Pad></Card>{error?<Failed error={error}/>:data&&!data.length?<None text={t('Nada por ver nesta página')}/>:board&&data?<Quadro label={t('Casos por fase')} rows={data} phases={STEPS.map(k=>[k,t(PHASE[k]!)] as const)} phaseOf={r=>r.phase} name={r=>r.id} may={r=>mayHandle(r,me)} move={(r,phase)=>move.mutateAsync({id:r.id,phase})} draw={r=><div className="pc-caso"><b>{reason(r.reason)}</b><small>{t(KINDS[r.what])} · {ago(r.at)}{r.on&&` · ${r.on.id===me.id?t('É teu'):r.on.name}`}</small><p>{r.proof}</p>{r.due<Date.now()&&<small data-tarde>{t('Prazo ultrapassado')}</small>}<Line wrap><GoButton small to={`?caso=${encodeURIComponent(r.id)}`}>{t('Abrir caso')}</GoButton></Line></div>}/>:data?.map(r=><Caso key={r.id} r={r} open={state==='aberta'} menu={<CaseMenu r={r}/>}/>)}{(page>0||(rows?.length??0)>=take)&&<Line between wrap><Button disabled={page===0} onClick={()=>setPage(v=>Math.max(0,v-1))}>{t('Anterior')}</Button><Button disabled={!rows||rows.length<take} onClick={()=>setPage(v=>v+1)}>{t('Seguinte')}</Button></Line>}</Stack>;
}
const STEPS = ['triagem','investigacao','informacao','revisao'] as const;
/** Quem pode mexer no caso: o mesmo que o servidor exige. */
const mayHandle = (r: Case, me: { id: string; role: string }) => (!r.on||r.on.id===me.id||me.role==='admin')&&(!r.up||me.role==='admin')&&r.owner.id!==me.id&&r.by?.id!==me.id;
const LEVELS = ['baixa', 'média', 'alta'];
/** Tudo o que se faz a um caso além de o decidir. Cada passo fica no registo, com quem o deu. */
function Assign({r,onClose}:{r:Case;onClose:()=>void}) {
  const {data}=useGet('getTeam'), roles=useGet('getStaffRoles'), [to,setTo]=useState(''), put=useDo('setCase',{ok:t('Caso atribuído.'),done:onClose});
  return <Dialog title={t('Atribuir caso')} onClose={onClose} foot={<Button variant="primary" disabled={!to||put.isPending} onClick={()=>put.mutate({id:r.id,to})}>{t('Atribuir')}</Button>}><Select label={t('Pessoa responsável')} value={to} onChange={setTo} options={[['',t('Escolher')],...data?.filter(a=>{const u=roles.data?.team.find(k=>k.person.id===a.person.id),needsAdmin=r.up||data.some(k=>k.person.id===r.owner.id);return !!u&&u.status==='ativa'&&u.protected!==false&&u.permissions.includes('casesWrite')&&(r.reason!=='menores'||u.permissions.includes('minors'))&&a.person.id!==r.owner.id&&a.person.id!==r.by?.id&&(!needsAdmin||a.role==='admin');}).map(a=>[a.person.id,`${a.person.name}, ${a.open} ${t('casos')}`] as const)??[]]}/></Dialog>;
}
function CaseMenu({r}:{r:Case}) {
  const me=useMe(), set=useDo('setCase',{ok:t('Feito.')}), query=useDo('askReporter',{ok:t('Pergunta enviada.')}), review=useDo('reviewCase',{ok:t('Voltou à fila para revisão.')}),
    restore=useDo('restoreCase',{ok:t('Restaurado.'),also:['posts','people']}), proposal=useDo('requestCaseReview',{ok:t('Revisão pedida.')});
  const why=(title:string,label:string,run:(v:string)=>void,max=300)=>async()=>{const v=await ask({title,field:{label,long:true,min:5,max}});if(v)run(v);};
  const open=r.state==='aberta', mine=r.on?.id===me.id, allowed=mayHandle(r,me),
    irreversible=r.decision==='remover'&&['mensagem','sala'].includes(r.what), original=!r.actionCase, claim=lastReportClaim(r.log);
  const needsConfirmation=mine&&r.reason==='menores'&&(claim?.what!=='Ficou com o caso'||claim.who?.id!==me.id);
  return <Menu label={t('Opções do caso')} items={()=>[
    open&&allowed&&needsConfirmation&&{label:t('Confirmar receção do caso'),run:()=>set.mutate({id:r.id,take:true})},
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
    !open&&allowed&&original&&!irreversible&&r.decision!=='nada'&&r.decision!=='avisar'&&{label:t('Restaurar'),note:t('Desfaz a decisão e avisa a pessoa'),run:why(t('Porque voltamos atrás?'),t('Fundamentação visível a quem é afetado, sem dados privados de terceiros'),text=>restore.mutate({id:r.id,why:text}))},
    r.log.length>0&&{label:t('Ver o registo'),run:()=>show(close=><Dialog title={t('Registo do caso')} onClose={close}><ul>{r.log.map((l,i)=><Row key={i} flat title={l.what} sub={`${l.who.name}, ${ago(l.at)}`}/>)}</ul></Dialog>)}
  ]}/>;
}
function Appeals() { const { data } = useGet('getAppeals'), go = useDo('answerAppeal', { also: ['posts'] }), say = (id: string, on: boolean) => async () => { const answer = await ask({ title: on ? t('Aceitar o recurso') : t('Recusar o recurso'), field: { label: t('Resposta ao recorrente, sem dados privados de terceiros'), long: true, max: 500, min: 5 } }); if (answer) go.mutate({ id, on, answer }); }; return data && !data.length ? <None text={t('Sem recursos')} /> : data?.map((a) => <Card key={a.id}><ul>{a.external ? <li><Pad><Text kind="strong">Denúncia sem conta</Text><Text kind="muted">{t(a.decision)}: {a.why}</Text></Pad></li> : <PersonRow who={a.person} why={`${t(a.decision)}: ${a.why}`}><span /></PersonRow>}</ul><Pad><Stack><Text kind="muted">{a.proof}</Text><Text>{a.text}</Text>{a.reporter && <Text kind="muted">Aceitar reabre a denúncia para revisão, sem aplicar uma medida automaticamente.</Text>}{a.mine ? <Text kind="muted">{t('Foste tu que decidiste. Outra pessoa tem de analisar.')}</Text> : <Line gap={8}><Button variant="yes" onClick={say(a.id, true)}>{t('Aceitar')}</Button><Button variant="no" onClick={say(a.id, false)}>{t('Recusar')}</Button></Line>}</Stack></Pad></Card>); }
/** Contas de quem morreu, e quem diz que foi engano. */
export function Memorials() {
  const { data } = useGet('getMemorials'), go = useDo('decideMemorial', { ok: t('Decisão registada.'), also: ['people'] }), say = (m: NonNullable<typeof data>[number], on: boolean) => async () => { const answer = await ask({ title: on ? m.kind === 'engano' ? t('Devolver a conta?') : t('Pôr a conta em memória?') : t('Recusar o pedido?'), text: on && m.kind === 'memoria' && m.then === 'apagar' ? t('A pessoa pediu que a conta fosse apagada. Não dá para desfazer.') : undefined, field: { label: t('Resposta ao recorrente, sem dados privados de terceiros'), long: true, max: 500, min: 5 }, danger: on && m.kind === 'memoria' }); if (answer) go.mutate({ id: m.id, on, answer }); };
  return data && !data.length ? <None text={t('Não há pedidos')} /> : data?.map((m) => <Card key={m.id}><ul><PersonRow who={m.person} why={m.kind === 'engano' ? t('Diz que a conta está em memória por engano') : t('Última visita: {when}', { when: ago(m.seen) })}><Tag blue={m.kind === 'engano'}>{m.kind === 'engano' ? t('Engano') : t('Em memória')}</Tag></PersonRow></ul><Pad><Stack><Text>{m.note}</Text>{m.kind === 'memoria' && <Text kind="muted">{t('Pedido de {name}', { name: m.by.name })}{m.trusted && `, ${t('é o contacto de confiança')}`}{`, ${ago(m.at)}`}</Text>}{m.back && <Text kind="strong">{t('A pessoa usou a conta depois do pedido. Não a ponhas em memória.')}</Text>}{m.mine ? <Text kind="muted">{t('O pedido é teu. Outra pessoa da equipa tem de decidir.')}</Text> : <Line gap={8}><Button variant="yes" disabled={m.back || go.isPending} onClick={say(m, true)}>{m.kind === 'engano' ? t('Devolver a conta') : t('Pôr em memória')}</Button><Button variant="no" disabled={go.isPending} onClick={say(m, false)}>{t('Recusar')}</Button></Line>}</Stack></Pad></Card>);
}
function Suspects() { const { data } = useGet('getSuspects'); return data && !data.length ? <None text={t('Nenhuma conta suspeita')} /> : <Card><ul>{data?.map((k) => <PersonRow key={k.person.id} who={k.person} why={k.why.join(', ')}><Tag>{k.score}</Tag></PersonRow>)}</ul></Card>; }
export type ModerationSection = 'publicacoes'|'comentarios'|'historias'|'media'|'comunidades-moderacao'|'eventos'|'diretos'|'mensagens'|'tendencias'|'denuncias'|'sancoes'|'recursos'|'regras'|'qualidade';
const SECTION_KIND: Partial<Record<ModerationSection,What>> = {publicacoes:'publicacao',comentarios:'comentario',historias:'historia','comunidades-moderacao':'grupo',eventos:'evento',diretos:'sala',mensagens:'mensagem'};
function Quality() {
  const {data:p,error,refetch}=useGet('getPanel',{days:30}), minutes=(ms:number|null)=>ms===null?'—':`${Math.round(ms/60000)} min`;
  return <Card><Pad><Stack><Line between wrap><Text kind="strong">{t('Qualidade nos últimos 30 dias')}</Text><Button small onClick={()=>void refetch()}>{t('Atualizar')}</Button></Line>{error?<Failed error={error}/>:p&&<><Row title={t('Casos decididos')} sub={String(p.care.decided)}/><Row title={t('Mediana de resolução')} sub={minutes(p.care.median)}/><Row title={t('Resolvidos em 24 h')} sub={p.care.day===null?'—':`${p.care.day}%`}/><Row title={t('Recursos aceites / respondidos')} sub={`${p.care.turned} / ${p.care.answered}`}/><Row title={t('Casos pendentes graves')} sub={String(p.queue.grave)}/><Text kind="muted">{t('Não comparar pessoas só pelo número de casos encerrados; considerar complexidade, decisão e recurso.')}</Text></>}</Stack></Pad></Card>;
}
function Trends() { const {data,error,refetch}=useGet('getFeedHealth');return <Stack><Card><Pad><Stack><Line between wrap><Text kind="strong">{t('Qualidade das recomendações')}</Text><Button small onClick={()=>void refetch()}>{t('Atualizar')}</Button></Line>{error?<Failed error={error}/>:data?<><Text>{data.enough?`${data.acted}% ${t('vistas com interação')}`:t('Ainda sem amostra suficiente para conclusões.')}</Text>{data.enough&&<Text kind="small">{data.seen} {t('vistas')}, {data.people} {t('pessoas')}</Text>}<Text>{t('Os sinais não provam manipulação. Investiga a publicação denunciada antes de aplicar medidas.')}</Text></>:null}</Stack></Pad></Card><Reports state="aberta" what="publicacao"/></Stack>; }
export function ModerationWorkspace({initial='denuncias'}:{initial?:ModerationSection}) {
  const [state,setState]=useState<'aberta'|'fechada'>(initial==='sancoes'?'fechada':'aberta');
  if(initial==='recursos')return <Appeals/>;
  if(initial==='qualidade')return <Quality/>;
  if(initial==='tendencias')return <Trends/>;
  if(initial==='regras')return <Card><Pad><Stack><Text kind="strong">{t('Regras da comunidade')}</Text><Text>{t('Aplica apenas as regras em vigor. Fundamenta cada decisão e explica a possibilidade de recurso.')}</Text><GoButton to="/regras">{t('Consultar regras públicas')}</GoButton><Text kind="muted">{t('A publicação de novas versões das regras exige revisão e comunicação à comunidade.')}</Text></Stack></Pad></Card>;
  return <Reports state={initial==='sancoes'?'fechada':state} what={SECTION_KIND[initial]} media={initial==='media'} sanctions={initial==='sancoes'} {...(initial!=='sancoes'&&{changeState:()=>setState(v=>v==='aberta'?'fechada':'aberta')})}/>;
}
export default function Moderation() { const me = useMe(), [tab, setTab] = useView<Tab>('ver', 'fila', ['fila', 'recursos', 'memoria', 'contas', 'fechadas']), staff = me.role !== 'pessoa', { data: open } = useGetIf(staff, 'getReports', { state: 'aberta' }), { data: appeals } = useGetIf(staff, 'getAppeals'), { data: gone } = useGetIf(staff, 'getMemorials'); if (me.role === 'pessoa') return <Page title={t('Moderação')}><None text={t('Só a equipa de moderação vê isto.')} /></Page>; return <Page title={t('Moderação')} sub={t('Denúncias e recursos')} actions={<GoButton icon={LayoutDashboard} to="/administracao">{t('Administração')}</GoButton>} tabs={[{ id: 'fila', label: t('Por decidir'), count: open?.length ?? 0 }, { id: 'recursos', label: t('Recursos'), count: appeals?.length ?? 0 }, { id: 'memoria', label: t('Em memória'), count: gone?.length ?? 0 }, { id: 'contas', label: t('Contas suspeitas') }, { id: 'fechadas', label: t('Decididas') }]} tab={tab} onTab={(v: Tab) => setTab(v)} above={open && <dl className="q-contas">{([['Por decidir', open.length], ['Fora de prazo', open.filter((r) => r.due < Date.now()).length], ['Gravidade alta', open.filter((r) => r.level === 3 || r.weight >= 60).length], ['Sem ninguém', open.filter((r) => !r.on).length]] as const).map(([name, n], i) => <div key={name} data-zero={!n || undefined} data-alerta={(i === 1 && n > 0) || undefined}><dt>{t(name)}</dt><dd>{n}</dd></div>)}</dl>}><Stack gap={16}>{tab === 'fila' ? <Reports state="aberta" /> : tab === 'fechadas' ? <Reports state="fechada" /> : tab === 'recursos' ? <Appeals /> : tab === 'memoria' ? <Memorials /> : <Suspects />}</Stack>{tab === 'fila' && open?.length === 0 && <Passos />}</Page>; }
