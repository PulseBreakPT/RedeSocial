import './palco.css';
import { partes, type Parte } from '../features/explorar';
import './live.css';
import { When } from '../ui/When';
import { Temas } from '../features/montra/momentos';
import { DeadEnd, Elsewhere } from '../features/society';
import { INK } from '../features/ink';
import { paper } from '../features/paper';
import { FaceRail } from '../features/social';
import * as stylex from '@stylexjs/stylex';
import { AudioLines, Ban, BellOff, BellRing, CalendarPlus, Check, ChevronDown, Expand, MessageCircleOff, Share2, ShieldCheck, SlidersHorizontal, CircleHelp, CirclePlay, Disc, Flag, Hand, Heart, Mic, MicOff, Pencil, Pin, PinOff, Radio, SendHorizontal, Trash2, UserMinus, Users, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router';
import type { LiveTopic, Room } from '../../core/types';
import { ROOM_RECORDING_AVAILABLE } from '../../core/recordingPolicy';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { call, joined } from '../features/call-state';
import { Act, CallExtras, Controls, Leave, Tile, useSpeaking } from '../features/Calls';
import { Columns } from '../features/PostList';
import { WaveButton, Waves } from '../features/Waves';
import { openReport } from '../features/Report';
import { Deslizar } from '../features/pecas/Deslizar';
import { openShareLink } from '../features/ShareDialog';
import { onLive } from '../layout/live';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { Antes } from '../features/Antes';
import { session, startTape, type Session } from '../lib/rtc';
import { night } from '../theme/themes';
import { ics } from '../lib/ics';
import { download } from '../lib/util';
import { toast } from '../ui/toast';
import { absolute, ago, count, firstName, fullDate, plural, toLocal } from '../lib/util';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Field, Go, GoButton, Heading, Icon, IconButton } from '../ui/controls';
import { Segments } from '../ui/Segments';
import { Dialog } from '../ui/Dialog';
import { Chips, Menu, Pad, Row, Select, Stack, Text, type Items } from '../ui/kit';
import { Audio, Video } from '../ui/media';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';

