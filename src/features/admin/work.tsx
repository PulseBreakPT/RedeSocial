// O trabalho da equipa: tarefas, alertas, pedidos de ajuda, recuperação, privacidade, incidentes e investigações, todos na mesma forma.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRightLeft, CircleCheck, Plus } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { PHASES, TOPICS, WORK, type Phase, type WorkKind } from '../../../core/lista';
import type { In, Out } from '../../api/backend';
import { q as query, useDo, useGet, useGetIf, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { ago, count, fullDate, plural } from '../../lib/util';
import { useView } from '../../lib/view';
import { ask } from '../../ui/ask';
import { Area, Avatar, Button, Empty, Field, Go } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Chips, Line, Menu, Row, SearchField, Select, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { because, LEVELS } from './cases';
import { Inside, list, Panel, Part } from './kit';
import { pickStaff } from './staff';

type Show = In<'getWork'>['show']; type Card = Out<'getWork'>['items'][number]; type Item = Out<'getWorkItem'>; type Open = In<'openWork'>['kind']; type Act = In<'actWork'>['do'];
const SHOW: Record<Show, string> = { abertos: 'Por tratar', meus: 'Comigo', livres: 'Sem ninguém', atrasados: 'Fora do prazo', adiados: 'Para depois', fechados: 'Fechados' };
const SAY: Record<WorkKind, { title: string; sub: string; add?: string; none: string }> = {
  tarefa: { title: 'Tarefas e turnos', sub: 'O que há para fazer, com quem e até quando.', add: 'Nova tarefa', none: 'Está tudo feito' },
  alerta: { title: 'Alertas', sub: 'O Largo avisa sozinho quando alguma coisa foge ao normal. Os que se repetem juntam-se num só.', none: 'Está tudo calmo' },
  apoio: { title: 'Pedidos de ajuda', sub: 'Quem precisa de uma mão. A pessoa só lê as respostas, nunca as notas.', add: 'Abrir pedido', none: 'Ninguém está à espera' },
  recuperacao: { title: 'Verificação e recuperação', sub: 'Contas perdidas ou invadidas e dúvidas sobre quem é quem. Nunca peças palavras-passe nem documentos.', add: 'Abrir pedido', none: 'Ninguém está à espera' },
  privacidade: { title: 'Pedidos de privacidade', sub: 'A lei dá um mês para responder. Primeiro confirma-se quem pede, depois aprova-se.', add: 'Registar pedido', none: 'Não há pedidos à espera' },
  incidente: { title: 'Incidentes', sub: 'Quando alguma coisa falha: o que é, quem é afetado e em que ponto está.', add: 'Abrir incidente', none: 'Tudo a funcionar' },
  investigacao: { title: 'Investigações', sub: 'Várias contas vistas em conjunto. Os sinais ajudam a olhar, não provam nada.', add: 'Nova investigação', none: 'Não há investigações abertas' },
};
const STATE = { aberto: 'Por tratar', espera: 'À espera de resposta', resolvido: 'Resolvido', recusado: 'Recusado' } as const;
const topic = (kind: WorkKind, k?: string) => (k ? t((TOPICS as Record<string, Record<string, string>>)[kind]?.[k] ?? '') : '');

const Marks = ({ w }: { w: Card }) => <>{w.level === 3 && <Tag blue>{t('Prioridade {n}', { n: t('alta') })}</Tag>}{w.late && <Tag blue>{t('Fora do prazo')}</Tag>}{w.news && <Tag blue>{t('Há resposta')}</Tag>}{w.up && <Tag>{t('Na administração')}</Tag>}{w.phase && w.phase !== 'resolvido' && <Tag>{t(PHASES[w.phase])}</Tag>}{w.state === 'espera' && !w.news && <Tag>{t(STATE.espera)}</Tag>}{w.n > 1 && <Tag>{t('{n} vezes', { n: w.n })}</Tag>}{w.parts > 0 && <Tag>{t('{n} juntos', { n: w.parts })}</Tag>}</>;

export function WorkBoard({ kind, bare }: { kind: WorkKind; /** Dentro de outra secção, sem passagem de turno. */ bare?: boolean }) {
  const me = useMe(), say = SAY[kind], [only, setOnly] = useState<Show>('abertos'), [q, setQ] = useState(''), text = useDeferredValue(q.trim()), [take, setTake] = useState(30), [open, setOpen] = useView<string>('item', ''), { data: d, error } = useQuery({ ...query('getWork', { kind, show: only, q: text, take }), placeholderData: keepPreviousData }); if (error && !d) return <Failed error={error} />;
  return <Panel title={t(say.title)} sub={t(say.sub)} action={<Line gap={8} wrap>{kind === 'tarefa' && !bare && <Button small icon={ArrowRightLeft} onClick={() => show((close) => <Shift onClose={close} />)}>{t('Passar o turno')}</Button>}{say.add && <Button small variant="primary" icon={Plus} onClick={() => openWork(kind as Open)}>{t(say.add)}</Button>}</Line>}>
    {d && (d.total > 6 || q) && <SearchField label={t('Procurar')} value={q} maxLength={80} onChange={setQ} />}
    <Chips row label={t('Quais')} value={only} onChange={(v) => { setOnly(v); setTake(30); }} options={(Object.keys(SHOW) as Show[]).filter((k) => k === 'abertos' || k === only || d?.counts[k]).map((k) => [k, `${t(SHOW[k])}${d ? ` · ${count(d.counts[k])}` : ''}`])} />
    {!d ? <RowsSkeleton /> : d.items.length ? <ul className={list}>{d.items.map((w) => <Row key={w.id} onClick={() => setOpen(w.id)} label={w.title} {...(w.who && { lead: <Avatar who={w.who} size={40} /> })} title={w.title} sub={[w.who?.name, w.text && w.text.slice(0, 110), w.on ? w.on.id === me.id ? t('contigo') : t('com {name}', { name: w.on.name }) : only !== 'fechados' && t('sem ninguém'), ago(w.last)].filter(Boolean).join(' · ')}><Marks w={w} />{!w.on && only !== 'fechados' && <Take id={w.id} />}</Row>)}</ul> : <Empty icon={CircleCheck} title={q ? t('Não encontrámos nada') : t(only === 'abertos' ? say.none : 'Não há nada aqui')} />}
    {d && d.total > d.items.length && <Button full onClick={() => setTake(take + 50)}>{t('Mostrar mais')}</Button>}
    {open && <Sheet id={open} onClose={() => setOpen('')} />}
  </Panel>;
}
const Take = ({ id }: { id: string }) => { const go = useDo('actWork'); return <Button small disabled={go.isPending} onClick={() => go.mutate({ id, do: 'assumir' })}>{t('Ficar com isto')}</Button>; };

const hours = (title: string, run: (n: number) => void) => () => show((close) => <Dialog title={title} onClose={close}><ul>{([[1, '1 hora'], [4, '4 horas'], [24, '1 dia'], [72, '3 dias'], [168, '1 semana'], [720, '1 mês']] as const).map(([n, name]) => <Row key={n} flat title={t(name)} onClick={() => { close(); run(n); }} />)}</ul></Dialog>);
function Join({ w, onPick, onClose }: { w: Item; onPick: (id: string) => void; onClose: () => void }) { const { data } = useGet('getWork', { kind: w.kind, show: 'abertos', q: '', take: 100 }), l = data?.items.filter((k) => k.id !== w.id); return <Dialog title={t('Juntar a qual?')} onClose={onClose}>{!l ? <RowsSkeleton /> : l.length ? <ul>{l.map((k) => <Row key={k.id} flat title={k.title} sub={ago(k.at)} onClick={() => { onClose(); onPick(k.id); }} />)}</ul> : <Text kind="muted">{t('Não há mais nada do mesmo tipo.')}</Text>}</Dialog>; }

function Sheet({ id, onClose }: { id: string; onClose: () => void }) {
  const me = useMe(), { data: w, error } = useGet('getWorkItem', { id }), go = useDo('actWork', { also: ['me', 'people'] }), [text, setText] = useState(''), say = useDo('actWork', { done: () => setText('') });
  if (error) return <Dialog title={t('Trabalho')} onClose={onClose}><Text>{error.message}</Text></Dialog>; if (!w) return <Dialog wide title={t('Trabalho')} onClose={onClose}><RowsSkeleton /></Dialog>;
  const act = (d: Act, more: Partial<In<'actWork'>> = {}) => go.mutate({ id, do: d, ...more }), open = w.state === 'aberto' || w.state === 'espera', mine = w.on?.id === me.id, talks = !!(w.who || w.outside) && w.kind !== 'investigacao' && w.kind !== 'alerta', checks = w.kind === 'privacidade' || w.kind === 'recuperacao', v = text.trim(), can = (p: string) => !!me.can?.includes(p as never);
  const close = (d: 'resolver' | 'recusar' | 'falso', title: string) => because(title, (x) => act(d, { text: x }), { label: talks ? t('O que dizes à pessoa') : t('O que se fez'), max: 1000, ...(w.kind === 'tarefa' && { min: 0 }) });
  return <Dialog wide title={t(WORK[w.kind])} onClose={onClose}><Inside><Stack gap={18}>
    <div><h3 className="au-name">{w.title}</h3><Text kind="muted">{[topic(w.kind, w.topic) !== w.title && topic(w.kind, w.topic), open ? w.due && t('até {when}', { when: fullDate(w.due) }) : t(STATE[w.state]), t('aberto {when}', { when: ago(w.at) }), w.by && t('por {name}', { name: w.by.name })].filter(Boolean).join(' · ')}</Text></div>
    <Line gap={6} wrap><Marks w={w} /><Tag>{w.on ? mine ? t('É teu') : t('Com {name}', { name: w.on.name }) : t('Sem ninguém')}</Tag>{w.service && <Tag>{w.service}</Tag>}{w.checked && <Tag icon={CircleCheck}>{t('Identidade confirmada por {name}', { name: w.checked })}</Tag>}{w.ok && <Tag icon={CircleCheck}>{t('Aprovado por {name}', { name: w.ok })}</Tag>}</Line>
    {w.text && <Text>{w.text}</Text>}{w.impact && <Text><strong>{t('Impacto:')}</strong> {w.impact}</Text>}
    {w.outside && <Text kind="muted">{t('Pedido feito sem entrar na conta.')} {w.outside.handle && `@${w.outside.handle}`} {w.outside.email}</Text>}
    <Line gap={8} wrap>
      {open ? <>{!mine && <Button small variant="primary" disabled={go.isPending} onClick={() => act('assumir')}>{t('Ficar com isto')}</Button>}{checks && !w.checked && <Button small onClick={because(t('Como confirmaste quem é?'), (x) => act('confirmar', { text: x }), { text: t('Pergunta por coisas que só a pessoa sabe. Não guardes documentos.') })}>{t('Confirmar identidade')}</Button>}{checks && w.checked && !w.ok && <Button small disabled={go.isPending} onClick={() => act('aprovar')}>{t('Aprovar')}</Button>}
        {checks && w.ok && w.who && <Button small onClick={async () => { const erase = w.topic === 'eliminacao'; if (await ask({ title: erase ? t('Apagar a conta de {name}?', { name: w.who!.name }) : w.kind === 'recuperacao' ? t('Terminar todas as sessões?') : t('Executar o pedido?'), text: erase ? t('Sai tudo o que é desta pessoa. Não dá para desfazer.') : undefined, danger: erase }) !== false) act('executar'); }}>{t('Executar')}</Button>}
        <Button small variant={mine ? 'primary' : 'secondary'} onClick={w.kind === 'tarefa' ? () => act('resolver') : close('resolver', t('Resolver'))}>{w.kind === 'tarefa' ? t('Concluir') : t('Resolver')}</Button>{talks && <Button small onClick={close('recusar', t('Recusar o pedido?'))}>{t('Recusar')}</Button>}{(w.kind === 'alerta' || w.kind === 'investigacao') && <Button small onClick={close('falso', t('Foi falso alarme?'))}>{t('Falso alarme')}</Button>}</>
      : <><Button small onClick={() => act('reabrir')}>{t('Reabrir')}</Button>{w.kind === 'incidente' && <Button small variant={w.report ? 'secondary' : 'primary'} onClick={because(t('Relatório do incidente'), (x) => act('relatorio', { text: x }), { label: t('O que falhou, porquê e o que se muda'), min: 20, max: 3000, ...(w.report && { value: w.report }) })}>{w.report ? t('Mudar o relatório') : t('Escrever o relatório')}</Button>}</>}
      <Menu label={t('Mais opções')} items={() => [open && mine && { label: t('Largar'), run: () => act('largar') }, open && { label: t('Passar a alguém'), run: () => pickStaff(t('Passar a quem?'), (to) => act('passar', { to }), w.on?.id) }, open && !w.up && { label: t('Pedir ajuda à administração'), run: because(t('Porque precisas da administração?'), (x) => act('escalar', { text: x })) }, open && { label: t('Deixar para depois'), run: hours(t('Volta daqui a quanto tempo?'), (n) => act('adiar', { hours: n })) }, w.kind === 'alerta' && { label: t('Silenciar os iguais'), run: hours(t('Silenciar durante quanto tempo?'), (n) => act('silenciar', { hours: n })) },
        ...(open ? LEVELS.map((name, i) => ({ label: t('Prioridade {n}', { n: t(name) }), on: w.level === i + 1, run: () => act('prioridade', { level: i + 1 }) })) : []), open && { label: t('Mudar o prazo'), run: hours(t('Quanto tempo ainda?'), (n) => act('prazo', { hours: n })) }, open && { label: t('Juntar a outro'), run: () => show((c) => <Join w={w} onPick={(to) => act('juntar', { to })} onClose={c} />) },
        ...(open && w.kind === 'incidente' ? [{ label: t('Dizer quem é afetado'), run: because(t('Quem é afetado, e como?'), (x) => act('impacto', { text: x }), { max: 1000 }) }, can('comunicar') && { label: t('Avisar toda a gente'), run: because(t('Aviso no topo de todas as páginas'), (x) => act('avisar', { text: x }), { label: t('O que dizes'), max: 200, text: t('Fica à vista um dia. Podes tirá-lo antes, em Avisos e pausas.') }) }] : [])]} /></Line>
    {open && w.kind === 'incidente' && <Chips label={t('Em que ponto está')} value={w.phase} onChange={(p: Phase) => act('fase', { phase: p })} options={(['investigar', 'identificado', 'vigiar'] as const).map((k) => [k, t(PHASES[k])])} />}
    {w.report && <Part title={t('Relatório')}><p className="au-grow">{w.report}</p></Part>}
    {w.links.length > 0 && <Part title={t('A que diz respeito')}><Line gap={8} wrap>{w.links.map((l) => <Go key={l.id} to={l.to} className="al-link">{l.name}</Go>)}</Line></Part>}
    {w.joined.length > 0 && <Part title={t('Juntos a este')}><ul>{w.joined.map((k) => <Row key={k.id} flat title={k.title} sub={ago(k.at)}><Button small onClick={() => go.mutate({ id: k.id, do: 'separar' })}>{t('Separar')}</Button></Row>)}</ul></Part>}
    <Part title={t('O que se passou')}>{w.log.length ? <ol className="af-log">{w.log.map((l, i) => <li key={i} className={l.open ? 'af-said' : undefined}>{l.text && <p className="au-grow">{l.text}</p>}<Text kind="small">{[l.what, l.who?.name ?? t('O Largo'), ago(l.at), l.open && t('a pessoa lê')].filter(Boolean).join(' · ')}</Text></li>)}</ol> : <Text kind="muted">{t('Ainda ninguém mexeu nisto.')}</Text>}</Part>
    <Stack gap={10}><Area label={talks && open ? t('Resposta ou nota') : t('Nota')} hint={talks && open ? t('A nota fica só para a equipa. A resposta e a pergunta seguem para a pessoa.') : t('Só a equipa vê.')} value={text} maxLength={3000} onChange={(e) => setText(e.target.value)} />{v.length > 2 && <Line gap={8} wrap>{talks && open && <><Button small variant="primary" disabled={say.isPending} onClick={() => say.mutate({ id, do: 'responder', text: v })}>{t('Responder')}</Button><Button small disabled={say.isPending} onClick={() => say.mutate({ id, do: 'perguntar', text: v })}>{t('Perguntar e esperar')}</Button></>}<Button small disabled={say.isPending} onClick={() => say.mutate({ id, do: 'nota', text: v })}>{t('Guardar como nota')}</Button></Line>}</Stack>
  </Stack></Inside></Dialog>;
}

export const openWork = (kind: Open, about?: { who?: string; name?: string; links?: string[]; title?: string }) => show((close) => <New kind={kind} about={about} onClose={close} />);
function New({ kind, about, onClose }: { kind: Open; about: { who?: string; name?: string; links?: string[]; title?: string } | undefined; onClose: () => void }) {
  const topics = Object.entries((TOPICS as Record<string, Record<string, string>>)[kind] ?? {}), [topicKey, setTopic] = useState(topics[0]?.[0] ?? ''), [title, setTitle] = useState(about?.title ?? ''), [text, setText] = useState(''), [level, setLevel] = useState<'1' | '2' | '3'>('2'), [time, setTime] = useState(''), [on, setOn] = useState(''), [service, setService] = useState(''), [who, setWho] = useState(about?.who ? { id: about.who, name: about.name ?? '' } : undefined), [q, setQ] = useState(''), seek = useDeferredValue(q.trim()), people = useGetIf(!who && seek.length > 1 && kind !== 'tarefa' && kind !== 'incidente', 'getAccounts', { q: seek, show: 'todas', sort: 'vistas', take: 5 }).data, crew = useGet('getCrew').data?.people, go = useDo('openWork', { ok: t('Ficou aberto.'), done: onClose });
  const name = topics.length ? t(topics.find(([k]) => k === topicKey)![1]) : title.trim();
  return <Dialog title={t(SAY[kind].add ?? 'Nova tarefa')} onClose={onClose} foot={<Button variant="primary" disabled={go.isPending || name.length < 3} onClick={() => go.mutate({ kind, title: name, text: text.trim(), level: Number(level), ...(topicKey && { topic: topicKey }), ...(time && { hours: Number(time) }), ...(on && { on }), ...(who && { who: who.id }), ...(about?.links && { links: about.links }), ...(service && { service }) })}>{t('Abrir')}</Button>}><Stack>
    {topics.length ? <Select label={t('Assunto')} value={topicKey} onChange={setTopic} options={topics.map(([k, n]) => [k, t(n)])} /> : <Field label={t('Título')} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />}
    <Area label={t('O que se passa')} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
    {kind === 'incidente' && <Field label={t('O que falha')} hint={t('Por exemplo: fotografias, mensagens, entrada')} value={service} maxLength={60} onChange={(e) => setService(e.target.value)} />}
    {who ? <Row flat title={who.name} sub={t('A quem diz respeito')}>{!about?.who && <Button small onClick={() => setWho(undefined)}>{t('Tirar')}</Button>}</Row> : kind !== 'tarefa' && kind !== 'incidente' && <><SearchField label={t('A quem diz respeito, se for alguém')} value={q} maxLength={60} onChange={setQ} />{!!people?.items.length && <ul>{people.items.map((u) => <Row key={u.person.id} flat lead={<Avatar who={u.person} size={34} />} title={u.person.name} sub={`@${u.person.handle}`} onClick={() => setWho({ id: u.person.id, name: u.person.name })} />)}</ul>}</>}
    <Select label={t('Prioridade')} value={level} onChange={setLevel} options={LEVELS.map((n, i) => [String(i + 1) as '1', t(n)])} /><Select label={t('Prazo')} value={time} onChange={setTime} options={[['', t('O habitual')], ['4', t('4 horas')], ['24', t('1 dia')], ['72', t('3 dias')], ['168', t('1 semana')], ['720', t('1 mês')]]} />
    {!!crew?.length && <Select label={t('Com quem fica')} value={on} onChange={setOn} options={[['', t('Quem pegar')], ...crew.filter((p) => !p.off).map((p) => [p.person.id, p.me ? t('Comigo') : p.person.name] as [string, string])]} />}
  </Stack></Dialog>;
}
function Shift({ onClose }: { onClose: () => void }) {
  const [note, setNote] = useState(''), [to, setTo] = useState(''), crew = useGet('getCrew').data?.people, me = crew?.find((p) => p.me), go = useDo('handShift', { ok: t('Turno passado. Bom descanso.'), done: onClose });
  return <Dialog title={t('Passar o turno')} onClose={onClose} foot={<Button variant="primary" disabled={go.isPending || note.trim().length < 3} onClick={() => go.mutate({ note: note.trim(), ...(to && { to }) })}>{t('Passar o turno')}</Button>}><Stack>{me && <Text>{t('Tens {n} em mãos.', { n: plural(me.cases + me.work, 'coisa', 'coisas') })}</Text>}<Area label={t('O que deves deixar dito')} hint={t('O que ficou a meio, o que é preciso vigiar, quem está à espera.')} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /><Select label={t('A quem passas o que tens em mãos')} value={to} onChange={setTo} options={[['', t('Fica comigo')], ...(crew ?? []).filter((p) => !p.me && !p.off).map((p) => [p.person.id, p.person.name] as [string, string])]} /></Stack></Dialog>;
}
