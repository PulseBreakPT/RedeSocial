// Dentro de um direto ou de uma sala de áudio. No telemóvel ocupa o ecrã e a conversa passa por cima da imagem; no computador fica ao lado.
import { AudioLines, ChevronDown, CircleHelp, Disc, Ellipsis, Expand, Flag, Hand, Heart, MessageCircle, MessageCircleOff, Mic, Pencil, Radio, RefreshCw, Settings2, Share2, ShieldCheck, SlidersHorizontal, Trash2, UserMinus, Users } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router';
import type { Room } from '../../../core/types';
import { ROOM_RECORDING_AVAILABLE } from '../../../core/recordingPolicy';
import { fire, useDo, useGet, useGetIf, useMe } from '../../api/queries';
import { onLive } from '../../layout/live';
import { Page } from '../../layout/Page';
import { t } from '../../lib/i18n';
import { session, setMic, setVideo, startTape, type Session } from '../../lib/rtc';
import { store } from '../../lib/store';
import { feel } from '../../lib/touch';
import { absolute, ago, count, firstName, minutes, plural, span } from '../../lib/util';
import { useWide } from '../../lib/view';
import { ask } from '../../ui/ask';
import { Avatar, Button, Card, Empty, Go, GoButton, Heading, Icon, IconButton } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Line, Menu, Pad, Row, Stack, Tag, Text } from '../../ui/kit';
import { Audio, Video } from '../../ui/media';
import { show } from '../../ui/modal';
import { Segments } from '../../ui/Segments';
import { RowsSkeleton } from '../../ui/Skeleton';
import { call, joined } from '../call-state';
import { INK } from '../ink';
import { useOpenChat } from '../people';
import { openReport } from '../Report';
import { openShareLink } from '../ShareDialog';
import { DeadEnd, Elsewhere } from '../society';
import { WaveButton, Waves } from '../Waves';
import { Ato } from './Ato';
import { CamAto, EndAto, flip, HandAto, leave, MicAto, openMore, openSetup, useHold, useKeys, useTick, type Extras } from './Comandos';
import { Lines, openAsks, asksOf, Pinned, Say, Talk, type Which } from './Conversa';
import './direto.css';
import { usePhase } from './ligacao';
import { Grelha, Tile } from './Palco';
import { useVoice } from './som';

const SLOW = [[0, 'Comentários sem espera'], [5, 'Um a cada 5 segundos'], [15, 'Um a cada 15 segundos'], [30, 'Um a cada 30 segundos'], [60, 'Um por minuto']] as [0 | 5 | 15 | 30 | 60, string][];
type Member = Room['members'][number];
/** O que se juntou enquanto cá estive: depois de acabar, a sala já não sabe quanta gente teve. */
const tally = store<{ id: string; from: number; most: number } | null>(null);
const Clock = ({ from }: { from: number }) => { useTick(); return <>{span((Date.now() - from) / 1000)}</>; };

export default function LiveRoom() {
  const id = useParams().id!, me = useMe(), { data: room, error } = useGet('getRoom', { id }), now = session.use(), at = joined.use(), inside = at?.id === id && now?.room === id, tried = useRef(''), wide = useWide(1001);
  useEffect(() => { if (room && !room.ended && !inside && !at && tried.current !== id) { tried.current = id; call({ room: id }); } }, [room?.ended, id, inside, at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (inside && room && !room.ended) tally.set((o) => ({ id, from: room.at, most: Math.max(o?.id === id ? o.most : 0, room.members.length) })); }, [inside, room, id]);
  // Quem já cá esteve e saiu, ou acabou com ele, não volta a entrar sozinho.
  useEffect(() => { if (inside) tried.current = id; }, [inside, id]);
  if (error) return <DeadEnd page={t('Direto')} icon={Radio} title={t('Não dá para abrir')} action={<GoButton to="/diretos">{t('Ver outros')}</GoButton>}>{error.message}</DeadEnd>;
  if (!room) return <Page title={t('Direto')}><RowsSkeleton /></Page>;
  if (room.ended) return <Over room={room} />;
  const host = room.host.id === me.id, lead = room.lead ?? host;
  if (inside && now && !wide) return <Page title={room.title}><Card><Pad><Text kind="muted">{t('Estás neste direto.')}</Text></Pad></Card>{createPortal(<Whole room={room} now={now} host={host} lead={lead} />, document.body)}</Page>;
  return <Side room={room} now={inside && now ? now : null} host={host} lead={lead} tried={tried.current === id} />;
}

