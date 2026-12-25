// Denúncias, recursos e contas em memória. Vive aqui para o painel e a página de moderação mostrarem exatamente o mesmo.
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { DECIDE, DECIDED, SCOPES, type Decide as Do, type Scope } from '../../../core/lista';
import type { Out } from '../../api/backend';
import { useDo, useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, fold, fullDate, plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Area, Button, Card, Empty, Go, GoButton } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Filters } from '../../ui/Filters';
import { Chips, Line, Menu, Pad, Row, SearchField, Select, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { PersonRow } from '../people';
import { Failed } from '../PostList';
import { REASON } from '../Report';
import { pickStaff } from './staff';

export const None = ({ text }: { text: string }) => <Card><Empty icon={ShieldCheck} title={text} /></Card>, reason = (r: string) => t(REASON[r as keyof typeof REASON] ?? r);
export const LEVELS = ['baixa', 'média', 'alta'];
const WHAT: Record<string, string> = { publicacao: 'Publicação', comentario: 'Comentário', pessoa: 'Conta', mensagem: 'Mensagem', historia: 'História', grupo: 'Comunidade', evento: 'Encontro', canal: 'Canal', direto: 'Direto' };
export const kindOf = (w: string) => t(WHAT[w] ?? w);

// ---------- decidir ----------
const WHY: Partial<Record<Do, string[]>> = { avisar: ['O que escreveste magoa quem lê. Pedimos-te que tenhas isso em conta.', 'Repetir a mesma mensagem muitas vezes incomoda os outros.'], sensivel: ['Pode chocar quem não está à espera. Fica visível, com aviso.'], esconder: ['Só quem já te segue continua a ver isto, porque pode incomodar quem não te conhece.'], fechar: ['A conversa azedou e fechámos as respostas para acalmar.'], remover: ['Ataca uma pessoa ou um grupo, e isso não é permitido aqui.', 'Mostra dados ou imagens de alguém sem autorização.', 'Parece uma burla e pode prejudicar outras pessoas.'], limitar: ['Precisamos que faças uma pausa nisto durante uns dias.'], suspender7: ['Voltaste a quebrar as regras depois de um aviso.'], suspender30: ['Quebraste as regras várias vezes, mesmo depois de avisos.'], encerrar: ['Esta conta faz-se passar por outra pessoa.'] };
/** O que se pode decidir sobre cada coisa. */
export const choices = (what: string): Do[] => DECIDE.filter((d) => (d === 'sensivel' || d === 'esconder' || d === 'fechar' ? what === 'publicacao' : d === 'remover' ? what !== 'pessoa' && what !== 'canal' : true));
export interface Pick { do: Do; why: string; scope?: Scope[]; days?: number }
/** O mesmo formulário serve para uma denúncia e para quem decide sem esperar por ela. */
export function Choose({ what, title, first = 'nada', busy, more, ready = true, only, onPick, onClose }: { what: string; title: string; first?: Do; busy: boolean; more?: React.ReactNode; ready?: boolean; only?: Do[]; onPick: (v: Pick) => void; onClose: () => void }) {
  const [v, setV] = useState<Do>(first), [why, setWhy] = useState(''), [scope, setScope] = useState<Scope[]>([]), [days, setDays] = useState('7'), limit = v === 'limitar', ok = ready && (v === 'nada' || why.trim().length >= 5) && (!limit || scope.length > 0), rules = useGet('getDocs', { kind: 'regra', q: '' }).data?.items.filter((d) => d.live);
  return <Dialog title={title} onClose={onClose} foot={<Button variant="primary" disabled={busy || !ok} onClick={() => onPick({ do: v, why: why.trim(), ...(limit && { scope, days: Number(days) }) })}>{t('Confirmar')}</Button>}><Stack>{more}
    <Select label={t('Decisão')} value={v} onChange={setV} options={(only ?? choices(what)).map((k) => [k, t(DECIDED[k])])} />
    {limit && <><Text kind="strong">{t('O que deixa de poder fazer')}</Text><Chips label={t('O que deixa de poder fazer')} value={scope} onChange={(k) => setScope((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]))} options={(Object.keys(SCOPES) as Scope[]).map((k) => [k, t(SCOPES[k])])} /><Select label={t('Durante')} value={days} onChange={setDays} options={[['1', t('1 dia')], ['3', t('3 dias')], ['7', t('7 dias')], ['30', t('30 dias')], ['90', t('90 dias')]]} /></>}
    {WHY[v] && <Select label={t('Frases prontas')} value="" onChange={(k) => { if (k) setWhy(k); }} options={[['', t('Escolher uma')], ...WHY[v]!.map((k) => [t(k), t(k)] as [string, string])]} />}
    <Area label={t('Explicação')} hint={t('A pessoa vai ler isto e pode recorrer.')} maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} />
    {!!rules?.length && <details><summary>{t('O que dizem as regras')}</summary><ul>{rules.map((d) => <li key={d.id}><Text kind="strong">{d.title}</Text><Text kind="muted">{d.text}</Text></li>)}</ul></details>}
  </Stack></Dialog>;
}
function Decide({ id, what, onClose }: { id: string; what: string; onClose: () => void }) { const go = useDo('decide', { ok: t('Decisão registada.'), also: ['posts'], done: onClose }); return <Choose what={what} title={t('Decidir')} busy={go.isPending} onClose={onClose} onPick={(p) => go.mutate({ id, ...p })} />; }
export const decide = (r: { id: string; what: string }) => show((close) => <Decide id={r.id} what={r.what} onClose={close} />);
/** Pede uma razão e só depois age. Tudo o que a equipa faz fica com o porquê. */
export const because = (title: string, run: (v: string) => void, o: { label?: string; text?: string; min?: number; max?: number; danger?: boolean; yes?: string; value?: string } = {}) => async () => { const v = await ask({ title, ...(o.text && { text: o.text }), ...(o.yes && { yes: o.yes }), ...(o.danger && { danger: true }), field: { label: o.label ?? t('Motivo'), long: true, min: o.min ?? 5, max: o.max ?? 300, ...(o.value && { value: o.value }) } }); if (v) run(v); };

