// O dia a dia da equipa: o que vai sair, o que pediu para vigiar, quem chegou, o que anotou, a pausa e as páginas ao lado.
import { BellRing, CalendarClock, CalendarDays, Check, ChevronLeft, ChevronRight, MessageCircle, NotebookPen, Plus, Repeat, ScrollText, Trash2, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Group, Person, Recur } from '../../../core/types';
import type { Out } from '../../api/backend';
import { useDo, useGet } from '../../api/queries';
import { openComposer } from '../../layout/composer-state';
import { locale, t } from '../../lib/i18n';
import { ago, clock, fullDate, plural, sameDay, toLocal } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Area, Avatar, Button, Card, Empty, Go, Heading, Icon, IconButton } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { CheckRow, Line, Menu, Pad, Row, Select, Stack, Tag, Text, Wrong } from '../../ui/kit';
import { show } from '../../ui/modal';
import { RowsSkeleton } from '../../ui/Skeleton';
import { When } from '../../ui/When';
import { INK } from '../ink';
import { Failed } from '../PostList';
import { PersonCheck } from '../pick';
import './gestao.css';
import '../encontro/calendario.css';
import { EVERY } from './ritmo';

type Plan = Out<'getGroupCalendar'>[number];
const start = (d: Date) => { const k = new Date(d); k.setHours(0, 0, 0, 0); return k; }, plus = (d: Date, n: number) => { const k = new Date(d); k.setDate(k.getDate() + n); return k; }, monday = (d: Date) => plus(start(d), -((d.getDay() + 6) % 7));
const upper = (k: string) => k[0]!.toUpperCase() + k.slice(1);

