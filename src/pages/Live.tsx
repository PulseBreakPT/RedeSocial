import './palco.css';
import './live.css';
import { When } from '../ui/When';
import { Temas } from '../features/montra/momentos';
import { DeadEnd, Elsewhere } from '../features/society';
import { INK } from '../features/ink';
import { paper } from '../features/paper';
import { FaceRail } from '../features/social';
import * as stylex from '@stylexjs/stylex';
import { AudioLines, Ban, BellOff, BellRing, CalendarPlus, Check, Expand, MessageCircleOff, Share2, ShieldCheck, SlidersHorizontal, CircleHelp, CirclePlay, Disc, Flag, Hand, Heart, Mic, Pencil, Pin, PinOff, Radio, SendHorizontal, Trash2, UserMinus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import type { LiveTopic, Room } from '../../core/types';
import { ROOM_RECORDING_AVAILABLE } from '../../core/recordingPolicy';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { call, joined } from '../features/call-state';
import { CallExtras, Controls, Tile } from '../features/Calls';
import { Aside } from '../features/people';
import { Columns } from '../features/PostList';
import { WaveButton, Waves } from '../features/Waves';
import { openReport } from '../features/Report';
import { Deslizar } from '../features/pecas/Deslizar';
import { openShareLink } from '../features/ShareDialog';
import { onLive } from '../layout/live';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { session, startTape } from '../lib/rtc';
import { ics } from '../lib/ics';
import { download } from '../lib/util';
import { toast } from '../ui/toast';
import { absolute, ago, count, fullDate, plural, toLocal } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Field, Go, GoButton, Heading, Icon, IconButton, inputStyle } from '../ui/controls';
import { Segments } from '../ui/Segments';
import { Dialog } from '../ui/Dialog';
import { Chips, Grid, Line, Menu, Pad, Row, Select, Stack, Tag, Text } from '../ui/kit';
import { Audio, Video } from '../ui/media';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';