// ---------- a mensagem denunciada e o que a rodeia ----------
const Around = ({ list, onClose }: { list: Out<'openContext'>; onClose: () => void }) => <Dialog title={t('O que foi dito à volta')} onClose={onClose}><Stack><ul>{list.map((m) => <Row key={m.id} flat title={m.here ? <mark>{m.text}</mark> : m.text} sub={`${m.who} · ${fullDate(m.at)}`} />)}</ul><Text kind="small">{t('Três mensagens de cada lado, no máximo. Ficou no registo que as abriste e porquê.')}</Text></Stack></Dialog>;

// ---------- a fila ----------
export type Case = Out<'getReports'>[number];
export function Reports({ state }: { state: 'aberta' | 'fechada' }) {
  const [only, setOnly] = useState(''), [mine, setMine] = useState(''), [age, setAge] = useState(''), [what, setWhat] = useState(''), [q, setQ] = useState(''), me = useMe(), { data: all, error } = useGet('getReports', { state }), rows = all?.filter((r) => !r.part), kinds = [...new Set(rows?.map((r) => r.reason))], whats = [...new Set(rows?.map((r) => r.what))], f = fold(q.trim());
  const data = rows?.filter((r) => (!only || !kinds.includes(only) || r.reason === only) && (!what || r.what === what) && (!f || fold(`${r.proof} ${r.note} ${r.owner.name} ${r.owner.handle} ${r.id}`).includes(f)) && (!mine || (mine === 'meus' ? r.on?.id === me.id : mine === 'livres' ? !r.on : mine === 'cima' ? !!r.up : mine === 'alta' ? r.level === 3 : mine === 'prazo' ? !!r.due && r.due < Date.now() : r.again)) && (!age || Date.now() - r.at > Number(age) * 864e5));
  if (error) return <Failed error={error} />; if (!data) return <RowsSkeleton />;
  return <Stack gap={14}>
    {rows!.length > 3 && <><SearchField label={t('Procurar nas denúncias')} value={q} maxLength={80} onChange={setQ} /><Filters><Select compact label={t('Casos')} value={mine} onChange={setMine} options={[['', t('Todos os casos')], ...(state === 'aberta' ? [['meus', t('Os meus')], ['livres', t('Sem ninguém')], ['prazo', t('Fora do prazo')]] as const : []), ['alta', t('Gravidade alta')], ['cima', t('Na administração')], ['outra', t('Segunda revisão')]]} />{whats.length > 1 && <Select compact label={t('Tipo')} value={what} onChange={setWhat} options={[['', t('Todos os tipos')], ...whats.map((k) => [k, kindOf(k)] as [string, string])]} />}<Select compact label={t('Antiguidade')} value={age} onChange={setAge} options={[['', t('De sempre')], ['1', t('Há mais de um dia')], ['7', t('Há mais de uma semana')], ['30', t('Há mais de um mês')]]} /></Filters></>}
    {kinds.length > 1 && <Chips row label={t('Motivo')} value={only} onChange={(k) => setOnly(k === only ? '' : k)} options={[['', `${t('Todos')} · ${rows!.length}`], ...kinds.map((k) => [k, `${reason(k)} · ${rows!.filter((r) => r.reason === k).length}`] as [string, string])]} />}
    {data.length ? data.map((r) => <One key={r.id} r={r} joined={all!.filter((k) => k.part === r.id)} others={rows!} />) : <None text={rows!.length ? t('Nenhum caso com estes filtros') : t('Nada por ver')} />}
  </Stack>;
}
function One({ r, joined, others }: { r: Case; joined: Case[]; others: Case[] }) {
  const me = useMe(), open = r.state === 'aberta', twins = open ? others.filter((k) => k.id !== r.id && k.target === r.target) : [], split = useDo('setCase', { ok: t('Voltou a ser um caso à parte.') }), look = useDo('openContext', { done: (list) => show((close) => <Around list={list} onClose={close} />) });
  return <Card label={reason(r.reason)}><Pad><Stack gap={10}>
    <Line gap={8} wrap><Tag>{reason(r.reason)}</Tag><Tag>{kindOf(r.what)}</Tag>{r.auto && <Tag>{t('Detetado automaticamente')}</Tag>}{r.history > 0 && <Tag>{t('Decisões anteriores: {n}', { n: r.history })}</Tag>}{r.level && <Tag blue={r.level === 3}>{t('Gravidade {n}', { n: t(LEVELS[r.level - 1]!) })}</Tag>}{r.up && <Tag blue>{t('Na administração')}</Tag>}{r.again && <Tag>{t('Segunda revisão')}</Tag>}{r.on && <Tag>{r.on.id === me.id ? t('É teu') : t('Com {name}', { name: r.on.name })}</Tag>}{open && r.due ? <Tag blue={r.due < Date.now()}>{r.due < Date.now() ? t('Fora do prazo') : t('Até {when}', { when: fullDate(r.due) })}</Tag> : open && Date.now() - r.at > 864e5 && <Tag blue>{t('À espera há mais de um dia')}</Tag>}<Text kind="muted">{ago(r.at)}</Text></Line>
    <Text>{r.proof}</Text>{r.note && <Text kind="muted">{r.note}</Text>}{!open && r.decision && <Text kind="strong">{t(DECIDED[r.decision as Do] ?? r.decision)}{r.mod && ` · ${r.mod.name}`}</Text>}{r.talk?.map((k, i) => <Text key={i} kind="muted">{k.by === 'equipa' ? t('Perguntámos:') : t('Respondeu:')} {k.text}</Text>)}
    <Text kind="muted">{t('De')} <Go to={`/administracao?ver=contas&conta=${r.owner.id}`}><strong>{r.owner.name}</strong></Go>{r.by && <> · {t('denunciado por {name}', { name: r.by.name })}</>}{r.outside && <> · {t('denunciado por {name}', { name: r.outside.name ?? t('alguém anónimo') })} ({t('sem conta')}{r.outside.email && <>, <a href={`mailto:${r.outside.email}`}>{r.outside.email}</a></>})</>}</Text>
    {joined.length > 0 && <ul>{joined.map((k) => <Row key={k.id} flat title={`${reason(k.reason)}${k.note ? `: ${k.note}` : ''}`} sub={`${kindOf(k.what)} · ${k.by?.name ?? t('Detetado automaticamente')} · ${ago(k.at)}`}>{open && <Button small disabled={split.isPending} onClick={() => split.mutate({ id: k.id, split: true })}>{t('Separar')}</Button>}</Row>)}</ul>}
    {twins.length > 0 && <Text kind="muted">{t('Há {n} sobre a mesma coisa. Podes juntá-las nas opções.', { n: plural(twins.length, 'outra denúncia', 'outras denúncias') })}</Text>}
    <Line gap={8} wrap>{open && <Button variant="primary" onClick={() => decide(r)}>{t('Decidir')}</Button>}{r.what === 'mensagem' ? open && <Button disabled={look.isPending} onClick={because(t('Ver o que foi dito à volta?'), (why) => look.mutate({ id: r.id, why }), { text: t('São conversas privadas. Só se abre o mínimo, e fica escrito quem abriu e porquê.') })}>{t('Ver à volta')}</Button> : r.href && <GoButton to={r.href}>{t('Ver no sítio')}</GoButton>}<CaseMenu r={r} others={others} /></Line>
  </Stack></Pad></Card>;
}
/** Tudo o que se faz a um caso além de o decidir. Cada passo fica no registo, com quem o deu. */
function CaseMenu({ r, others }: { r: Case; others: Case[] }) {
  const me = useMe(), set = useDo('setCase', { ok: t('Feito.') }), query = useDo('askReporter', { ok: t('Pergunta enviada.') }), review = useDo('reviewCase', { ok: t('Voltou à fila, para outra pessoa decidir.') }), restore = useDo('restoreCase', { ok: t('Restaurado. Avisámos a pessoa.'), also: ['posts', 'people'] }), keep = useDo('saveProof', { ok: t('Ficou guardado durante seis meses.') }), sum = useDo('sumUp', { done: (o) => void ask({ title: t('Resumo do caso'), text: o.text, yes: t('Já li') }) });
  const open = r.state === 'aberta', mine = r.on?.id === me.id, near = others.filter((k) => k.id !== r.id && (k.target === r.target || k.owner.id === r.owner.id));
  return <Menu label={t('Opções do caso')} items={() => [open && { label: mine ? t('Largar o caso') : t('Ficar com o caso'), on: mine, run: () => set.mutate({ id: r.id, take: !mine }) }, open && { label: t('Passar a alguém'), run: () => pickStaff(t('Passar o caso'), (to) => set.mutate({ id: r.id, to })) },
    ...(open ? LEVELS.map((name, i) => ({ label: t('Gravidade {n}', { n: t(name) }), on: r.level === i + 1, run: () => set.mutate({ id: r.id, level: i + 1 }) })) : []), open && { label: t('Dar 24 horas de prazo'), run: () => set.mutate({ id: r.id, due: 24 }) },
    open && !r.up && { label: t('Passar para a administração'), run: () => set.mutate({ id: r.id, up: true }) }, open && r.up && me.role === 'admin' && { label: t('Devolver à moderação'), run: () => set.mutate({ id: r.id, up: false }) },
    open && near.length > 0 && { label: t('Juntar a outro caso'), note: t('Levam a mesma decisão'), run: () => show((close) => <Dialog title={t('Juntar a que caso?')} onClose={close}><ul>{near.map((k) => <Row key={k.id} flat title={`${reason(k.reason)} · ${kindOf(k.what)}`} sub={`${k.proof} · ${ago(k.at)}`} onClick={() => { close(); set.mutate({ id: r.id, join: k.id }); }} />)}</ul></Dialog>) },
    open && r.by && { label: t('Pedir mais informação'), note: t('A quem denunciou'), run: because(t('O que precisas de saber?'), (text) => query.mutate({ id: r.id, text }), { label: t('Pergunta') }) }, { label: t('Guardar como prova'), note: t('Antes que desapareça'), run: because(t('Guardar como prova?'), (why) => keep.mutate({ what: r.what, target: r.target, why }), { text: t('Fica guardado seis meses, mesmo que a pessoa o apague.') }) },
    open && r.what !== 'mensagem' && r.reason !== 'menores' && { label: t('Resumir com IA'), note: t('Só se o Largo tiver essa ajuda ligada'), run: () => sum.mutate({ id: r.id }) },
    !open && { label: t('Pedir segunda revisão'), note: t('Outra pessoa volta a decidir'), run: because(t('Porque deve ser visto outra vez?'), (why) => review.mutate({ id: r.id, why })) }, !open && r.decision !== 'nada' && r.decision !== 'avisar' && { label: t('Restaurar'), note: t('Desfaz a decisão e avisa a pessoa'), run: because(t('Porque voltamos atrás?'), (why) => restore.mutate({ id: r.id, why })) },
    r.log.length > 0 && { label: t('Ver o registo'), run: () => show((close) => <Dialog title={t('Registo do caso')} onClose={close}><ul>{r.log.map((l, i) => <Row key={i} flat title={l.what} sub={`${l.who.name} · ${ago(l.at)}`} />)}</ul></Dialog>) }]} />;
}