/** O que se faz com a sala, igual nos dois ecrãs. */
function useRoomActs(room: Room, host: boolean, lead: boolean, inside: boolean) {
  const { id } = room, tune = useDo('tuneRoom'), rename = useDo('renameRoom'), end = useDo('closeRoom');
  const theme = async () => { const v = await ask({ title: t('Mudar o tema'), field: { label: t('Do que estão a falar agora?'), value: room.title }, yes: t('Guardar') }); if (typeof v === 'string' && v.trim()) rename.mutate({ id, title: v.trim().slice(0, 80) }); };
  const stop = async () => { if (await ask({ title: t('Acabar para todos?'), text: room.members.length > 1 ? t('Saem todos, e a conversa deixa de se ver.') : t('A sala fecha-se.'), bad: true, yes: t('Terminar') })) end.mutate({ id }); };
  const tapeIt = async () => { if (await ask({ title: t('Gravar este direto?'), text: t('Quem está na sala vê que está a ser gravado, e avisamos quem chegar antes de entrar. No fim, decides se guardas.'), yes: t('Gravar') })) await startTape(); };
  return { theme, stop, tapeIt, share: () => openShareLink(absolute(`/direto/${id}`), room.title), report: () => openReport(inside ? 'sala' : 'pessoa', inside ? id : room.host.id, room.host), slow: SLOW.map(([slow, name]) => ({ label: t(name), on: (room.slow ?? 0) === slow, run: () => tune.mutate({ id, slow }) })), canTheme: host, lead };
}
/** Corações a subir. Dois toques na imagem também mandam um. */
function useHearts(id: string) {
  const [list, setList] = useState<number[]>([]);
  useEffect(() => onLive((e) => { if (e.t === 'sala' && e.room === id && e.heart) { const k = Date.now() + Math.random(); setList((l) => [...l.slice(-12), k]); setTimeout(() => setList((l) => l.filter((x) => x !== k)), 1900); } }), [id]);
  return { hearts: <div aria-hidden className="dr-coracoes">{list.map((k) => <span key={k} style={{ right: (k * 1000) % 60 }}><Icon as={Heart} size={32} filled /></span>)}</div>, send: () => { feel('toque'); fire('heart', { id }); } };
}

/** Uma pessoa a falar numa sala de áudio: a cara, e a roda que respira com a voz. */
function Voz({ room, m, now }: { room: Room; m: Member; now: Session | null }) {
  const box = useRef<HTMLLIElement>(null), own = m.peer === now?.peer, loud = useVoice(own ? now?.cam : now?.remotes[m.peer]?.cam, m.mic, box);
  return <li ref={box} data-fala={loud ? '' : undefined}><span className="dr-roda"><Avatar who={m.person} size={80} />{!m.mic && <i><Icon as={Mic} size={14} /></i>}</span><b>{own ? t('Tu') : firstName(m.person.name)}</b><small>{room.host.id === m.person.id ? t('anfitrião') : !m.mic ? t('em silêncio') : loud ? t('a falar') : ''}</small></li>;
}
const speakers = (room: Room) => room.members.filter((m) => m.role !== 'ouvinte'), listeners = (room: Room) => room.members.filter((m) => m.role === 'ouvinte');
export function Roda({ room, now }: { room: Room; now: Session | null }) {
  const quiet = listeners(room); return <div className="dr-sala"><ul className="dr-vozes">{speakers(room).map((m) => <Voz key={m.peer} room={room} m={m} now={now} />)}</ul>{quiet.length > 0 && <div className="dr-ouvem"><p>{t('A ouvir')}</p><ul>{quiet.slice(0, 24).map((m) => <li key={m.peer}><Avatar who={m.person} size={40} />{m.hand && <i><Icon as={Hand} size={13} /></i>}<small>{m.peer === now?.peer ? t('Tu') : firstName(m.person.name)}</small></li>)}</ul>{quiet.length > 24 && <p>{t('e mais {n}', { n: quiet.length - 24 })}</p>}</div>}</div>;
}
const Stage = ({ room, now }: { room: Room; now: Session | null }) => { const list = speakers(room); return room.kind === 'sala' ? <Roda room={room} now={now} /> : list.length === 1 ? <Tile key={list[0]!.peer} room={room} m={list[0]!} now={now} bare /> : <Grelha n={list.length} gap={4}>{list.map((m) => <Tile key={m.peer} room={room} m={m} now={now} />)}</Grelha>; };
/** A quem pediu a palavra responde-se logo dali, pela ordem em que pediu. */
function Hands({ room, lead }: { room: Room; lead: boolean }) {
  const role = useDo('setRoomRole'), list = room.members.filter((m) => m.hand).sort((a, b) => (a.turn ?? 1e3) - (b.turn ?? 1e3)), first = list[0]; if (!lead || !first) return null;
  return <div role="status" className="dr-pede"><Avatar who={first.person} size={32} /><span><b>{firstName(first.person.name)}</b> {t('quer falar')}{list.length > 1 && <small>{plural(list.length - 1, 'pessoa a seguir', 'pessoas a seguir')}</small>}</span><Button small variant="yes" icon={Mic} disabled={role.isPending} onClick={() => role.mutate({ id: room.id, who: first.person.id, do: 'orador' })}>{t('Dar a palavra')}</Button></div>;
}
/** Quem pediu a palavra sabe em que lugar está, sem perguntar. */
const Turn = ({ m }: { m: Member | undefined }) => (m?.role === 'ouvinte' && m.hand ? <p role="status" className="dr-vez"><Icon as={Hand} size={16} />{m.turn && m.turn > 1 ? t('És o {n}.º a falar. Avisamos-te quando chegar a tua vez.', { n: m.turn }) : t('És a seguir. Quando te derem a palavra, o microfone liga-se.')}</p> : null);