// ---------- calendário ----------
function Move({ p, onClose }: { p: Plan; onClose: () => void }) {
  const [at, setAt] = useState(toLocal(p.at)), go = useDo('planPost', { ok: t('Mudámos a hora.'), also: ['posts'], done: onClose }), ms = new Date(at).getTime();
  return <Dialog title={t('Mudar a hora')} onClose={onClose} foot={<Button variant="primary" disabled={!(ms > Date.now()) || go.isPending} onClick={() => go.mutate({ id: p.id, at: ms })}>{t('Guardar')}</Button>}><Stack><When label={t('Dia e hora')} required min={toLocal(Date.now() + 3e5)} value={at} onChange={setAt} />{!p.mine && <Text kind="small">{t('{name} recebe um aviso com a nova data.', { name: p.who.name })}</Text>}</Stack></Dialog>;
}
function One({ p }: { p: Plan }) {
  const go = useDo('planPost', { also: ['posts'] }), planned = p.kind === 'agendada';
  return <Row lead={<span className="e-cal-hora">{clock(p.at)}</span>} title={p.text} sub={<span className="g-plano">{{ agendada: t('Por sair'), publicada: t('Já saiu'), encontro: t('Encontro') }[p.kind]} · {p.mine ? t('Tu') : p.who.name}{p.every && <Tag icon={Repeat}>{t(EVERY[p.every as Recur])}</Tag>}</span>} {...(!planned && { to: p.kind === 'encontro' ? `/eventos/${p.id}` : `/p/${p.id}` })}>
    {planned && <Menu label={t('Opções de «{name}»', { name: p.text.slice(0, 40) })} items={[{ label: t('Mudar a hora'), icon: CalendarClock, run: () => show((close) => <Move p={p} onClose={close} />) }, { label: t('Tirar do calendário'), note: t('Volta aos rascunhos de quem a escreveu'), icon: X, run: async () => { if (await ask({ title: t('Tirar do calendário?'), text: p.every ? t('Deixa de sair e de se repetir. O texto fica nos rascunhos de quem o escreveu.') : t('Não sai à hora marcada. O texto fica nos rascunhos de quem o escreveu.'), yes: t('Tirar'), bad: true })) go.mutate({ id: p.id, drop: true }); } }]} />}
  </Row>;
}
export function Calendario({ g }: { g: Group }) {
  const { data, error, refetch, isFetching } = useGet('getGroupCalendar', { id: g.id }), [day, setDay] = useState(() => start(new Date())), grid = useRef<HTMLDivElement>(null), focus = useRef(false);
  useLayoutEffect(() => { if (focus.current) { focus.current = false; grid.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus(); } }, [day]);
  if (error) return <Failed error={error} retry={() => void refetch()} busy={isFetching} />; if (!data) return <Card><RowsSkeleton /></Card>;
  const first = monday(new Date(day.getFullYear(), day.getMonth(), 1)), end = new Date(day.getFullYear(), day.getMonth() + 1, 0), weeks = Math.ceil((Math.round((+end - +first) / 864e5) + 1) / 7), at = (d: Date) => data.filter((p) => sameDay(p.at, +d)), list = at(day), next = data.find((p) => p.at >= +plus(day, 1));
  const keys = (e: KeyboardEvent, d: Date) => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!n || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); focus.current = true; setDay(plus(d, n)); }, move = (n: number) => setDay(new Date(day.getFullYear(), day.getMonth() + n, 1));
  const write = <Button small variant="primary" icon={Plus} onClick={() => openComposer('texto', { group: { id: g.id, name: g.name } })}>{t('Agendar')}</Button>;
  return <Card label={t('Calendário da equipa')}><Pad><Line between wrap gap={8}><div aria-live="polite"><Heading>{upper(day.toLocaleDateString(locale, { month: 'long', year: 'numeric' }))}</Heading></div><Line gap={4}><Button small variant="text" onClick={() => setDay(start(new Date()))}>{t('Hoje')}</Button><IconButton label={t('Mês anterior')} icon={ChevronLeft} onClick={() => move(-1)} /><IconButton label={t('Mês seguinte')} icon={ChevronRight} onClick={() => move(1)} />{write}</Line></Line>
    <Text kind="small">{t('O que a equipa tem marcado, os encontros e o que saiu na última semana. Quem é membro não vê isto.')}</Text>
    <div ref={grid} role="grid" aria-label={t('Dias do calendário. Usa as setas para mudar de dia.')} className="e-cal" style={INK}><div role="row">{Array.from({ length: 7 }, (_, i) => plus(first, i)).map((d) => <span key={+d} role="columnheader" aria-label={d.toLocaleDateString(locale, { weekday: 'long' })} className="e-cal-nome">{d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 3)}</span>)}</div>
      {Array.from({ length: weeks }, (_, w) => <div key={w} role="row">{Array.from({ length: 7 }, (_, i) => plus(first, w * 7 + i)).map((d) => { const some = at(d), here = sameDay(+d, +day); return <div key={+d} role="gridcell" aria-selected={here}><button type="button" tabIndex={here ? 0 : -1} aria-pressed={here} aria-current={sameDay(+d, Date.now()) ? 'date' : undefined} data-fora={d.getMonth() !== day.getMonth() || undefined} aria-label={`${d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}, ${some.length ? plural(some.length, 'coisa marcada', 'coisas marcadas') : t('nada marcado')}`} onKeyDown={(e) => keys(e, d)} onClick={() => setDay(d)}><b>{d.getDate()}</b><span className="e-cal-tem" aria-hidden>{some.slice(0, 2).map((p) => <i key={p.id} data-vou={p.kind === 'agendada' || undefined}>{p.text}</i>)}{some.length > 2 && <small>{t('e mais {n}', { n: some.length - 2 })}</small>}</span></button></div>; })}</div>)}</div></Pad>
    <div className="e-cal-dia" style={INK} aria-live="polite"><Pad><Heading small>{upper(day.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }))}</Heading></Pad>
      {list.length ? <ul>{list.map((p) => <One key={p.id} p={p} />)}</ul> : <Empty icon={CalendarDays} title={t('Neste dia não há nada marcado')} action={next && <Button variant="text" onClick={() => setDay(start(new Date(next.at)))}>{t('Ir para {when}', { when: new Date(next.at).toLocaleDateString(locale, { day: 'numeric', month: 'long' }) })}</Button>} />}</div>
  </Card>;
}