const rise = stylex.keyframes({ from: { transform: 'translateY(0)', opacity: 1 }, to: { transform: 'translateY(-220px)', opacity: 0 } });
const s = stylex.create({
  card: { display: 'grid', gap: 12, padding: 24, borderRadius: 16, backgroundColor: { default: c.paper, ':hover': c.hover }, boxShadow: { default: `inset 0 0 0 1px ${c.edge}`, ':hover': c.float }, transitionProperty: 'transform, box-shadow, background-color', transitionDuration: '320ms', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, name: { fontWeight: 700, fontSize: 16 },
  room: { display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1fr) 400px', [bp.compact]: 'minmax(0, 1fr)' }, gap: 16, alignItems: 'start' }, stage: { position: 'relative', overflow: 'hidden', borderRadius: 24, backgroundColor: '#0f1117', color: '#ffffff', padding: { default: 16, [bp.phone]: 8 } }, grid: { display: 'grid', gap: 12, gridAutoRows: { default: 'minmax(280px, 36dvh)', [bp.phone]: 'minmax(200px, 32dvh)' } }, solo: { gridAutoRows: { default: 'min(66dvh, 620px)', [bp.phone]: '52dvh' } }, cols: (n: string) => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }), bar: { position: 'relative', display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 12, paddingTop: 12 }, light: { width: 52, height: 52, borderRadius: '50%', color: '#ffffff', backgroundColor: { default: '#2e323d', ':hover': '#3f4450' } }, heart: { position: 'absolute', right: 28, bottom: 80, color: '#ff7a93', pointerEvents: 'none', animationName: rise, animationDuration: '1.8s', animationFillMode: 'forwards' },
  chat: { display: 'flex', flexDirection: 'column', height: { default: 'min(760px, 78dvh)', [bp.compact]: 400 } }, lines: { flexGrow: 1, minHeight: 0, overflowY: 'auto', display: 'grid', alignContent: 'end', gap: 12, padding: 16 }, line: { display: 'flex', gap: 8, fontSize: 14, lineHeight: 1.4 }, form: { display: 'flex', gap: 8, padding: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.rule },
  pinned: { display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 10, paddingInline: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule, fontSize: 14, lineHeight: 1.4 }, grow: { flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }, asks: { paddingTop: 10, paddingInline: 16 }, mark: { display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 6, fontSize: 12, fontWeight: 600, color: c.link }, over: { color: c.muted },
});
const SLOW = [[0, 'Comentários sem espera'], [5, 'Um a cada 5 segundos'], [15, 'Um a cada 15 segundos'], [30, 'Um a cada 30 segundos'], [60, 'Um por minuto']] as [0 | 5 | 15 | 30 | 60, string][];
type Kind = 'direto' | 'sala';
export const newLive = (group?: { id: string; name: string }, first?: Kind, named?: string) => show((close) => <Start group={group} first={first} named={named} onClose={close} />);
function Start({ group, first = 'direto', named = '', onClose }: { named?: string | undefined; group?: { id: string; name: string } | undefined; first?: Kind | undefined; onClose: () => void }) {
  const teen=useMe().minor;
  const [kind, setKind] = useState<Kind>(first), [title, setTitle] = useState(named), [who, setWho] = useState<'publico' | 'amigos' | 'grupo'>(group ? 'grupo' : 'amigos');
  // Com o dedo desliza-se, para ninguém ir para o ar por engano; com o rato basta um clique.
  const thumb = matchMedia('(pointer: coarse)').matches, begin = () => { onClose(); call({ kind, title: title.trim(), video: kind === 'direto', audience: who, ...(group && { group: group.id }) }); };
  return <Dialog title={t('Começar em direto')} onClose={onClose} foot={thumb ? <Deslizar onDone={begin}>{t('Desliza para começar')}</Deslizar> : <Button variant="primary" icon={kind === 'direto' ? Radio : Mic} onClick={begin}>{t('Começar')}</Button>}><Stack><Segments label={t('Tipo')} value={kind} onChange={setKind} options={[['direto', t('Vídeo'), Radio], ['sala', t('Só áudio'), AudioLines]]} /><Field label={t('Como se vai chamar')} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />{teen ? <Text>Até aos 18 anos, diretos só para amigos.</Text> : !group && <Select label={t('Quem pode entrar')} value={who} onChange={setWho} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}<Text kind="muted">{kind === 'direto' ? t('Podem ver até 24 pessoas, e convidas até sete para falarem contigo.') : t('Cabem até 60 pessoas. Quem quiser falar pede a palavra.')}</Text></Stack></Dialog>;
}
const THEMES: [LiveTopic, string][] = [['conversa', 'Conversa'], ['musica', 'Música'], ['cozinha', 'Cozinha'], ['desporto', 'Desporto'], ['jogos', 'Jogos'], ['passeio', 'Passeios'], ['artes', 'Artes']];
const planLive = () => show((close) => <PlanLive onClose={close} />);
function PlanLive({ onClose }: { onClose: () => void }) {
  const teen=useMe().minor;
  const [title, setTitle] = useState(''), [at, setAt] = useState(''), [who, setWho] = useState<'publico' | 'amigos'>('amigos'), [topic, setTopic] = useState<LiveTopic>('conversa'), go = useDo('planLive', { ok: t('Direto marcado. Damos-te um toque à hora certa.'), done: onClose }), when = at ? +new Date(at) : 0;
  return <Dialog title={t('Marcar um direto')} onClose={onClose} foot={<Button variant="yes" disabled={title.trim().length < 3 || !(when > Date.now()) || go.isPending} onClick={() => go.mutate({ title: title.trim(), at: when, audience: who, topic })}>{t('Marcar')}</Button>}><Stack><Field label={t('Como se vai chamar')} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /><When label={t('Quando')} min={toLocal(Date.now() + 3e5)} max={toLocal(Date.now() + 90 * 864e5)} value={at} onChange={(e) => setAt(e)} /><Select label={t('Tema')} value={topic} onChange={setTopic} options={THEMES.map(([k, n]) => [k, t(n)] as const)} />{teen ? <Text>Até aos 18 anos, diretos só para amigos.</Text> : <Select label={t('Quem pode entrar')} value={who} onChange={setWho} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}</Stack></Dialog>;
}
/** O que está marcado para os próximos dias. */
function Planned() {
  const { data } = useGet('getLives'), bell = useDo('mark', { also: ['rooms'] }), drop = useDo('dropLive', { ok: t('Direto desmarcado. Fica para outro dia.') }), [topic, setTopic] = useState<LiveTopic | ''>(''), kinds = THEMES.filter(([k]) => data?.some((l) => l.topic === k)), list = data?.filter((l) => !topic || l.topic === topic);
  // Sem nada marcado, o convite para marcar já está nas maneiras de começar.
  return !data?.length ? null : <Card><Pad><Heading action={<Button small icon={CalendarPlus} onClick={planLive}>{t('Marcar um direto')}</Button>}>{t('Marcados')}</Heading>{kinds.length > 1 && <div style={{ paddingTop: 12 }}><Chips row label={t('Tema')} value={topic} onChange={setTopic} options={[['', t('Todos')], ...kinds.map(([k, n]) => [k, t(n)] as [LiveTopic, string])]} /></div>}</Pad><ul>{list?.map((l) => <Row key={l.id} lead={<Avatar who={l.host} size={48} />} title={l.title} sub={[fullDate(l.at), l.host.name, l.waiting > 1 && t('{n} à espera', { n: l.waiting })].filter(Boolean).join(', ')}>{l.mine && Math.abs(l.at - Date.now()) < 36e5 ? <Button small variant="primary" onClick={() => call({ kind: 'direto', title: l.title, video: true, audience: l.group ? 'grupo' : l.audience, ...(l.group && { group: l.group.id }) })}>{t('Começar')}</Button> : l.at > Date.now() && !l.mine && <Button small icon={l.remind ? BellOff : BellRing} aria-pressed={l.remind} onClick={() => bell.mutate({ kind: 'direto', target: l.id, on: !l.remind }, { onSuccess: () => toast(l.remind ? t('Combinado, já não te lembramos.') : t('Damos-te um toque quando começar.')) })}>{l.remind ? t('Não lembrar') : t('Lembrar-me')}</Button>}<Menu label={t('Opções de {name}', { name: l.title })} items={[{ label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute('/diretos'), `${l.title}, ${fullDate(l.at)}`) }, { label: t('Pôr no meu calendário'), icon: CalendarPlus, run: () => download('direto.ics', ics({ id: l.id, at: l.at, name: l.title, about: absolute('/diretos') })) }, l.mine ? { label: t('Desmarcar'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Desmarcar este direto?'), text: t('Avisamos quem pediu lembrete.'), yes: t('Desmarcar'), danger: true })) drop.mutate({ id: l.id }); } } : { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', l.host.id, l.host) }]} /></Row>)}</ul></Card>;
}
const WAYS = [['direto', 'Vídeo em direto', 'Até 24 pessoas a ver', Radio], ['sala', 'Sala de áudio', 'Até 60 pessoas à conversa', AudioLines]] as const;
const LiveCard = ({ r }: { r: Room }) => <Go data-inclina to={`/direto/${r.id}`} style={s.card}><Line gap={12}><Avatar who={r.host} size={48} /><Stack gap={2}><span {...stylex.props(s.name)}>{r.title}</span><Text kind="muted">{r.host.name}</Text></Stack></Line><Line gap={8} wrap>{r.ended ? <Tag icon={CirclePlay}>{t('Repetição, {when}', { when: ago(r.at) })}</Tag> : <><Tag blue icon={r.kind === 'sala' ? AudioLines : Radio}>{r.kind === 'sala' ? t('Sala de áudio') : t('Em direto')}</Tag><Tag>{plural(r.members.length, 'pessoa', 'pessoas')}</Tag></>}</Line></Go>;
export default function Live() {
  const { data } = useGet('getRooms'), { data: old } = useGet('getReplays'), { data: people } = useGet('getPeople'), here = people?.filter((p) => p.friendship === 'amigo' && p.online) ?? [];
  const later = paper(0);
  // Primeiro onde está gente tua, depois onde há mais gente.
  const mine = (r: Room) => [r.host, ...r.members.map((m) => m.person)].filter((p) => p.friendship === 'amigo').length, rooms = data && [...data].sort((a, b) => mine(b) - mine(a) || b.members.length - a.members.length);
  return <Page title={t('Diretos')} sub={data?.length ? plural(data.length, 'a acontecer agora', 'a acontecer agora') : t('Vídeo e voz, agora mesmo')} actions={<Button variant="primary" icon={Radio} onClick={() => newLive()}>{t('Começar')}</Button>} above={<div className="q-fila"><ul className="x-vias" style={INK}>{WAYS.map(([k, name, sub, As], i) => { const sea = paper(i ? 3 : 1); return <li key={k}><button type="button" onClick={() => newLive(undefined, k)}><i className={sea.paper}><Icon as={As} size={24} /></i><span><b>{t(name)}</b><small>{t(sub)}</small></span></button></li>; })}<li><button type="button" onClick={planLive}><i className={later.paper}><Icon as={CalendarPlus} size={24} /></i><span><b>{t('Marcar para depois')}</b><small>{t('Lembramos quem quiser ver')}</small></span></button></li></ul></div>}><Columns side={<Aside without="contactos" />}>
    {!data ? <RowsSkeleton /> : data.length > 0 && <Card><Pad><Heading>{t('A acontecer agora')}</Heading></Pad><Pad><Grid min="280px">{rooms!.map((r) => <LiveCard key={r.id} r={r} />)}</Grid></Pad></Card>}
    {data?.length === 0 && <Card><Empty icon={Radio} title={t('Para já, ninguém está em direto')}>{t('Avisamos-te assim que um amigo começar. Ou começa tu, aqui em cima.')}</Empty></Card>}
    <FaceRail talk title={t('Quem está por cá')} people={here} />
    <Planned />
    <Temas start={(kind, title) => newLive(undefined, kind, title)} />
    {!!old?.length && <Card><Pad><Heading>{t('Repetições')}</Heading></Pad><Pad><Grid min="280px">{old.map((r) => <LiveCard key={r.id} r={r} />)}</Grid></Pad></Card>}
  </Columns></Page>;
}
export function LiveRoom() {
  const id = useParams().id!, me = useMe(), { data: room, error } = useGet('getRoom', { id }), now = session.use(), at = joined.use(), inside = at?.id === id && now?.room === id, [hearts, setHearts] = useState<number[]>([]), tried = useRef(''), role = useDo('setRoomRole'), del = useDo('deleteRecord'), end = useDo('closeRoom');
  useEffect(() => { if (room && !room.ended && !inside && !at && tried.current !== id) { tried.current = id; call({ room: id }); } }, [room?.ended, id, inside, at]);
  useEffect(() => onLive((e) => { if (e.t === 'sala' && e.room === id && e.heart) { const k = Date.now() + Math.random(); setHearts((l) => [...l.slice(-12), k]); setTimeout(() => setHearts((l) => l.filter((x) => x !== k)), 1900); } }), [id]);
  const tune = useDo('tuneRoom'), stage = useRef<HTMLDivElement>(null), rename = useDo('renameRoom'), theme = async () => { const v = await ask({ title: t('Mudar o tema'), field: { label: t('Do que estão a falar agora?'), value: room?.title ?? '' }, yes: t('Guardar') }); if (typeof v === 'string' && v.trim()) rename.mutate({ id, title: v.trim().slice(0, 80) }); };
  if (error) return <DeadEnd page={t('Direto')} icon={Radio} title={t('Não dá para abrir')} action={<GoButton to="/diretos">{t('Ver outros')}</GoButton>}>{error.message}</DeadEnd>;
  if (!room) return <Page title={t('Direto')}><RowsSkeleton /></Page>;
  const tapeIt = async () => { if (await ask({ title: t('Gravar este direto?'), text: t('Quem está na sala vê que está a ser gravado, e avisamos quem chegar antes de entrar. No fim, decides se guardas.'), yes: t('Gravar') })) await startTape(); };
  const host = room.host.id === me.id, lead = room.lead ?? host, stop = async () => { if (await ask({ title: t('Acabar para todos?'), bad: true, yes: t('Terminar') })) end.mutate({ id }); }, mine = room.members.find((m) => m.person.id === me.id), speakers = room.members.filter((m) => m.role !== 'ouvinte'), crowd = room.members.filter((m) => m.role === 'ouvinte'), tiles = speakers.length;
  if (room.ended) return <Page title={room.title} sub={t('{name}, {when}', { name: room.host.name, when: ago(room.at) })} actions={host && room.record && <Button variant="danger" icon={Trash2} onClick={async () => { if (await ask({ title: t('Apagar a repetição?'), yes: t('Apagar'), danger: true })) del.mutate({ id }); }}>{t('Apagar')}</Button>}><Card>{room.record ? <Pad>{room.record.kind === 'audio' ? <Audio m={room.record} /> : <Video m={room.record} whole />}</Pad> : <Empty icon={Radio} title={t('Este direto já acabou')} action={<GoButton to="/diretos">{t('Ver outros')}</GoButton>}>{t('Quem o fez não o guardou para ver depois.')}</Empty>}</Card><Elsewhere /></Page>;
  return (
    <Page title={room.title} sub={<Line gap={8} wrap><Go to={`/perfil/${room.host.handle}`}>{room.host.name}</Go><span>{plural(room.members.length, 'pessoa', 'pessoas')}</span>{room.hearts > 0 && <span>{plural(room.hearts, 'coração', 'corações')}</span>}</Line>} actions={<><Button onClick={() => openShareLink(absolute(`/direto/${id}`), room.title)}>{t('Partilhar')}</Button>{lead && <IconButton label={t('Mudar o tema')} icon={Pencil} onClick={() => void theme()} />}{lead && <Menu label={t('Tratar do direto')} icon={SlidersHorizontal} items={SLOW.map(([slow, name]) => ({ label: t(name), on: (room.slow ?? 0) === slow, run: () => tune.mutate({ id, slow }) }))} />}{host ? <Button variant="no" onClick={() => void stop()}>{t('Terminar')}</Button> : <IconButton label={t('Denunciar')} icon={Flag} onClick={() => openReport(inside && !room.ended ? 'sala' : 'pessoa', inside && !room.ended ? room.id : room.host.id, room.host)} />}</>}>
      <div {...stylex.props(s.room)}><Stack gap={16}>
        <div ref={stage} {...stylex.props(s.stage)}><Waves room={room} /><div {...stylex.props(s.grid, tiles === 1 && s.solo, s.cols(tiles === 1 ? '1' : tiles <= 4 ? '2' : '3'))}>{speakers.map((m) => <Tile key={m.peer} room={room} m={m} now={now} />)}</div>{hearts.map((k) => <span key={k} {...stylex.props(s.heart)} style={{ marginRight: (k * 1000) % 60 }}><Icon as={Heart} size={30} filled /></span>)}
          <div {...stylex.props(s.bar)}>{inside && now ? <>{!lead && <IconButton label={t('Mandar um coração')} icon={Heart} style={s.light} onClick={() => fire('heart', { id })} />}<WaveButton room={id} />{document.fullscreenEnabled && <IconButton label={t('Ecrã inteiro')} icon={Expand} style={s.light} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())} />}{ROOM_RECORDING_AVAILABLE && host && !now.recording && <IconButton label={t('Gravar repetição')} icon={Disc} style={s.light} onClick={() => void tapeIt()} />}{room.taping && <span style={{ alignSelf: 'center' }}><Tag blue>{t('A gravar')}</Tag></span>}{mine?.role !== 'ouvinte' && <CallExtras now={now} />}<Controls now={now} hand={mine?.role === 'ouvinte' ? mine.hand : undefined} /></> : <Button variant="yes" onClick={() => call({ room: id })}>{t('Entrar')}</Button>}</div></div>
        {!ROOM_RECORDING_AVAILABLE && host && <Text kind="muted">{t('A gravação de salas está temporariamente indisponível.')}</Text>}
        <Card><Pad><Heading>{t('A assistir ({n})', { n: count(crowd.length) })}</Heading></Pad><ul className="q-plateia">{[...speakers.filter((m) => m.person.id !== room.host.id), ...crowd.sort((a, b) => (a.turn ?? 1e3) - (b.turn ?? 1e3))].map((m) => <Row key={m.peer} lead={<Avatar who={m.person} size={40} />} title={<>{m.person.name} {m.hand && <Tag blue icon={Hand}>{m.turn ? t('{n}.º a pedir a palavra', { n: m.turn }) : t('quer falar')}</Tag>}{m.role === 'orador' && <Tag icon={Mic}>{t('a falar')}</Tag>}</>} to={`/perfil/${m.person.handle}`}>{lead && m.hand && <Button small icon={Mic} onClick={() => role.mutate({ id, who: m.person.id, do: 'orador' })}>{t('Dar a palavra')}</Button>}{lead && <Menu label={t('Opções de {name}', { name: m.person.name })} items={[m.role === 'ouvinte' ? { label: t('Dar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'orador' }) } : { label: t('Tirar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'ouvinte' }) }, host && { label: room.co?.includes(m.person.id) ? t('Deixa de ajudar') : t('Pedir ajuda com a sala'), note: t('Pode dar a palavra e tratar dos comentários'), icon: ShieldCheck, on: !!room.co?.includes(m.person.id), run: () => tune.mutate({ id, co: m.person.id, on: !room.co?.includes(m.person.id) }) }, !room.co?.includes(m.person.id) && { label: room.hush?.includes(m.person.id) ? t('Deixar comentar') : t('Não deixar comentar'), icon: MessageCircleOff, on: !!room.hush?.includes(m.person.id), run: () => tune.mutate({ id, hush: m.person.id, on: !room.hush?.includes(m.person.id) }) }, { label: t('Tirar da sala'), icon: UserMinus, danger: true, run: () => role.mutate({ id, who: m.person.id, do: 'tirar' }) }]} />}</Row>)}</ul></Card>
      </Stack><Talk room={room} on={inside} /></div>
    </Page>
  );
}
/** Conversa ao lado do direto. As perguntas ficam marcadas, para nenhuma se perder no meio do resto. */
export function Talk({ room, on }: { room: Room; on: boolean }) {
  const [text, setText] = useState(''), [asking, setAsking] = useState(false), [view, setView] = useState<'tudo' | 'perguntas'>('tudo'), me = useMe(), lead = room.lead ?? room.host.id === me.id, cut = useDo('dropLine'), say = useDo('sayInRoom'), pin = useDo('pinLine'), done = useDo('answerLine'), box = useRef<HTMLDivElement>(null), all = room.lines, asks = all.filter((l) => l.ask), open = asks.filter((l) => !l.done).length, list = view === 'perguntas' ? [...asks].sort((a, b) => Number(!!a.done) - Number(!!b.done)) : all;
  // Denunciar a conta é diferente de denunciar a sala ou um comentário individual.
  // Nunca anexar automaticamente texto de diretos privados à denúncia da conta.
  const safety = (who: Room['host']) => on && !room.ended && who.id !== me.id ? [
    { label: t('Denunciar esta pessoa'), icon: Flag, danger: true, run: () => openReport('pessoa', who.id, who) },
    { label: t('Afastar ou bloquear'), icon: Ban, run: () => void import('../features/care-extras').then(m => m.openKeepAway(who)) },
  ] : [];
  useEffect(() => { const el = box.current; if (el) el.scrollTop = view === 'tudo' ? el.scrollHeight : 0; }, [room.lines.length, view]);
  const go = (e: FormEvent) => { e.preventDefault(); if (!text.trim()) return; say.mutate({ id: room.id, text: text.trim(), ...(asking && { ask: true }) }); setText(''); setAsking(false); };
  return <Card style={s.chat} label={t('Conversa do direto')}>
    {room.pin && <div {...stylex.props(s.pinned)}><Icon as={Pin} size={17} /><span {...stylex.props(s.grow)}><strong>{room.pin.who.name}</strong> {room.pin.text}</span>{safety(room.pin.who).length > 0 && <Menu label={t('Opções da mensagem fixada de {name}', { name: room.pin.who.name })} items={safety(room.pin.who)} />}{lead && <IconButton label={t('Tirar do topo')} icon={PinOff} onClick={() => pin.mutate({ id: room.id })} />}</div>}
    {asks.length > 0 && <div {...stylex.props(s.asks)}><Segments label={t('O que mostrar')} value={view} onChange={setView} options={[['tudo', t('Tudo')], ['perguntas', open ? t('Perguntas ({n})', { n: open }) : t('Perguntas')]]} /></div>}
    <div ref={box} role="log" {...stylex.props(s.lines)}>{list.length ? list.map((l) => <div key={l.id} {...stylex.props(s.line)}><Avatar who={l.who} size={32} /><span {...stylex.props(s.grow)}><strong>{l.who.name}</strong>{l.ask && <span {...stylex.props(s.mark, l.done && s.over)}><Icon as={l.done ? Check : CircleHelp} size={14} />{l.done ? t('respondida') : t('pergunta')}</span>} {l.text}</span>{(lead || l.who.id === me.id || safety(l.who).length > 0) && <Menu label={t('Opções da mensagem de {name}', { name: l.who.name })} items={[lead && l.ask && { label: l.done ? t('Marcar por responder') : t('Marcar como respondida'), icon: Check, run: () => done.mutate({ id: room.id, line: l.id, on: !l.done }) }, lead && { label: t('Pôr no topo'), icon: Pin, run: () => pin.mutate({ id: room.id, line: l.id }) }, (lead || l.who.id === me.id) && { label: t('Apagar este comentário'), icon: Trash2, danger: true, run: () => cut.mutate({ id: room.id, line: l.id }) }, ...safety(l.who)]} />}</div>) : <Text kind="muted">{t('Ainda ninguém escreveu.')}</Text>}</div>
    {!!room.slow && <Text kind="small">{t('Modo lento: um comentário a cada {n} segundos.', { n: room.slow })}</Text>}
    <form onSubmit={go} {...stylex.props(s.form)}><IconButton label={asking ? t('Escrever uma mensagem normal') : t('Fazer uma pergunta')} icon={CircleHelp} aria-pressed={asking} filled={asking} disabled={!on} onClick={() => setAsking(!asking)} /><input aria-label={asking ? t('Escreve a tua pergunta') : t('Escrever no direto')} placeholder={asking ? t('Escreve a tua pergunta') : t('Escrever no direto')} maxLength={300} disabled={!on} value={text} onChange={(e) => setText(e.target.value)} {...stylex.props(inputStyle)} /><IconButton type="submit" label={t('Enviar')} icon={SendHorizontal} disabled={!on || !text.trim()} /></form></Card>;
}