// ---------- recursos ----------
type Appeal = Out<'getAppeals'>[number];
function Answer({ a, onClose }: { a: Appeal; onClose: () => void }) {
  const go = useDo('answerAppeal', { ok: t('Resposta enviada.'), also: ['posts', 'people'], done: onClose }), [v, setV] = useState<'manter' | 'anular' | 'avisar' | 'limitar' | 'suspender1' | 'suspender3' | 'suspender7'>('manter'), [text, setText] = useState(''), softer = (['avisar', 'limitar', 'suspender1', 'suspender3', 'suspender7'] as const).filter((k) => a.did && DECIDE.indexOf(k) < DECIDE.indexOf(a.did));
  return <Dialog title={t('Responder ao recurso')} onClose={onClose} foot={<Button variant="primary" disabled={go.isPending || text.trim().length < 5} onClick={() => go.mutate({ id: a.id, on: v !== 'manter', answer: text.trim(), ...(v !== 'manter' && v !== 'anular' && { instead: v }) })}>{t('Enviar resposta')}</Button>}><Stack><Select label={t('Decisão')} value={v} onChange={setV} options={[['manter', t('Manter a decisão')], ['anular', t('Anular e repor tudo')], ...softer.map((k) => [k, t('Trocar por: {what}', { what: t(DECIDED[k]).toLowerCase() })] as [typeof k, string])]} /><Area label={t('Resposta')} hint={t('A pessoa vai ler isto.')} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} /></Stack></Dialog>;
}
export function Appeals() {
  const me = useMe(), { data, error } = useGet('getAppeals'), set = useDo('setAppeal', { ok: t('Feito.') }); if (error) return <Failed error={error} />; if (!data) return <RowsSkeleton />;
  return data.length ? <>{data.map((a) => <Card key={a.id}><ul><PersonRow who={a.person} why={t('Recorreu {when}', { when: ago(a.at) })}>{a.on ? <Tag>{a.on.id === me.id ? t('É teu') : t('Com {name}', { name: a.on.name })}</Tag> : <span />}</PersonRow></ul><Pad><Stack>
    <div className="af-two"><div className="af-side"><Text kind="small">{t('O que se decidiu')}</Text><Text kind="strong">{t(a.decision)}</Text><Text>{a.why}</Text><Text kind="muted">{[a.by?.name, a.decided && ago(a.decided), reason(a.reason)].filter(Boolean).join(' · ')}</Text></div><div className="af-side"><Text kind="small">{t('O que estava em causa')}</Text><Text>{a.proof}</Text></div></div>
    <Text kind="small">{t('O que a pessoa diz')}</Text><Text>{a.text}</Text>{a.talk.map((k, i) => <Text key={i} kind="muted">{k.by === 'equipa' ? t('Perguntámos:') : t('Respondeu:')} {k.text}</Text>)}
    {a.mine ? <Text kind="muted">{t('Foste tu que decidiste. Outra pessoa tem de analisar.')}</Text> : <Line gap={8} wrap><Button variant="primary" onClick={() => show((close) => <Answer a={a} onClose={close} />)}>{t('Responder')}</Button><Button disabled={set.isPending} onClick={() => set.mutate({ id: a.id, take: a.on?.id !== me.id })}>{a.on?.id === me.id ? t('Largar') : t('Ficar com isto')}</Button><Button onClick={because(t('O que precisas de esclarecer?'), (v) => set.mutate({ id: a.id, ask: v }), { label: t('Pergunta') })}>{t('Pedir esclarecimento')}</Button></Line>}
  </Stack></Pad></Card>)}</> : <None text={t('Sem recursos')} />;
}

