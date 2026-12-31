import { When } from '../ui/When';
import { Temas } from '../features/montra/momentos';
import { INK } from '../features/ink';
import { paper } from '../features/paper';
import { FaceRail } from '../features/social';
import { AudioLines, BellOff, BellRing, CalendarPlus, CirclePlay, Flag, Mic, Radio, Share2, Trash2, Users } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { LiveTopic, Room } from '../../core/types';
import { useDo, useGet, useMe } from '../api/queries';
import { call } from '../features/call-state';
import { Ensaio } from '../features/chamada/Ensaio';
import '../features/chamada/direto.css';
import { Aside } from '../features/people';
import { Columns } from '../features/PostList';
import { openReport } from '../features/Report';
import { openShareLink } from '../features/ShareDialog';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { ics } from '../lib/ics';
import { toast } from '../ui/toast';
import { absolute, ago, count, download, firstName, fullDate, minutes, plural, toLocal } from '../lib/util';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Field, Go, Heading, Icon } from '../ui/controls';
import { Segments } from '../ui/Segments';
import { Dialog } from '../ui/Dialog';
import { Faces } from '../ui/Faces';
import { Chips, Menu, Pad, Row, Select, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';

type Kind = 'direto' | 'sala';
export const newLive = (group?: { id: string; name: string }, first?: Kind, named?: string) => show((close) => <Start group={group} first={first} named={named} onClose={close} />);
function Start({ group, first = 'direto', named = '', onClose }: { named?: string | undefined; group?: { id: string; name: string } | undefined; first?: Kind | undefined; onClose: () => void }) {
  const teen=useMe().minor;
  const [kind, setKind] = useState<Kind>(first), [title, setTitle] = useState(named), [who, setWho] = useState<'publico' | 'amigos' | 'grupo'>(group ? 'grupo' : 'amigos'), [mic, setMic] = useState(true), [cam, setCam] = useState(true), film = kind === 'direto';
  return <Dialog quiet title={film ? t('Começar em direto') : t('Abrir uma sala de áudio')} onClose={onClose} foot={<Button variant="primary" icon={kind === 'direto' ? Radio : Mic} onClick={() => { onClose(); call({ kind, title: title.trim(), video: film, mic, cam, audience: who, ...(group && { group: group.id }) }); }}>{film ? t('Começar em direto') : t('Abrir a sala')}</Button>}><Stack><Segments label={t('Tipo')} value={kind} onChange={setKind} options={[['direto', t('Vídeo'), Radio], ['sala', t('Só áudio'), AudioLines]]} /><Ensaio key={kind} video={film} mic={mic} cam={cam} onMic={setMic} onCam={setCam} /><Field label={t('Do que vão falar?')} placeholder={film ? t('Em direto') : t('Sala de conversa')} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />{teen ? <Text>Até aos 18 anos, diretos só para amigos.</Text> : !group && <Select label={t('Quem pode entrar')} value={who} onChange={setWho} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}<Text kind="muted">{[film ? t('Podem ver até 24 pessoas, e convidas até sete para falarem contigo.') : t('Cabem até 60 pessoas. Quem quiser falar pede a palavra.'), group ? t('Avisamos a comunidade.') : t('Avisamos os teus amigos.'), t('Nada fica gravado.')].join(' ')}</Text></Stack></Dialog>;
}
const THEMES: [LiveTopic, string][] = [['conversa', 'Conversa'], ['musica', 'Música'], ['cozinha', 'Cozinha'], ['desporto', 'Desporto'], ['jogos', 'Jogos'], ['passeio', 'Passeios'], ['artes', 'Artes']];
const planLive = () => show((close) => <PlanLive onClose={close} />);
function PlanLive({ onClose }: { onClose: () => void }) {
  const teen=useMe().minor;
  const [title, setTitle] = useState(''), [at, setAt] = useState(''), [who, setWho] = useState<'publico' | 'amigos'>('amigos'), [topic, setTopic] = useState<LiveTopic>('conversa'), go = useDo('planLive', { ok: t('Direto marcado. Damos-te um toque à hora certa.'), done: onClose }), when = at ? +new Date(at) : 0;
  return <Dialog title={t('Marcar um direto')} onClose={onClose} foot={<Button variant="yes" disabled={title.trim().length < 3 || !(when > Date.now()) || go.isPending} onClick={() => go.mutate({ title: title.trim(), at: when, audience: who, topic })}>{t('Marcar')}</Button>}><Stack><Field label={t('Como se vai chamar')} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /><When label={t('Quando')} min={toLocal(Date.now() + 3e5)} max={toLocal(Date.now() + 90 * 864e5)} value={at} onChange={(e) => setAt(e)} /><Select label={t('Tema')} value={topic} onChange={setTopic} options={THEMES.map(([k, n]) => [k, t(n)] as const)} />{teen ? <Text>Até aos 18 anos, diretos só para amigos.</Text> : <Select label={t('Quem pode entrar')} value={who} onChange={setWho} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}</Stack></Dialog>;
}
/** Perto da hora, quanto falta diz mais do que a data. */
export const soon = (at: number, now = Date.now()) => { const m = Math.ceil((at - now) / 6e4); return m > 180 ? undefined : m > 0 ? t('Começa daqui a {time}', { time: minutes(m) }) : m > -60 ? t('Está na hora') : undefined; };
/** O que está marcado para os próximos dias. */
function Planned() {
  const [, tick] = useState(0); useEffect(() => { const k = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(k); }, []);
  const { data } = useGet('getLives'), bell = useDo('mark', { also: ['rooms'] }), drop = useDo('dropLive', { ok: t('Direto desmarcado. Fica para outro dia.') }), [topic, setTopic] = useState<LiveTopic | ''>(''), kinds = THEMES.filter(([k]) => data?.some((l) => l.topic === k)), list = data?.filter((l) => !topic || l.topic === topic);
  // Sem nada marcado, o convite para marcar já está nas maneiras de começar.
  return !data?.length ? null : <Card><Pad><Heading action={<Button small icon={CalendarPlus} onClick={planLive}>{t('Marcar um direto')}</Button>}>{t('Marcados')}</Heading>{kinds.length > 1 && <div style={{ paddingTop: 12 }}><Chips row label={t('Tema')} value={topic} onChange={setTopic} options={[['', t('Todos')], ...kinds.map(([k, n]) => [k, t(n)] as [LiveTopic, string])]} /></div>}</Pad><ul>{list?.map((l) => <Row key={l.id} lead={<Avatar who={l.host} size={48} />} title={l.title} sub={[soon(l.at) ?? fullDate(l.at), l.host.name, l.waiting > 1 && t('{n} à espera', { n: l.waiting })].filter(Boolean).join(', ')}>{l.mine && Math.abs(l.at - Date.now()) < 36e5 ? <Button small variant="primary" onClick={() => call({ kind: 'direto', title: l.title, video: true, audience: l.group ? 'grupo' : l.audience, ...(l.group && { group: l.group.id }) })}>{t('Começar')}</Button> : l.at > Date.now() && !l.mine && <Button small icon={l.remind ? BellOff : BellRing} aria-pressed={l.remind} onClick={() => bell.mutate({ kind: 'direto', target: l.id, on: !l.remind }, { onSuccess: () => toast(l.remind ? t('Combinado, já não te lembramos.') : t('Damos-te um toque quando começar.')) })}>{l.remind ? t('Não lembrar') : t('Lembrar-me')}</Button>}<Menu label={t('Opções de {name}', { name: l.title })} items={[{ label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute('/diretos'), `${l.title}, ${fullDate(l.at)}`) }, { label: t('Pôr no meu calendário'), icon: CalendarPlus, run: () => download('direto.ics', ics({ id: l.id, at: l.at, name: l.title, about: absolute('/diretos') })) }, l.mine ? { label: t('Desmarcar'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Desmarcar este direto?'), text: t('Avisamos quem pediu lembrete.'), yes: t('Desmarcar'), danger: true })) drop.mutate({ id: l.id }); } } : { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', l.host.id, l.host) }]} /></Row>)}</ul></Card>;
}
const WAYS = [['direto', 'Vídeo em direto', 'Até 24 pessoas a ver', Radio], ['sala', 'Sala de áudio', 'Até 60 pessoas à conversa', AudioLines]] as const;
/** «Inês está lá», «Inês e Rui estão lá», «Inês, Rui e mais 2 amigos estão lá». */
const who = (l: string[]) => (l.length === 1 ? t('{name} está lá', { name: l[0]! }) : l.length === 2 ? t('{a} e {b} estão lá', { a: l[0]!, b: l[1]! }) : t('{a}, {b} e mais {n} estão lá', { a: l[0]!, b: l[1]!, n: l.length - 2 }));
/** Um cartaz por direto: a cor e a cara de quem o abriu, do que se fala e quem dos teus lá está. */
const LiveCard = ({ r }: { r: Room }) => {
  const mine = r.members.map((m) => m.person).filter((p) => p.friendship === 'amigo' && p.id !== r.host.id), old = Math.round((Date.now() - r.at) / 6e4);
  return <Go data-inclina to={`/direto/${r.id}`} className={`dr-cartaz ${paper(r.host.tone).paper}`}><span className="dr-dono" aria-hidden><Avatar who={r.host} size={128} /></span>
    <span className="dr-sinais">{r.ended ? <span><Icon as={CirclePlay} size={13} />{t('Repetição, {when}', { when: ago(r.at) })}</span> : <><span className="dr-marca" data-sala={r.kind === 'sala' ? '' : undefined}><Icon as={r.kind === 'sala' ? AudioLines : Radio} size={13} />{r.kind === 'sala' ? t('Sala de áudio') : t('Em direto')}</span><span><Icon as={Users} size={13} />{count(r.members.length)}</span></>}</span>
    <span className="dr-texto"><strong>{r.title}</strong><small>{r.host.name}{!r.ended && old > 0 && `, ${t('há {time}', { time: minutes(old) })}`}</small>{!r.ended && mine.length > 0 && <span className="dr-la"><Faces who={mine} size={24} />{who(mine.map((p) => firstName(p.name)))}</span>}</span></Go>;
};
export default function Live() {
  const { data } = useGet('getRooms'), { data: old } = useGet('getReplays'), { data: people } = useGet('getPeople'), here = people?.filter((p) => p.friendship === 'amigo' && p.online) ?? [];
  const later = paper(0);
  // Primeiro onde está gente tua, depois onde há mais gente.
  const mine = (r: Room) => [r.host, ...r.members.map((m) => m.person)].filter((p) => p.friendship === 'amigo').length, rooms = data && [...data].sort((a, b) => mine(b) - mine(a) || b.members.length - a.members.length);
  return <Page title={t('Diretos')} sub={data?.length ? plural(data.length, 'a acontecer agora', 'a acontecer agora') : t('Vídeo e voz, agora mesmo')} actions={<Button variant="primary" icon={Radio} onClick={() => newLive()}>{t('Começar')}</Button>}><Columns side={<Aside without="contactos" />}>
    {!data ? <RowsSkeleton /> : data.length > 0 && <Card><Pad><Heading>{t('A acontecer agora')}</Heading><div className="dr-cartazes">{rooms!.map((r) => <LiveCard key={r.id} r={r} />)}</div></Pad></Card>}
    <Card><Pad>{data?.length === 0 && <><Heading>{t('Para já, ninguém está em direto')}</Heading><Text kind="muted">{t('Avisamos-te assim que um amigo começar. Ou começa tu:')}</Text></>}</Pad><ul className="x-vias" style={INK}>{WAYS.map(([k, name, sub, As], i) => { const sea = paper(i ? 3 : 1); return <li key={k}><button type="button" onClick={() => newLive(undefined, k)}><i className={sea.paper}><Icon as={As} size={24} /></i><span><b>{t(name)}</b><small>{t(sub)}</small></span></button></li>; })}<li><button type="button" onClick={planLive}><i className={later.paper}><Icon as={CalendarPlus} size={24} /></i><span><b>{t('Marcar para depois')}</b><small>{t('Lembramos quem quiser ver')}</small></span></button></li></ul></Card>
    <FaceRail talk title={t('Quem está por cá')} people={here} />
    <Planned />
    <Temas start={(kind, title) => newLive(undefined, kind, title)} />
    {!!old?.length && <Card><Pad><Heading>{t('Repetições')}</Heading><div className="dr-cartazes">{old.map((r) => <LiveCard key={r.id} r={r} />)}</div></Pad></Card>}
  </Columns></Page>;
}
const Inside = lazy(() => import('../features/chamada/Direto'));
/** A sala só se vai buscar quando se entra numa: quem abre a lista, ou uma comunidade, não a traz. */
export const LiveRoom = () => <Suspense fallback={<Page title={t('Direto')}><RowsSkeleton /></Page>}><Inside /></Suspense>;