// ---------- alertas ----------
export function Alertas({ g, edit }: { g: Group; edit?: (() => void) | undefined }) {
  const { data, error, refetch, isFetching } = useGet('getAlerts', { id: g.id }), clear = useDo('clearAlerts'), on = !!g.watch?.trim() || !!g.combos?.some((r) => r.then === 'avisa');
  if (error) return <Failed error={error} retry={() => void refetch()} busy={isFetching} />; if (!data) return <Card><RowsSkeleton /></Card>;
  const set = edit && <Button small onClick={edit}>{on ? t('Mudar o que se vigia') : t('Escolher expressões')}</Button>;
  return <Card>{data.length ? <><Pad><Heading action={<Button small variant="text" icon={Check} disabled={clear.isPending} onClick={() => clear.mutate({ id: g.id, ids: data.map((a) => a.id) })}>{t('Marcar tudo como visto')}</Button>}>{t('A ver com calma')}</Heading><Text kind="small">{t('Nada disto foi travado, e quem escreveu não sabe que está aqui.')}</Text></Pad><ul>{data.map((a) => <Row key={a.id} lead={<Avatar who={a.who} size={40} />} title={a.text || t('Fotografia ou vídeo')} sub={[a.why, a.who.name, a.comment && t('num comentário'), ago(a.at)].filter(Boolean).join(' · ')} to={a.href}><IconButton label={t('Marcar como visto')} icon={Check} disabled={clear.isPending} onClick={() => clear.mutate({ id: g.id, ids: [a.id] })} /></Row>)}</ul></>
    : <Empty icon={BellRing} title={on ? t('Nada a que prestar atenção') : t('Ainda não há nada a vigiar')} action={set}>{t('Quando alguém usar uma das expressões que escolheste, avisamos a equipa. A publicação sai na mesma.')}</Empty>}</Card>;
}

// ---------- quem chegou ----------
function Greet({ g, people, text: first, quiet, onClose }: { g: Group; people: { person: Person }[]; text: string; quiet: number; onClose: () => void }) {
  const [text, setText] = useState(first || t('Sejam bem-vindos! Digam-nos quem são e o que vos traz cá.')), [off, setOff] = useState<string[]>([]), who = people.map((k) => k.person).filter((k) => !off.includes(k.id)), go = useDo('greet', { ok: t('As boas-vindas já estão na comunidade.'), also: ['posts'], done: onClose });
  return <Dialog title={t('Dar as boas-vindas')} onClose={onClose} foot={<Button variant="primary" disabled={!who.length || !text.trim() || go.isPending} progress={go.isPending || null} onClick={() => go.mutate({ id: g.id, text, who: who.map((k) => k.id) })}>{t('Publicar ({n})', { n: who.length })}</Button>}><Stack>
    <Area label={t('O que lhes dizes')} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
    <Text kind="small">{t('Os nomes vão no fim da publicação, e cada pessoa recebe um aviso.')}{quiet > 0 && ` ${t('Ficam de fora {n}: têm o perfil fechado, são menores ou não querem ser mencionadas.', { n: plural(quiet, 'pessoa', 'pessoas') })}`}</Text>
    <div>{people.map(({ person }) => <PersonCheck key={person.id} who={person} on={!off.includes(person.id)} onChange={(v) => setOff(v ? off.filter((k) => k !== person.id) : [...off, person.id])} />)}</div>
  </Stack></Dialog>;
}
export function Chegadas({ g }: { g: Group }) {
  const { data } = useGet('getArrivals', { id: g.id }); if (!data?.people.length) return null;
  return <Card><Row lead={<Avatar who={data.people[0]!.person} size={40} />} title={plural(data.people.length, 'pessoa chegou e ninguém a recebeu', 'pessoas chegaram e ninguém as recebeu')} sub={data.people.slice(0, 3).map((k) => k.person.name).join(', ')}><Button small variant="primary" onClick={() => show((close) => <Greet g={g} people={data.people} text={data.text} quiet={data.quiet} onClose={close} />)}>{t('Receber')}</Button></Row></Card>;
}

// ---------- anotações ----------
function Notes({ g, who, onClose }: { g: Group; who: Person; onClose: () => void }) {
  const { data, error } = useGet('getMemberNotes', { id: g.id, who: who.id }), [text, setText] = useState(''), add = useDo('addMemberNote', { done: () => setText('') }), drop = useDo('dropMemberNote');
  return <Dialog title={t('Anotações sobre {name}', { name: who.name })} onClose={onClose}><Stack gap={16}>
    <Text kind="muted">{t('Só a equipa desta comunidade as lê. {name} pode pedi-las com os seus dados, por isso escreve factos e não opiniões. Apagam-se ao fim de um ano.', { name: who.name })}</Text>
    <form onSubmit={(e) => { e.preventDefault(); if (text.trim().length > 2) add.mutate({ id: g.id, who: who.id, text: text.trim() }); }}><Stack gap={8}><Area label={t('O que convém a equipa saber')} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /><Line end><Button type="submit" small variant="primary" disabled={text.trim().length < 3 || add.isPending}>{t('Anotar')}</Button></Line></Stack></form>
    {error ? <Wrong>{error.message}</Wrong> : !data ? <RowsSkeleton /> : data.length ? <ul className="g-notas" style={INK}>{data.map((n) => <li key={n.id}><p>{n.text}</p><small>{n.by.name} · {fullDate(n.at)}</small>{n.drop && <IconButton label={t('Apagar anotação')} icon={Trash2} size={18} bad onClick={async () => { if (await ask({ title: t('Apagar esta anotação?'), yes: t('Apagar'), danger: true })) drop.mutate({ note: n.id }); }} />}</li>)}</ul> : <Line gap={8}><Icon as={NotebookPen} size={20} /><Text as="span" kind="muted">{t('Ainda não há anotações.')}</Text></Line>}
  </Stack></Dialog>;
}
export const openNotes = (g: Group, who: Person) => show((close) => <Notes g={g} who={who} onClose={close} />);