/** Contas de quem morreu, e quem diz que foi engano. */
export function Memorials() {
  const { data } = useGet('getMemorials'), go = useDo('decideMemorial', { ok: t('Decisão registada.'), also: ['people'] }), say = (m: NonNullable<typeof data>[number], on: boolean) => async () => { const answer = await ask({ title: on ? m.kind === 'engano' ? t('Devolver a conta?') : t('Pôr a conta em memória?') : t('Recusar o pedido?'), text: on && m.kind === 'memoria' && m.then === 'apagar' ? t('A pessoa pediu que a conta fosse apagada. Não dá para desfazer.') : undefined, field: { label: t('Resposta'), long: true, max: 500, min: 5 }, danger: on && m.kind === 'memoria' }); if (answer) go.mutate({ id: m.id, on, answer }); };
  return data && !data.length ? <None text={t('Não há pedidos')} /> : data?.map((m) => <Card key={m.id}><ul><PersonRow who={m.person} why={m.kind === 'engano' ? t('Diz que a conta está em memória por engano') : t('Última visita: {when}', { when: ago(m.seen) })}><Tag blue={m.kind === 'engano'}>{m.kind === 'engano' ? t('Engano') : t('Em memória')}</Tag></PersonRow></ul><Pad><Stack><Text>{m.note}</Text>{m.kind === 'memoria' && <Text kind="muted">{t('Pedido de {name}', { name: m.by.name })}{m.trusted && ` · ${t('é o contacto de confiança')}`}{` · ${ago(m.at)}`}</Text>}{m.back && <Text kind="strong">{t('A pessoa usou a conta depois do pedido. Não a ponhas em memória.')}</Text>}{m.mine ? <Text kind="muted">{t('O pedido é teu. Outra pessoa da equipa tem de decidir.')}</Text> : <Line gap={8}><Button variant="primary" disabled={m.back || go.isPending} onClick={say(m, true)}>{m.kind === 'engano' ? t('Devolver a conta') : t('Pôr em memória')}</Button><Button disabled={go.isPending} onClick={say(m, false)}>{t('Recusar')}</Button></Line>}</Stack></Pad></Card>);
}
export function Suspects() { const { data } = useGet('getSuspects'); return data && !data.length ? <None text={t('Nenhuma conta suspeita')} /> : <Card><ul>{data?.map((k) => <PersonRow key={k.person.id} who={k.person} why={k.why.join(' · ')}><Tag>{t('{n} sinais', { n: k.why.length })}</Tag><GoButton small to={`/administracao?ver=contas&conta=${k.person.id}`}>{t('Abrir ficha')}</GoButton></PersonRow>)}</ul></Card>; }