/** Quem está: primeiro quem quer falar, depois quem fala, depois quem assiste. */
export function Gente({ room, host, lead }: { room: Room; host: boolean; lead: boolean }) {
  const { id } = room, role = useDo('setRoomRole'), tune = useDo('tuneRoom'), all = [...speakers(room).filter((m) => m.person.id !== room.host.id), ...listeners(room).sort((a, b) => (a.turn ?? 1e3) - (b.turn ?? 1e3))].sort((a, b) => Number(b.hand) - Number(a.hand));
  if (!all.length) return <Pad><Text kind="muted">{t('Ainda não chegou ninguém. Partilha a ligação com quem gostavas de ter aqui.')}</Text></Pad>;
  return <ul>{all.map((m) => <Row key={m.peer} lead={<Avatar who={m.person} size={40} />} title={<>{m.person.name} {m.hand && <Tag blue icon={Hand}>{m.turn ? t('{n}.º a pedir a palavra', { n: m.turn }) : t('quer falar')}</Tag>}{m.role === 'orador' && <Tag icon={Mic}>{t('a falar')}</Tag>}</>} to={`/perfil/${m.person.handle}`}>{lead && m.hand && <Button small icon={Mic} onClick={() => role.mutate({ id, who: m.person.id, do: 'orador' })}>{t('Dar a palavra')}</Button>}{lead && m.person.friendship !== 'eu' && <Menu label={t('Opções de {name}', { name: m.person.name })} items={[m.role === 'ouvinte' ? { label: t('Dar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'orador' }) } : { label: t('Tirar a palavra'), icon: Mic, run: () => role.mutate({ id, who: m.person.id, do: 'ouvinte' }) }, host && { label: room.co?.includes(m.person.id) ? t('Deixa de ajudar') : t('Pedir ajuda com a sala'), note: t('Pode dar a palavra e tratar dos comentários'), icon: ShieldCheck, on: !!room.co?.includes(m.person.id), run: () => tune.mutate({ id, co: m.person.id, on: !room.co?.includes(m.person.id) }) }, !room.co?.includes(m.person.id) && { label: room.hush?.includes(m.person.id) ? t('Deixar comentar') : t('Não deixar comentar'), icon: MessageCircleOff, on: !!room.hush?.includes(m.person.id), run: () => tune.mutate({ id, hush: m.person.id, on: !room.hush?.includes(m.person.id) }) }, { label: t('Tirar da sala'), icon: UserMinus, danger: true, run: () => role.mutate({ id, who: m.person.id, do: 'tirar' }) }]} />}</Row>)}</ul>;
}
const openCrowd = (id: string) => show((close) => <Crowd id={id} onClose={close} />);
function Crowd({ id, onClose }: { id: string; onClose: () => void }) { const { data: room } = useGetIf(true, 'getRoom', { id }), me = useMe(); useEffect(() => { if (room?.ended) onClose(); }, [room?.ended]); /* eslint-disable-line react-hooks/exhaustive-deps */ if (!room) return null; const host = room.host.id === me.id; return <Dialog title={t('Quem está ({n})', { n: count(room.members.length) })} onClose={onClose} foot={<Button variant="yes" icon={Share2} onClick={() => openShareLink(absolute(`/direto/${id}`), room.title)}>{t('Convidar mais gente')}</Button>}><Gente room={room} host={host} lead={room.lead ?? host} /></Dialog>; }
const Badge = ({ room }: { room: Room }) => <span className="dr-marca" data-sala={room.kind === 'sala' ? '' : undefined}><Icon as={room.kind === 'sala' ? AudioLines : Radio} size={13} />{room.kind === 'sala' ? t('Sala de áudio') : t('Em direto')}</span>;
const Taping = ({ room }: { room: Room }) => (room.taping ? <span role="status" className="dr-marca" data-grava=""><Icon as={Disc} size={13} />{t('A gravar')}</span> : null);

/** No telemóvel: a imagem toda, quem fala no topo e a conversa ao alcance do polegar. */
function Whole({ room, now, host, lead }: { room: Room; now: Session; host: boolean; lead: boolean }) {
  const me = useMe(), navigate = useNavigate(), box = useHold(true), act = useRoomActs(room, host, lead, true), { hearts, send } = useHearts(room.id), [view, setView] = useState<Which>('tudo'), [clear, setClear] = useState(false), mine = room.members.find((m) => m.person.id === me.id), listen = mine?.role === 'ouvinte', { phase } = usePhase(now, room), asks = asksOf(room).length, open = openAsks(room), tap = useRef(0);
  const out = host ? () => void act.stop() : leave, back = () => void (history.state?.idx > 0 ? navigate(-1) : navigate('/diretos'));
  useKeys(true, { escape: back, r: () => box.current?.querySelector<HTMLElement>('[data-reagir]')?.click() });
  // Um toque na imagem tira o que está por cima; dois mandam um coração.
  const touch = (e: { target: EventTarget; timeStamp: number }) => { if ((e.target as HTMLElement).closest('button, a, input, .dr-fundo, .dr-cimo')) return; if (e.timeStamp - tap.current < 320) { tap.current = 0; if (!lead) send(); return; } tap.current = e.timeStamp; setTimeout(() => { if (tap.current === e.timeStamp && room.kind !== 'sala') setClear((v) => !v); }, 330); };
  const more: Extras = [!listen && now.video && { icon: RefreshCw, name: t('Trocar de câmara'), run: flip }, { icon: Share2, name: t('Partilhar'), run: act.share }, { icon: Users, name: t('Quem está'), run: () => openCrowd(room.id) }, act.canTheme && { icon: Pencil, name: t('Mudar o tema'), run: () => void act.theme() }, lead && { icon: SlidersHorizontal, name: t('Ritmo dos comentários'), on: !!room.slow, run: () => openSlow(act.slow) }, ROOM_RECORDING_AVAILABLE && host && !now.recording && { icon: Disc, name: t('Gravar repetição'), run: () => void act.tapeIt() }, { icon: Settings2, name: t('Som, imagem e ligação'), run: openSetup }, !host && { icon: Flag, name: t('Denunciar'), run: act.report }];
  return <section ref={box} tabIndex={-1} aria-label={room.title} className="dr-tudo" data-sala={room.kind === 'sala' ? '' : undefined} data-limpo={clear ? '' : undefined} onClick={touch}>
    <div className="dr-palco"><Stage room={room} now={now} /><Waves room={room} />{hearts}</div>
    <header className="dr-cimo"><IconButton label={t('Continuar a ver o Lusorae')} icon={ChevronDown} size={24} onClick={back} /><Go to={`/perfil/${room.host.handle}`} className="dr-quem"><Avatar who={room.host} size={32} /><span><b>{room.title}</b><small>{host ? t('O teu direto') : room.host.name}</small></span></Go><button type="button" className="dr-conta" aria-label={t('Quem está ({n})', { n: count(room.members.length) })} onClick={() => openCrowd(room.id)}><Icon as={Users} size={16} />{count(room.members.length)}</button>
      <div className="dr-sinais"><Badge room={room} /><span><Clock from={room.at} /></span>{room.hearts > 0 && <span><Icon as={Heart} size={13} filled />{count(room.hearts)}</span>}<Taping room={room} />{(phase === 'fraca' || phase === 'voltar' || phase === 'sem-rede') && <span role="status">{phase === 'fraca' ? t('ligação fraquinha') : t('a tentar voltar…')}</span>}</div></header>
    <div className="dr-fundo"><Hands room={room} lead={lead} /><Turn m={mine} /><Pinned room={room} on />
      {asks > 0 && <button type="button" className="dr-so" aria-pressed={view === 'perguntas'} onClick={() => setView(view === 'tudo' ? 'perguntas' : 'tudo')}><Icon as={CircleHelp} size={16} />{open ? plural(open, 'pergunta por responder', 'perguntas por responder') : t('Perguntas')}</button>}
      <Lines room={room} on view={asks ? view : 'tudo'} empty={<p className="dr-ola">{host ? t('Já estás em direto. Diz olá a quem for chegando.') : t('Diz olá a {name}.', { name: firstName(room.host.name) })}</p>} />
      <Say room={room} on>{!lead && <Ato small icon={Heart} label={t('Mandar um coração')} say={t('Coração')} onClick={send} />}<WaveButton room={room.id} small /></Say>
      <div className="dr-comandos">{listen ? <HandAto room={room.id} hand={!!mine?.hand} ask /> : <><MicAto now={now} />{now.kind !== 'sala' && <CamAto now={now} />}</>}<Ato icon={Ellipsis} label={t('Mais opções')} say={t('Mais')} aria-haspopup="dialog" onClick={() => openMore(more)} /><EndAto now={now} run={out} /></div>
    </div>
  </section>;
}
const openSlow = (list: { label: string; on: boolean; run: () => void }[]) => show((close) => <Dialog title={t('Ritmo dos comentários')} onClose={close}><Stack gap={8}><Text kind="muted">{t('Com muita gente a escrever, uma espera entre comentários ajuda a ler.')}</Text>{list.map((x) => <Button key={x.label} full variant={x.on ? 'primary' : 'secondary'} aria-pressed={x.on} onClick={() => { x.run(); close(); }}>{x.label}</Button>)}</Stack></Dialog>);

/** No computador: o palco, os comandos por baixo, e ao lado a conversa e as pessoas. */
function Side({ room, now, host, lead, tried }: { room: Room; now: Session | null; host: boolean; lead: boolean; tried: boolean }) {
  const { id } = room, me = useMe(), act = useRoomActs(room, host, lead, !!now), { hearts, send } = useHearts(id), stage = useRef<HTMLDivElement>(null), [tab, setTab] = useState<'conversa' | 'gente'>('conversa'), mine = room.members.find((m) => m.person.id === me.id), listen = mine?.role === 'ouvinte', up = room.members.filter((m) => m.hand).length, out = host ? () => void act.stop() : leave;
  useKeys(!!now, { ...(!listen && now && { m: () => void setMic(!now.mic), ...(now.kind !== 'sala' && { c: () => void setVideo(!now.video) }) }), ...(listen && { h: () => fire('setMyRoom', { id, hand: !mine.hand }) }), r: () => stage.current?.querySelector<HTMLElement>('[data-reagir]')?.click(), ...(!lead && { l: send }) });
  const full = () => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen()), foot = (bar: ReactNode) => <div className="ch-barra dr-barra">{bar}</div>;
  return <Page title={room.title} sub={<Line gap={8} wrap><Go to={`/perfil/${room.host.handle}`}>{room.host.name}</Go><span>{plural(room.members.length, 'pessoa', 'pessoas')}</span>{room.hearts > 0 && <span>{plural(room.hearts, 'coração', 'corações')}</span>}</Line>} actions={<><Button icon={Share2} onClick={act.share}>{t('Partilhar')}</Button>{act.canTheme && <IconButton label={t('Mudar o tema')} icon={Pencil} onClick={() => void act.theme()} />}{lead && <Menu label={t('Tratar do direto')} icon={SlidersHorizontal} items={act.slow} />}{!host && <IconButton label={t('Denunciar')} icon={Flag} onClick={act.report} />}</>}>
    <div className="dr-lado"><div ref={stage} className="dr-teatro" data-sala={room.kind === 'sala' ? '' : undefined}>
      <div className="dr-palco" onDoubleClick={now && !lead ? send : undefined}><Stage room={room} now={now} /><Waves room={room} />{hearts}<div className="dr-sinais"><Badge room={room} /><span><Clock from={room.at} /></span><Taping room={room} /></div><Hands room={room} lead={lead && !!now} /><Turn m={mine} /></div>
      {now ? foot(<div className="ch-atos">{listen ? <HandAto room={id} hand={!!mine?.hand} ask /> : <><MicAto now={now} />{now.kind !== 'sala' && <CamAto now={now} />}</>}{!lead && <Ato icon={Heart} label={t('Mandar um coração')} say={t('Coração')} tecla="L" onClick={send} />}<WaveButton room={id} />{ROOM_RECORDING_AVAILABLE && host && !now.recording && <Ato icon={Disc} label={t('Gravar repetição')} say={t('Gravar')} onClick={() => void act.tapeIt()} />}<Ato icon={Settings2} label={t('Som, imagem e ligação')} say={t('Ajustes')} onClick={openSetup} />{document.fullscreenEnabled && <Ato icon={Expand} label={t('Ecrã inteiro')} say={t('Ecrã inteiro')} onClick={full} />}{host ? <Ato icon={Radio} label={t('Terminar para todos')} say={t('Terminar')} tom="nao" onClick={out} /> : <EndAto now={now} run={out} />}</div>)
        : foot(<Button variant="yes" onClick={() => call({ room: id })}>{tried ? t('Voltar a entrar') : t('Entrar')}</Button>)}
    </div>
    <aside className="dr-painel" style={INK}><div className="dr-filtro"><Segments label={t('Painel do direto')} value={tab} onChange={setTab} options={[['conversa', t('Conversa'), MessageCircle], ['gente', up ? t('Pessoas, {n} a pedir', { n: up }) : t('Pessoas ({n})', { n: count(room.members.length) }), Users]]} /></div>{tab === 'conversa' ? <Talk room={room} on={!!now} /> : <div className="dr-gente"><Gente room={room} host={host} lead={lead} /></div>}</aside></div>
  </Page>;
}

/** Depois de acabar: a repetição, se houver, ou o que ficou. A quem o fez, mostra as perguntas a que não deu tempo de responder. */
function Over({ room }: { room: Room }) {
  const me = useMe(), host = room.host.id === me.id, del = useDo('deleteRecord'), chat = useOpenChat(), was = tally.use(), seen = was?.id === room.id ? was : undefined, [mins] = useState(() => (seen ? Math.max(1, Math.round((Date.now() - seen.from) / 6e4)) : 0)), left = host ? asksOf(room).filter((l) => !l.done && l.who.id !== me.id) : [];
  const facts = [mins > 0 && [minutes(mins), t('em direto')], seen && seen.most > 1 && [count(seen.most), t('pessoas ao mesmo tempo')], room.hearts > 0 && [count(room.hearts), room.hearts === 1 ? t('coração') : t('corações')], room.lines.length > 0 && [count(room.lines.length), room.lines.length === 1 ? t('comentário') : t('comentários')]].filter((x): x is string[] => !!x);
  const erase = async () => { if (await ask({ title: t('Apagar a repetição?'), yes: t('Apagar'), danger: true })) del.mutate({ id: room.id }); };
  return <Page title={room.title} sub={t('{name}, {when}', { name: room.host.name, when: ago(room.at) })} actions={host && room.record && <Button variant="danger" icon={Trash2} onClick={() => void erase()}>{t('Apagar')}</Button>}>
    <Card>{room.record ? <Pad>{room.record.kind === 'audio' ? <Audio m={room.record} /> : <Video m={room.record} whole />}</Pad>
      : <Empty icon={room.kind === 'sala' ? AudioLines : Radio} title={host && seen ? t('O teu direto acabou') : t('Este direto já acabou')} action={<Line gap={8} wrap>{!host && <Button variant="primary" icon={MessageCircle} onClick={() => void chat(room.host.id)}>{t('Mandar mensagem a {name}', { name: firstName(room.host.name) })}</Button>}<GoButton to="/diretos">{t('Ver outros')}</GoButton></Line>}>{t('Não ficou gravado: foi de quem cá esteve.')}</Empty>}
      {facts.length > 0 && <dl className="dr-contas" style={INK}>{facts.map(([n, name]) => <div key={name}><dd>{n}</dd><dt>{name}</dt></div>)}</dl>}</Card>
    {left.length > 0 && <Card><Pad><Heading>{t('Ficou por responder')}</Heading><Text kind="muted">{t('Ainda vais a tempo de responder por mensagem.')}</Text></Pad><ul>{left.map((l) => <Row key={l.id} lead={<Avatar who={l.who} size={40} />} title={l.text} sub={l.who.name}><Button small onClick={() => void chat(l.who.id)}>{t('Responder')}</Button></Row>)}</ul></Card>}
    <Elsewhere />
  </Page>;
}