// ---------- pausa ----------
function Pause({ g, onClose }: { g: Group; onClose: () => void }) {
  const [why, setWhy] = useState(''), [days, setDays] = useState('7'), go = useDo('pauseGroup', { ok: t('A comunidade está em pausa.'), also: ['posts', 'chats'], done: onClose });
  return <Dialog title={t('Pôr em pausa?')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button variant="primary" disabled={why.trim().length < 3 || go.isPending} onClick={() => go.mutate({ id: g.id, on: true, why: why.trim(), ...(days !== '0' && { days: Number(days) }) })}>{t('Pôr em pausa')}</Button></>}><Stack>
    <Text kind="muted">{t('Toda a gente continua a ler, mas só a equipa publica, comenta e escreve nos canais.')}</Text>
    <Area label={t('O que dizes a quem lá está')} hint={t('Por exemplo: voltamos depois das férias.')} maxLength={200} value={why} onChange={(e) => setWhy(e.target.value)} />
    <Select label={t('Até quando')} value={days} onChange={setDays} options={[['1', t('1 dia')], ['3', t('3 dias')], ['7', t('1 semana')], ['14', t('2 semanas')], ['30', t('1 mês')], ['0', t('Até a retirarmos')]]} />
  </Stack></Dialog>;
}
export const openPause = (g: Group) => show((close) => <Pause g={g} onClose={close} />);

// ---------- páginas ----------
function Pages({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: g } = useGet('getGroup', { id }), { data, error } = useGet('getMyPages', { id }), go = useDo('linkPage'), mine = g?.pages ?? [];
  return <Dialog title={t('Páginas ligadas')} onClose={onClose}><Stack><Text kind="muted">{t('Uma página de artista, clube ou projeto que ande com esta comunidade. Cada uma passa a mostrar a outra. Só dá para ligar páginas que também administras.')}</Text>{error ? <Wrong>{error.message}</Wrong> : !data ? <RowsSkeleton /> : mine.length + data.length ? <div>{[...mine, ...data].map((p) => { const on = mine.some((k) => k.id === p.id); return <CheckRow key={p.id} label={<Line gap={8}><Avatar who={p} size={32} square />{p.name}</Line>} checked={on} onChange={(v) => { if (!go.isPending) go.mutate({ id, page: p.id, on: v }); }} />; })}</div> : <Empty icon={ScrollText} title={t('Não administras nenhuma página')} action={<Go to="/grupos" onClick={onClose}>{t('Ir a Comunidades')}</Go>} />}</Stack></Dialog>;
}
export const openPages = (id: string) => show((close) => <Pages id={id} onClose={close} />);

// ---------- abrandar comentários ----------
const PACE = [[0, 'Sem espera'], [30, '30 segundos'], [60, '1 minuto'], [300, '5 minutos'], [900, '15 minutos'], [3600, '1 hora'], [86400, '1 dia']] as const;
function Pace({ id, now, onClose }: { id: string; now: number; onClose: () => void }) {
  const go = useDo('slowPost', { ok: t('Guardado.'), done: onClose });
  return <Dialog title={t('Abrandar os comentários')} onClose={onClose}><Stack><Text kind="muted">{t('Quanto tempo cada pessoa espera entre um comentário e o seguinte. Quem publicou e a equipa não esperam.')}</Text><ul>{PACE.map(([n, name]) => <Row key={n} flat lead={<Icon as={MessageCircle} />} title={t(name)} onClick={() => (n === now ? onClose() : go.mutate({ id, secs: n }))}>{n === now && <Icon as={Check} />}</Row>)}</ul></Stack></Dialog>;
}
export const openPace = (id: string, now = 0) => show((close) => <Pace id={id} now={now} onClose={close} />);