const SLOW = [[0, 'Comentários sem espera'], [5, 'Um a cada 5 segundos'], [15, 'Um a cada 15 segundos'], [30, 'Um a cada 30 segundos'], [60, 'Um por minuto']] as [0 | 5 | 15 | 30 | 60, string][];
type Kind = 'direto' | 'sala';
export const newLive = (group?: { id: string; name: string }, first?: Kind, named?: string) => show((close) => <Start group={group} first={first} named={named} onClose={close} />);
function Start({ group, first = 'direto', named = '', onClose }: { named?: string | undefined; group?: { id: string; name: string } | undefined; first?: Kind | undefined; onClose: () => void }) {
  const teen=useMe().minor;
  const [kind, setKind] = useState<Kind>(first), [title, setTitle] = useState(named), [who, setWho] = useState<'publico' | 'amigos' | 'grupo'>(group ? 'grupo' : 'amigos');
  // Com o dedo desliza-se, para ninguém ir para o ar por engano; com o rato basta um clique.
  const thumb = matchMedia('(pointer: coarse)').matches, begin = () => { onClose(); call({ kind, title: title.trim(), video: kind === 'direto', audience: who, ...(group && { group: group.id }) }); };
  return <Dialog title={t('Começar em direto')} onClose={onClose} foot={thumb ? <Deslizar onDone={begin}>{t('Desliza para começar')}</Deslizar> : <Button variant="primary" icon={kind === 'direto' ? Radio : Mic} onClick={begin}>{t('Começar')}</Button>}><Stack><Antes film={kind === 'direto'} /><Segments label={t('Tipo')} value={kind} onChange={setKind} options={[['direto', t('Vídeo'), Radio], ['sala', t('Só áudio'), AudioLines]]} /><Field label={t('Como se vai chamar')} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />{teen ? <Text>Até aos 18 anos, diretos só para amigos.</Text> : !group && <Select label={t('Quem pode entrar')} value={who} onChange={setWho} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}<Text kind="muted">{kind === 'direto' ? t('Podem ver até 24 pessoas, e convidas até sete para falarem contigo.') : t('Cabem até 60 pessoas. Quem quiser falar pede a palavra.')}</Text></Stack></Dialog>;
}
const THEMES: [LiveTopic, string][] = [['conversa', 'Conversa'], ['musica', 'Música'], ['cozinha', 'Cozinha'], ['desporto', 'Desporto'], ['jogos', 'Jogos'], ['passeio', 'Passeios'], ['artes', 'Artes']];
const planLive = () => show((close) => <PlanLive onClose={close} />);
function PlanLive({ onClose }: { onClose: () => void }) {
  const teen=useMe().minor;
  const [title, setTitle] = useState(''), [at, setAt] = useState(''), [who, setWho] = useState<'publico' | 'amigos'>('amigos'), [topic, setTopic] = useState<LiveTopic>('conversa'), go = useDo('planLive', { ok: t('Direto marcado. Damos-te um toque à hora certa.'), done: onClose }), when = at ? +new Date(at) : 0;
  return <Dialog title={t('Marcar um direto')} onClose={onClose} foot={<Button variant="primary" disabled={title.trim().length < 3 || !(when > Date.now()) || go.isPending} onClick={() => go.mutate({ title: title.trim(), at: when, audience: who, topic })}>{t('Marcar')}</Button>}><Stack><Field label={t('Como se vai chamar')} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /><When label={t('Quando')} min={toLocal(Date.now() + 3e5)} max={toLocal(Date.now() + 90 * 864e5)} value={at} onChange={(e) => setAt(e)} /><Select label={t('Tema')} value={topic} onChange={setTopic} options={THEMES.map(([k, n]) => [k, t(n)] as const)} />{teen ? <Text>Até aos 18 anos, diretos só para amigos.</Text> : <Select label={t('Quem pode entrar')} value={who} onChange={setWho} options={[['amigos', t('Amigos')], ['publico', t('Toda a gente')]]} />}</Stack></Dialog>;
}
/** O que está marcado para os próximos dias. */
function Planned() {
  const { data } = useGet('getLives'), bell = useDo('mark', { also: ['rooms'] }), drop = useDo('dropLive', { ok: t('Direto desmarcado. Fica para outro dia.') }), [topic, setTopic] = useState<LiveTopic | ''>(''), kinds = THEMES.filter(([k]) => data?.some((l) => l.topic === k)), list = data?.filter((l) => !topic || l.topic === topic);
  // Sem nada marcado, o convite para marcar já está nas maneiras de começar.
  return !data?.length ? null : <Card><Pad><Heading action={<Button small icon={CalendarPlus} onClick={planLive}>{t('Marcar um direto')}</Button>}>{t('Marcados')}</Heading>{kinds.length > 1 && <div style={{ paddingTop: 12 }}><Chips row label={t('Tema')} value={topic} onChange={setTopic} options={[['', t('Todos')], ...kinds.map(([k, n]) => [k, t(n)] as [LiveTopic, string])]} /></div>}</Pad><ul>{list?.map((l) => <Row key={l.id} lead={<Avatar who={l.host} size={48} />} title={l.title} sub={[fullDate(l.at), l.host.name, l.waiting > 1 && t('{n} à espera', { n: l.waiting })].filter(Boolean).join(', ')}>{l.mine && Math.abs(l.at - Date.now()) < 36e5 ? <Button small variant="soft" onClick={() => call({ kind: 'direto', title: l.title, video: true, audience: l.group ? 'grupo' : l.audience, ...(l.group && { group: l.group.id }) })}>{t('Começar')}</Button> : l.at > Date.now() && !l.mine && <Button small icon={l.remind ? BellOff : BellRing} aria-pressed={l.remind} onClick={() => bell.mutate({ kind: 'direto', target: l.id, on: !l.remind }, { onSuccess: () => toast(l.remind ? t('Já não te lembramos.') : t('Damos-te um toque quando começar.')) })}>{l.remind ? t('Não lembrar') : t('Lembrar-me')}</Button>}<Menu label={t('Opções de {name}', { name: l.title })} items={[{ label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute('/diretos'), `${l.title}, ${fullDate(l.at)}`) }, { label: t('Pôr no meu calendário'), icon: CalendarPlus, run: () => download('direto.ics', ics({ id: l.id, at: l.at, name: l.title, about: absolute('/diretos') })) }, l.mine ? { label: t('Desmarcar'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Desmarcar este direto?'), text: t('Avisamos quem pediu lembrete.'), yes: t('Desmarcar'), danger: true })) drop.mutate({ id: l.id }); } } : { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', l.host.id, l.host) }]} /></Row>)}</ul></Card>;
}
const WAYS = [['direto', 'Vídeo em direto', 'Até 24 pessoas a ver', Radio], ['sala', 'Sala de áudio', 'Até 60 pessoas à conversa', AudioLines]] as const;
/** Um direto em cartaz: a cor e a cara de quem o faz, e quanta gente lá está. */
const LiveCard = ({ r }: { r: Room }) => <Go data-inclina to={`/direto/${r.id}`} className={`x-cartaz ${paper(r.host.tone).paper}`} data-fim={r.ended || undefined}><span className="x-selos">{r.ended ? <b><Icon as={CirclePlay} size={16} />{t('Repetição')}</b> : <><b data-vivo><Icon as={r.kind === 'sala' ? AudioLines : Radio} size={16} />{r.kind === 'sala' ? t('Áudio') : t('Direto')}</b><b><Icon as={Users} size={16} />{count(r.members.length)}</b></>}</span><span className="x-cara"><Avatar who={r.host} size={96} /></span><strong>{r.title}</strong><small>{r.ended ? `${r.host.name}, ${ago(r.at)}` : r.host.name}</small></Go>;
export default function Live() {
  const navigate = useNavigate();
  const { data } = useGet('getRooms'), { data: old } = useGet('getReplays'), { data: people } = useGet('getPeople'), here = people?.filter((p) => p.friendship === 'amigo' && p.online) ?? [];
  const later = paper(0);
  // Primeiro onde está gente tua, depois onde há mais gente.
  const mine = (r: Room) => [r.host, ...r.members.map((m) => m.person)].filter((p) => p.friendship === 'amigo').length, rooms = data && [...data].sort((a, b) => mine(b) - mine(a) || b.members.length - a.members.length);
  return <Page title={t('Diretos')} tabs={partes()} tab={'diretos' as Parte} onTab={(v) => void navigate(v === 'tudo' ? '/explorar' : `/explorar?ver=${v}`, { replace: true })} sub={data?.length ? plural(data.length, 'a acontecer agora', 'a acontecer agora') : t('Vídeo e voz, agora mesmo')} actions={<Button variant="primary" icon={Radio} onClick={() => newLive()}>{t('Começar')}</Button>} above={<div className="q-fila"><ul className="x-vias" style={INK}>{WAYS.map(([k, name, sub, As], i) => { const sea = paper(i ? 3 : 1); return <li key={k}><button type="button" onClick={() => newLive(undefined, k)}><i className={sea.paper}><Icon as={As} size={24} /></i><span><b>{t(name)}</b><small>{t(sub)}</small></span></button></li>; })}<li><button type="button" onClick={planLive}><i className={later.paper}><Icon as={CalendarPlus} size={24} /></i><span><b>{t('Marcar para depois')}</b><small>{t('Lembramos quem quiser ver')}</small></span></button></li></ul></div>}><Columns wide>
    {!data ? <RowsSkeleton /> : data.length > 0 && <Card><Pad><Heading>{t('A acontecer agora')}</Heading></Pad><Pad><div className="x-cartazes" style={INK}>{rooms!.map((r) => <LiveCard key={r.id} r={r} />)}</div></Pad></Card>}
    {data?.length === 0 && <Card><Empty icon={Radio} title={t('Para já, ninguém está em direto')}>{t('Avisamos-te assim que um amigo começar. Ou começa tu, aqui em cima.')}</Empty></Card>}
    <FaceRail talk title={t('Quem está por cá')} people={here} />
    <Planned />
    <Temas start={(kind, title) => newLive(undefined, kind, title)} />
    {!!old?.length && <Card><Pad><Heading>{t('Repetições')}</Heading></Pad><Pad><div className="x-cartazes" style={INK}>{old.map((r) => <LiveCard key={r.id} r={r} />)}</div></Pad></Card>}
  </Columns></Page>;
}
export function LiveRoom() {
  const id = useParams().id!, me = useMe(), { data: room, error } = useGet('getRoom', { id }), now = session.use(), at = joined.use(), inside = at?.id === id && now?.room === id, [hearts, setHearts] = useState<number[]>([]), tried = useRef(''), navigate = useNavigate(), [tab, setTab] = useState<'conversa' | 'pessoas'>('conversa'), role = useDo('setRoomRole'), del = useDo('deleteRecord'), end = useDo('closeRoom');
  useEffect(() => { if (room && !room.ended && !inside && !at && tried.current !== id) { tried.current = id; call({ room: id }); } }, [room?.ended, id, inside, at]);
  useEffect(() => onLive((e) => { if (e.t === 'sala' && e.room === id && e.heart) { const k = Date.now() + Math.random(); setHearts((l) => [...l.slice(-12), k]); setTimeout(() => setHearts((l) => l.filter((x) => x !== k)), 1900); } }), [id]);
  const tune = useDo('tuneRoom'), stage = useRef<HTMLDivElement>(null), rename = useDo('renameRoom'), theme = async () => { const v = await ask({ title: t('Mudar o tema'), field: { label: t('Do que estão a falar agora?'), value: room?.title ?? '' }, yes: t('Guardar') }); if (typeof v === 'string' && v.trim()) rename.mutate({ id, title: v.trim().slice(0, 80) }); };
  if (error) return <DeadEnd page={t('Direto')} icon={Radio} title={t('Não dá para abrir')} action={<GoButton to="/diretos">{t('Ver outros')}</GoButton>}>{error.message}</DeadEnd>;
  if (!room) return <Page title={t('Direto')}><RowsSkeleton /></Page>;
  const tapeIt = async () => { if (await ask({ title: t('Gravar este direto?'), text: t('Quem está na sala vê que está a ser gravado, e avisamos quem chegar antes de entrar. No fim, decides se guardas.'), yes: t('Gravar') })) await startTape(); };
  const host = room.host.id === me.id, lead = room.lead ?? host, stop = async () => { if (await ask({ title: t('Acabar para todos?'), bad: true, yes: t('Terminar') })) end.mutate({ id }); }, mine = room.members.find((m) => m.person.id === me.id), speakers = room.members.filter((m) => m.role !== 'ouvinte'), crowd = room.members.filter((m) => m.role === 'ouvinte'), tiles = speakers.length;
  if (room.ended) return <Page title={room.title} sub={t('{name}, {when}', { name: room.host.name, when: ago(room.at) })} actions={host && room.record && <Button variant="danger" icon={Trash2} onClick={async () => { if (await ask({ title: t('Apagar a repetição?'), yes: t('Apagar'), danger: true })) del.mutate({ id }); }}>{t('Apagar')}</Button>}><Card>{room.record ? <Pad>{room.record.kind === 'audio' ? <Audio m={room.record} /> : <Video m={room.record} whole />}</Pad> : <Empty icon={Radio} title={t('Este direto já acabou')} action={<GoButton to="/diretos">{t('Ver outros')}</GoButton>}>{t('Quem o fez não o guardou para ver depois.')}</Empty>}</Card><Elsewhere /></Page>;
  const sound = room.kind === 'sala', asking = crowd.filter((m) => m.hand).length, waiting = [...speakers.filter((m) => m.person.id !== room.host.id), ...crowd.sort((x, y) => (x.turn ?? 1e3) - (y.turn ?? 1e3))], leave = () => void navigate('/diretos');
  const extra: Items = [document.fullscreenEnabled && { label: t('Ecrã inteiro'), icon: Expand, run: () => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen()) }, ROOM_RECORDING_AVAILABLE && host && !!now && !now.recording && { label: t('Gravar repetição'), icon: Disc, run: () => void tapeIt() }, lead && { label: t('Mudar o tema'), icon: Pencil, run: () => void theme() }, lead && { label: t('Ritmo dos comentários'), note: t(SLOW.find(([n]) => n === (room.slow ?? 0))![1]), icon: SlidersHorizontal, more: SLOW.map(([slow, name]) => ({ label: t(name), on: (room.slow ?? 0) === slow, run: () => tune.mutate({ id, slow }) })) }, { label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute(`/direto/${id}`), room.title) }, !host && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport(inside ? 'sala' : 'pessoa', inside ? room.id : room.host.id, room.host) }];
  const people = <div className="u-gente"><ul className="q-plateia">{waiting.map((m) => <Row key={m.peer} lead={<Avatar who={m.person} size={48} />} title={m.person.name} sub={m.hand ? m.turn ? t('{n}.º a pedir a palavra', { n: m.turn }) : t('Quer falar') : m.role === 'orador' ? t('A falar') : `@${m.person.handle}`} to={`/perfil/${m.person.handle}`}>{lead && m.hand && <Button small variant="yes" icon={Mic} onClick={() => role.mutate({ id, who: m.person.id, do: 'orador' })}>{t('Dar a palavra')}</Button>}{lead && <Menu label={t('Opções de {name}', { name: m.person.name })} items={[m.role === 'ouvinte' ? { label: t('Dar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'orador' }) } : { label: t('Tirar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'ouvinte' }) }, host && { label: room.co?.includes(m.person.id) ? t('Deixa de ajudar') : t('Pedir ajuda com a sala'), note: t('Pode dar a palavra e tratar dos comentários'), icon: ShieldCheck, on: !!room.co?.includes(m.person.id), run: () => tune.mutate({ id, co: m.person.id, on: !room.co?.includes(m.person.id) }) }, !room.co?.includes(m.person.id) && { label: room.hush?.includes(m.person.id) ? t('Deixar comentar') : t('Não deixar comentar'), icon: MessageCircleOff, on: !!room.hush?.includes(m.person.id), run: () => tune.mutate({ id, hush: m.person.id, on: !room.hush?.includes(m.person.id) }) }, { label: t('Tirar da sala'), icon: UserMinus, danger: true, run: () => role.mutate({ id, who: m.person.id, do: 'tirar' }) }]} />}</Row>)}</ul>{!waiting.length && <p className="u-vazio">{t('Ainda não chegou ninguém. Partilha o direto com quem quiseres cá ter.')}</p>}{!ROOM_RECORDING_AVAILABLE && host && <p className="u-vazio">{t('A gravação de salas está temporariamente indisponível.')}</p>}</div>;
  return (
    <Page title={room.title} hideHead>
      {createPortal(<section data-breu aria-label={room.title} className={`u-ecra u-direto ${stylex.props(night).className ?? ''}`} style={INK} data-som={sound || undefined}>
        <div ref={stage} className={`u-palco ${sound ? paper(room.host.tone).paper : ''}`}>
          <header className="u-topo"><button type="button" className="u-r" aria-label={t('Voltar aos diretos')} data-dica={t('Voltar aos diretos')} onClick={leave}><Icon as={ChevronDown} size={22} /></button><span className="u-nome"><Go to={`/perfil/${room.host.handle}`} aria-label={t('Perfil de {name}', { name: room.host.name })}><Avatar who={room.host} size={48} /></Go><span><strong>{room.title}</strong><small><b className="u-vivo">{sound ? t('Áudio') : t('Direto')}</b><span>{room.host.name}{room.hearts > 0 && `, ${plural(room.hearts, 'coração', 'corações')}`}</span></small></span></span><button type="button" className="u-publico" aria-label={t('Quem está cá: {n}', { n: room.members.length })} aria-expanded={tab === 'pessoas'} onClick={() => setTab(tab === 'pessoas' ? 'conversa' : 'pessoas')}><Icon as={Users} size={18} />{count(room.members.length)}{asking > 0 && <i>{asking}</i>}</button>{host && <Button variant="no" onClick={() => void stop()}>{t('Terminar')}</Button>}</header>
          <Waves room={room} />{hearts.map((k) => <span key={k} aria-hidden className="u-coracao" style={{ marginRight: (k * 1000) % 60 }}><Icon as={Heart} size={32} filled /></span>)}
          {sound ? <div className="u-roda"><h2>{t('A falar')}</h2><div>{speakers.map((m) => <Voice key={m.peer} m={m} now={now} host={m.person.id === room.host.id} />)}</div>{crowd.length > 0 && <><h2>{t('A ouvir')}</h2><div data-ouvir>{crowd.map((m) => <span key={m.peer} data-mao={m.hand || undefined}><Avatar who={m.person} size={60} />{m.hand && <i><Icon as={Hand} size={16} /></i>}<small>{firstName(m.person.name)}</small></span>)}</div></>}</div>
            : tiles === 1 ? <div className="u-dois"><Tile room={room} m={speakers[0]!} now={now} /></div> : <div className="u-grelha" style={{ '--n': tiles <= 4 ? innerWidth < 640 && tiles === 2 ? 1 : 2 : 3 } as CSSProperties}>{speakers.map((m) => <Tile key={m.peer} room={room} m={m} now={now} small={tiles > 4} />)}</div>}
          <div className="u-barra">{inside && now ? <><Controls now={now} hand={mine?.role === 'ouvinte' ? mine.hand : undefined} /><WaveButton room={id} />{!lead && <Act label={t('Mandar um coração')} short={t('Coração')} icon={Heart} onClick={() => fire('heart', { id })} />}<CallExtras now={now} more={extra} /><i aria-hidden className="u-divide" /><Leave now={now} /></> : <Button variant="yes" onClick={() => call({ room: id })}>{t('Entrar')}</Button>}</div>{room.taping && <span className="u-grava"><i />{t('A gravar')}</span>}
        </div>
        <aside className="u-lado" data-aba={tab} aria-label={t('Conversa e pessoas')}><header><Segments label={t('O que mostrar')} value={tab} onChange={setTab} options={[['conversa', t('Conversa')], ['pessoas', asking ? t('Pessoas ({n} a pedir)', { n: asking }) : t('Pessoas ({n})', { n: count(room.members.length) })]]} /><IconButton label={t('Fechar a lista de pessoas')} icon={X} onClick={() => setTab('conversa')} /></header>{tab === 'conversa' ? <Talk room={room} on={inside} /> : people}</aside>
      </section>, document.body)}
    </Page>
  );
}
/** Quem fala numa sala de áudio: a cara acende à volta quando há voz. */
function Voice({ m, now, host }: { m: Room['members'][number]; now: Session | null; host: boolean }) {
  const loud = useSpeaking(m.peer === now?.peer ? now.cam : now?.remotes[m.peer]?.cam, m.mic);
  return <span data-fala={loud || undefined}><Avatar who={m.person} size={96} />{!m.mic && <i><Icon as={MicOff} size={16} /></i>}<strong>{m.peer === now?.peer ? t('Tu') : firstName(m.person.name)}</strong><small>{host ? t('Anfitrião') : m.mic ? t('A falar') : t('Sem som')}</small></span>;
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
  return <section className="u-fala" aria-label={t('Conversa do direto')}>
    {room.pin && <div className="u-fixa"><Icon as={Pin} size={18} /><span><strong>{room.pin.who.name}</strong> {room.pin.text}</span>{safety(room.pin.who).length > 0 && <Menu label={t('Opções da mensagem fixada de {name}', { name: room.pin.who.name })} items={safety(room.pin.who)} />}{lead && <IconButton label={t('Tirar do topo')} icon={PinOff} onClick={() => pin.mutate({ id: room.id })} />}</div>}
    {asks.length > 0 && <div className="u-filtro" role="group" aria-label={t('O que mostrar')}>{([['tudo', t('Tudo')], ['perguntas', open ? t('Perguntas ({n})', { n: open }) : t('Perguntas')]] as const).map(([k, name]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{name}</button>)}</div>}
    <div ref={box} role="log" className="u-linhas">{list.length ? list.map((l) => <div key={l.id} data-pergunta={(l.ask && !l.done) || undefined}><Avatar who={l.who} size={32} /><span><strong>{l.who.name}</strong>{l.ask && <em data-feita={l.done || undefined}><Icon as={l.done ? Check : CircleHelp} size={14} />{l.done ? t('respondida') : t('pergunta')}</em>}<span>{l.text}</span></span>{(lead || l.who.id === me.id || safety(l.who).length > 0) && <Menu label={t('Opções da mensagem de {name}', { name: l.who.name })} items={[lead && l.ask && { label: l.done ? t('Marcar por responder') : t('Marcar como respondida'), icon: Check, run: () => done.mutate({ id: room.id, line: l.id, on: !l.done }) }, lead && { label: t('Pôr no topo'), icon: Pin, run: () => pin.mutate({ id: room.id, line: l.id }) }, (lead || l.who.id === me.id) && { label: t('Apagar este comentário'), icon: Trash2, danger: true, run: () => cut.mutate({ id: room.id, line: l.id }) }, ...safety(l.who)]} />}</div>) : <p className="u-vazio">{t('Ainda ninguém escreveu. Diz olá.')}</p>}</div>
    {!!room.slow && <p className="u-ritmo">{t('Modo lento: um comentário a cada {n} segundos.', { n: room.slow })}</p>}
    <form onSubmit={go} className="u-escreve" data-pergunta={asking || undefined}><IconButton label={asking ? t('Escrever uma mensagem normal') : t('Fazer uma pergunta')} icon={CircleHelp} aria-pressed={asking} disabled={!on} onClick={() => setAsking(!asking)} /><input aria-label={asking ? t('Escreve a tua pergunta') : t('Escrever no direto')} placeholder={asking ? t('Escreve a tua pergunta') : t('Escrever no direto')} maxLength={300} disabled={!on} value={text} onChange={(e) => setText(e.target.value)} /><IconButton type="submit" label={t('Enviar')} icon={SendHorizontal} disabled={!on || !text.trim()} /></form></section>;
}
