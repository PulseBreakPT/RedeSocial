// As chamadas: a chamar, a falar, a tocar, em pequeno e o fim. Vive por cima de todas as páginas.
import { Estado } from './chamada/Estado';
import { playBoard } from './chamada/mesa';
import { useRingback } from './chamada/som';
import { onLive } from '../layout/live';
import './calls.css';
import * as stylex from '@stylexjs/stylex';
import { ChevronDown, Clapperboard, Ellipsis, Expand, Hand, LayoutGrid, Maximize2, MessageCircle, MessageSquareReply, Mic, MicOff, Minimize2, MonitorUp, MonitorX, Phone, PhoneOff, UserRoundX, Pin, RefreshCw, Settings2, UserRound, Users, Video, VideoOff, Volume2, VolumeX, X, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { Chat, Person, Room } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, useGetIf, useMe, type Failure } from '../api/queries';
import { ring } from '../lib/audio';
import { t } from '../lib/i18n';
import { canPickOut, canShare, enter, gear, hangUp, session, setMic, setVideo, shareScreen, stopSharing, syncRoom, type Session } from '../lib/rtc';
import { firstName, plural, span } from '../lib/util';
import { voices } from '../lib/voices';
import { useHabit } from '../lib/view';
import { night } from '../theme/themes';
import { Avatar, Icon, IconButton } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Sr } from '../ui/kit';
import { Menu, type Items } from '../ui/Menu';
import { RowsSkeleton } from '../ui/Skeleton';
import { doSino, pinga } from '../ui/gota';
import { toast } from '../ui/toast';
import { call, joined, ringing, wish } from './call-state';
import { ChatFace } from './ChatFace';
import { INK } from './ink';
import { paper } from './paper';
import { callUrl, visitUrl } from './PlannedCalls';
import { CopyButton } from './ShareDialog';
import { openTogether, Together } from './Together';
import { WaveButton, Waves } from './Waves';

const Porta = lazy(() => import('./chamada/Porta').then((m) => ({ default: m.Porta })));
const Conversa = lazy(() => import('./Thread').then((m) => ({ default: m.Thread })));
/** Um comando da chamada: o círculo com o desenho e, por baixo, o nome curto. */
export function Act({ label, short, icon, tone, only, ...rest }: { label: string; short: string; icon: LucideIcon; tone?: 'fora' | 'on' | 'sim' | 'nao' | false | undefined; only?: boolean | undefined } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button data-ui-chrome type="button" className="u-b" aria-label={label} data-dica={only ? label : undefined} data-tom={tone || undefined} data-so={only || undefined} {...rest}><i><Icon as={icon} size={only ? 20 : 24} /></i><em aria-hidden>{short}</em></button>;
}
const Round = ({ label, icon, ...rest }: { label: string; icon: LucideIcon } & ButtonHTMLAttributes<HTMLButtonElement>) => <button data-ui-chrome type="button" className="u-r" aria-label={label} data-dica={label} {...rest}><Icon as={icon} size={22} /></button>;
const tint = (tone: number) => paper(tone).paper;
function Screen({ stream, mirror }: { stream: MediaStream; mirror?: boolean }) { const ref = useRef<HTMLVideoElement>(null); useEffect(() => { const v = ref.current!; v.srcObject = stream; void v.play().catch(() => {}); }, [stream]); return <video ref={ref} autoPlay muted playsInline data-espelho={mirror || undefined} />; }
function Sound({ stream, who }: { stream: MediaStream; who: string | undefined }) { const ref = useRef<HTMLAudioElement>(null), { out } = gear.use(), loud = voices.use()[who ?? ''] ?? 100; useEffect(() => { const a = ref.current!; a.volume = loud / 100; a.muted = !loud; }, [loud]); useEffect(() => { const a = ref.current!, go = () => void a.play().catch(() => {}); a.srcObject = stream; if (out && canPickOut()) void (a as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(out).catch(() => {}); go(); addEventListener('pointerdown', go, { once: true }); return () => removeEventListener('pointerdown', go); }, [stream, out]); return <audio ref={ref} autoPlay />; }
/** Contorno em quem está a falar. */
export function useSpeaking(stream: MediaStream | undefined, on: boolean) {
  const [loud, setLoud] = useState(false);
  useEffect(() => { if (!stream?.getAudioTracks().length || !on || typeof AudioContext === 'undefined') { setLoud(false); return; } const x = new AudioContext(), a = x.createAnalyser(), src = x.createMediaStreamSource(stream), buf = new Uint8Array(a.fftSize = 512); src.connect(a); let quiet = 0; const k = setInterval(() => { a.getByteTimeDomainData(buf); let max = 0; for (const b of buf) max = Math.max(max, Math.abs(b - 128)); if (max > 12) { quiet = 0; setLoud(true); } else if (++quiet > 4) setLoud(false); }, 150); return () => { clearInterval(k); src.disconnect(); void x.close(); }; }, [stream, stream?.getAudioTracks().length, on]); return loud;
}
export function Tile({ room, m, now, big, small, onPin, onSay }: { room: Room; m: Room['members'][number]; now: Session | null; big?: boolean; /** Numa janela pequena ou na tira: cara mais pequena. */ small?: boolean; onPin?: (() => void) | undefined; /** Começou a falar. */ onSay?: (() => void) | undefined }) {
  const own = m.peer === now?.peer, r = now?.remotes[m.peer], cam = own ? now?.cam : r?.cam, seen = !!cam && (own ? now!.video : m.cam) && cam.getVideoTracks().length > 0, loud = useSpeaking(cam, m.mic), quiet = voices.use()[m.person.id] === 0 && !own, wait = !own && !!now && !!r && r.state !== 'connected' && r.state !== 'disconnected';
  useEffect(() => { if (loud) onSay?.(); }, [loud]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={`u-cara ${tint(m.person.tone)}`} data-fala={loud || undefined} onDoubleClick={onPin}>{seen ? <Screen stream={cam!} mirror={own} /> : <span className="u-halo"><Avatar who={m.person} size={small ? 60 : room.watch ? 48 : 128} /></span>}<span className="u-legenda">{big && <Icon as={Pin} size={14} />}{!m.mic && <Icon as={MicOff} size={14} />}{quiet && <><Icon as={VolumeX} size={14} /><Sr>{t('Sem som para ti')}</Sr></>}{m.hand && <Icon as={Hand} size={14} />}{own ? t('Tu') : firstName(m.person.name)}{wait && `, ${t('a ligar…')}`}{!own && r?.state === 'disconnected' && `, ${t('rede fraca')}`}{room.host.id === m.person.id && room.kind !== 'chamada' && `, ${t('anfitrião')}`}{m.guest && `, ${t('sem conta')}`}{m.share && <Icon as={MonitorUp} size={14} />}</span>{onPin && <button type="button" className="u-aumenta" aria-label={big ? t('Voltar ao tamanho normal') : t('Pôr {name} em grande', { name: own ? t('o teu vídeo') : firstName(m.person.name) })} aria-pressed={!!big} onClick={onPin}><Icon as={big ? Minimize2 : Maximize2} size={18} /></button>}</div>;
}
/** O ecrã de alguém: inteiro, sem cortar nada. */
function Shared({ m, now }: { m: Room['members'][number]; now: Session }) {
  const own = m.peer === now.peer, stream = own ? now.share : now.remotes[m.peer]?.share, who = own ? t('Estás a mostrar o teu ecrã') : t('Ecrã de {name}', { name: firstName(m.person.name) }), box = useRef<HTMLDivElement>(null);
  return <div ref={box} className="u-cara u-mostra">{stream && !own ? <Screen stream={stream} /> : <span className="u-halo" role="status"><Icon as={MonitorUp} size={48} /><strong>{own ? t('Os outros estão a ver o teu ecrã') : t('A receber o ecrã…')}</strong>{own && <button type="button" onClick={() => void stopSharing()}>{t('Parar de mostrar')}</button>}</span>}<span className="u-legenda">{who}</span>{!own && stream && document.fullscreenEnabled && <button type="button" className="u-aumenta" aria-label={t('Ver o ecrã inteiro')} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : box.current!.requestFullscreen()).catch(() => {})}><Icon as={Maximize2} size={18} /></button>}</div>;
}
type Corner = 'bd' | 'be' | 'cd' | 'ce';
/** A minha imagem numa chamada a dois: arrasta-se e pousa no canto mais próximo. As setas fazem o mesmo. */
function Own({ children }: { children: ReactNode }) {
  const [at, setAt] = useHabit<Corner>('chamada-canto', 'bd', ['bd', 'be', 'cd', 'ce']), [by, setBy] = useState<{ x: number; y: number }>(), from = useRef<{ x: number; y: number }>(null), box = useRef<HTMLDivElement>(null);
  const drop = () => { const el = box.current, area = el?.offsetParent?.getBoundingClientRect(); from.current = null; if (!el || !area || !by) return setBy(undefined); const r = el.getBoundingClientRect(); setAt(`${r.top + r.height / 2 - area.top > area.height / 2 ? 'b' : 'c'}${r.left + r.width / 2 - area.left > area.width / 2 ? 'd' : 'e'}` as Corner); setBy(undefined); };
  return <div ref={box} className="u-eu" role="group" tabIndex={0} aria-label={t('A tua imagem. As setas mudam-na de canto.')} data-sem-gesto data-canto={at} data-mao={by ? '' : undefined} style={by && { translate: `${by.x}px ${by.y}px` }}
    onPointerDown={(e) => { if (e.button || (e.target as HTMLElement).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY }; }} onPointerMove={(e) => { if (from.current) setBy({ x: e.clientX - from.current.x, y: e.clientY - from.current.y }); }} onPointerUp={drop} onPointerCancel={drop}
    onKeyDown={(e) => { if (e.target !== e.currentTarget) return; const to = { ArrowLeft: at[0] + 'e', ArrowRight: at[0] + 'd', ArrowUp: 'c' + at[1], ArrowDown: 'b' + at[1] }[e.key]; if (to) { e.preventDefault(); setAt(to as Corner); } }}>{children}</div>;
}
/** Enquanto ninguém atende, vê-se a quem se está a ligar. Com a câmara ligada, a minha imagem fica por trás. */
export function Dialing({ chat, now }: { chat: Chat; now: Session }) {
  const cam = now.video && now.cam?.getVideoTracks().length ? now.cam : undefined;
  return <div className={`u-chama ${tint(chat.people[0]?.tone ?? chat.tone)}`} data-imagem={!!cam || undefined}>{cam && <Screen stream={cam} mirror />}<span className="u-pulsa"><i /><i /><span><ChatFace chat={chat} size={128} /></span></span><strong>{chat.name}</strong><small role="status">{t('A chamar…')}</small></div>;
}
const setup = () => void import('./CallSetup').then((m) => m.openCallSetup(), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')));
/** O que se usa de vez em quando numa chamada fica atrás de «Mais». */
export function CallExtras({ now, more = [] }: { now: Session; more?: Items }) {
  const [front, setFront] = useState(true);
  return <Menu label={t('Mais opções da chamada')} items={[now.video && { label: t('Trocar de câmara'), icon: RefreshCw, run: () => { setFront(!front); void setVideo(true, !front); } }, ...more, { label: t('Som, imagem e ligação'), icon: Settings2, run: setup }]} trigger={(open, on) => <Act label={t('Mais opções da chamada')} short={t('Mais')} icon={Ellipsis} aria-haspopup="menu" aria-expanded={on} onClick={open} />} />;
}
export function Controls({ now, hand, small }: { now: Session; hand?: boolean | undefined; small?: boolean }) {
  return <>{hand !== undefined ? <Act only={small} label={hand ? t('Baixar a mão') : t('Pedir a palavra')} short={hand ? t('Baixar') : t('Falar')} icon={Hand} aria-pressed={hand} tone={hand && 'on'} onClick={() => fire('setMyRoom', { id: now.room, hand: !hand })} /> : <><Act only={small} label={now.mic ? t('Desligar o microfone') : t('Ligar o microfone')} short={now.mic ? t('Microfone') : t('Sem som')} icon={now.mic ? Mic : MicOff} aria-pressed={!now.mic} tone={!now.mic && 'fora'} onClick={() => void setMic(!now.mic)} />{now.kind !== 'sala' && !small && <Act label={now.video ? t('Desligar a câmara') : t('Ligar a câmara')} short={t('Câmara')} icon={now.video ? Video : VideoOff} aria-pressed={!now.video} tone={!now.video && 'fora'} onClick={() => void setVideo(!now.video)} />}</>}</>;
}
export const Leave = ({ now, small }: { now: Session; small?: boolean }) => <Act only={small} label={now.kind === 'chamada' ? t('Desligar') : t('Sair')} short={now.kind === 'chamada' ? t('Desligar') : t('Sair')} icon={PhoneOff} tone="nao" onClick={() => void hangUp()} />;
function Clock({ from }: { from: number }) { const [, go] = useState(0); useEffect(() => { const k = setInterval(() => go((n) => n + 1), 1000); return () => clearInterval(k); }, []); return <>{span((Date.now() - from) / 1000)}</>; }

/** Vive por cima de todas as páginas: a chamada continua enquanto se navega. */
export function Calls() {
  const want = wish.use(), at = joined.use(), now = session.use(), called = ringing.use(), me = useMe(), { data:room,dataUpdatedAt,error,errorUpdatedAt }=useGetIf(at,'getRoom',{id:at?.id??''}),{pathname}=useLocation(),navigate=useNavigate();
  useEffect(() => { if (want) { wish.set(null); if (want.room && want.room === ringing.get()) ringing.set(null); void enter(want).then(() => { const s = session.get(); if (s && (s.kind === 'direto' || s.kind === 'sala')) void navigate(`/direto/${s.room}`); }); } }, [want]);
  // A perda de um lugar não é um pedido de reentrada. Uma nova entrada exige ação da pessoa.
  useEffect(()=>{if(!now||at?.id!==now.room)return;if(error&&errorUpdatedAt>=now.openedAt&&!(error as Failure).offline){void hangUp(true,true);return;}if(room&&room.id===now.room&&dataUpdatedAt>=now.openedAt)syncRoom(room);},[room,dataUpdatedAt,error,errorUpdatedAt,now?.room,now?.peer,at?.id]);
  // Passar de ouvinte a orador liga o microfone, com autorização de quem vai falar.
  const role = room?.members.find((m) => m.peer === now?.peer)?.role, was = useRef(role); useEffect(() => { if (was.current === 'ouvinte' && role === 'orador') void setMic(true); was.current = role; }, [role]);
  const [large, setLarge] = useState<string>(), [view, setView] = useHabit<'mosaico' | 'orador'>('chamada', 'mosaico', ['mosaico', 'orador']), main = room?.members.find((m) => m.peer === large)?.peer, order = room?.members.slice().sort((a, b) => Number(b.peer === main) - Number(a.peer === main)) ?? [];
  const page = !!at && pathname === `/direto/${at.id}`, talk = now?.kind === 'chamada' || now?.kind === 'voz', others = room?.members.filter((m) => m.peer !== now?.peer) ?? [], rest = (room?.members.length ?? 1) - (main ? 1 : 0);
  const alone = !!now && room?.kind === 'chamada' && !!room.chat && !room.link && !others.length, { data: chats } = useGetIf(alone, 'getChats'), dial = alone && !room.watch ? chats?.find((x) => x.id === room.chat) : undefined;
  const screen = talk ? room?.members.find((m) => m.share) : undefined, one = talk && others.length === 1 && !room?.watch && !screen && (room?.members.length ?? 0) === 2, self = room?.members.find((m) => m.peer === now?.peer), [talking, setTalking] = useState(false), chat = room?.chat; useEffect(() => setTalking(false), [at?.id]);
  /** Numa sala de voz sem câmaras não há nada para ver: em pequeno fica só a barra. */ const looks = room?.kind !== 'voz' || room.members.some((m) => m.cam || m.share);
  // A mesa de sons ouve-se em qualquer página, não só com a chamada em grande.
  useEffect(() => now ? onLive((m) => { if (m.t === 'sala' && m.room === now.room && m.sound) playBoard(m.sound.s); }) : undefined, [now?.room]); // eslint-disable-line react-hooks/exhaustive-deps
  useRingback(!!dial && me.settings.som);
  // Quando a chamada acaba, diz quanto durou e deixa ligar outra vez ou escrever.
  const [over, setOver] = useState<Over>(), last = useRef<Over>(undefined); if (now && room && now.room === room.id && room.kind === 'chamada' && others.length) last.current = { who: others.map((m) => m.person), title: others.length === 1 ? others[0]!.person.name : room.title, from: room.at, video: room.video, ...(chat && { chat }) };
  useEffect(() => { if (now) return setOver(undefined); const x = last.current; last.current = undefined; if (x) setOver({ ...x, secs: (Date.now() - x.from) / 1000 }); }, [!!now]); // eslint-disable-line react-hooks/exhaustive-deps
  const swap = one && main === now?.peer, first = one ? (swap ? self : others[0]) : undefined, second = one ? (swap ? others[0] : self) : undefined, pin = (peer: string) => () => { setView('mosaico'); setLarge(peer === main ? undefined : peer); }, tile = (m: Room['members'][number], small?: boolean) => <Tile key={m.peer} room={room!} m={m} now={now} big={m.peer === main} small={!!small} onPin={room!.members.length > 1 ? pin(m.peer) : undefined} onSay={view === 'orador' && room!.members.length > 2 && m.peer !== now?.peer ? () => setLarge(m.peer) : undefined} />;
  const lead = !!room && (!!main || !!room.watch || !!screen), back = () => { if (talk) joined.set((j) => j && { ...j, small: false }); else void navigate(`/direto/${room!.id}`); };
  return (
    <>
      {called && !at && <Ringing id={called} />}
      {over && !at && <Ended x={over} onClose={() => setOver(undefined)} />}
      {now && Object.entries(now.remotes).map(([k, r]) => <span key={k}>{r.cam && <Sound stream={r.cam} who={room?.members.find((m) => m.peer === k)?.person.id} />}</span>)}
      {now && room && talk && !at?.small && <section data-breu role="dialog" aria-modal="true" aria-label={t('Chamada')} className={`u-ecra ${stylex.props(night).className ?? ''}`} style={INK}>
        <div className="u-palco">
          <header className="u-topo"><Round label={t('Continuar a ver o Lusorae')} icon={ChevronDown} onClick={() => joined.set((j) => j && { ...j, small: true })} /><span className="u-nome">{!dial && <>{one && <Avatar who={others[0]!.person} size={40} />}<span><strong>{room.kind === 'chamada' && others.length === 1 && !room.link ? others[0]!.person.name : room.title}</strong><small role="status" data-viva={!!others.length || undefined}>{!others.length ? room.kind === 'voz' ? t('Para já, estás só tu no canal') : room.link ? t('Para já, estás só tu') : t('A chamar…') : <span><Clock from={room.at} />{!one && `, ${plural(room.members.length, 'pessoa', 'pessoas')}`}</span>}</small></span></>}</span>{room.link && <span className="u-copia"><CopyButton small text={room.door ? visitUrl(room.door) : callUrl(room.link)}>{t('Copiar ligação')}</CopyButton></span>}{room.members.length > 2 && <Round label={view === 'orador' ? t('Ver todos do mesmo tamanho') : t('Pôr em grande quem fala')} icon={view === 'orador' ? LayoutGrid : UserRound} aria-pressed={view === 'orador'} onClick={() => { setLarge(undefined); setView(view === 'orador' ? 'mosaico' : 'orador'); }} />}</header>
          <Estado now={now} room={room} /><Waves room={room} />
          {dial ? <Dialing chat={dial} now={now} /> : first && second ? <div className="u-dois">{tile(first)}<Own>{tile(second, true)}</Own></div> : <div className="u-grelha" data-grande={lead || undefined} style={{ '--n': rest <= 1 ? 1 : innerWidth < 640 ? (rest === 2 ? 1 : 2) : rest <= 4 ? 2 : 3 } as CSSProperties}>{lead ? <><div className="u-grande">{room.watch ? <Together room={room} /> : screen && !main ? <Shared m={screen} now={now} /> : tile(order[0]!)}</div><div className="u-tira">{(room.watch || !main ? order : order.slice(1)).map((m) => tile(m, true))}</div></> : order.map((m) => tile(m, order.length > 6))}</div>}
          <div className="u-barra"><Controls now={now} /><WaveButton room={room.id} board />{chat && <Act label={talking ? t('Fechar a conversa') : t('Abrir a conversa')} short={t('Conversa')} icon={MessageCircle} aria-expanded={talking} tone={talking && 'on'} onClick={() => setTalking(!talking)} />}{canShare() && !dial && <Act label={now.share ? t('Parar de mostrar o ecrã') : t('Mostrar o meu ecrã')} short={now.share ? t('Parar') : t('Ecrã')} icon={now.share ? MonitorX : MonitorUp} aria-pressed={!!now.share} tone={!!now.share && 'on'} onClick={() => void (now.share ? stopSharing() : shareScreen())} />}<CallExtras now={now} more={room.mine !== 'ouvinte' ? [others.length > 0 && { label: t('Volume de cada pessoa'), icon: Volume2, run: () => void import('./chamada/Volume').then((m) => m.openVolumes(others.map((k) => k.person)), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))) }, ...(room.knocking ? others.filter((m) => m.guest).map((m) => ({ label: t('Tirar {name} da chamada', { name: m.person.name }), icon: UserRoundX, danger: true, run: () => fire('roomGuest', { id: room.id, guest: m.person.id.slice(7), do: 'recusar' }) })) : []), { label: t('Ver um vídeo em conjunto'), icon: Clapperboard, on: !!room.watch, run: () => openTogether(room.id) }] : []} /><i aria-hidden className="u-divide" /><Leave now={now} /></div>
        </div>
        {talking && chat && <aside className="u-lado" aria-label={t('Conversa da chamada')}><Suspense fallback={<RowsSkeleton />}><Conversa id={chat} compact header={() => <header><h2>{t('Conversa')}</h2><IconButton label={t('Fechar a conversa ao lado')} icon={X} onClick={() => setTalking(false)} /></header>} /></Suspense></aside>}
      </section>}
      {now && room && (talk ? at?.small : !page) && <section aria-label={t('Estás numa chamada')} className="u-mini" data-so-voz={!looks || undefined}>{talk && looks && <div className="u-mini-ecra" onClick={back}>{others[0] ? <Tile room={room} m={others[0]} now={now} small /> : self && <Tile room={room} m={self} now={now} small />}</div>}<div className="u-mini-pe"><span>{!talk && <Icon as={Users} size={17} />}<span>{talk && others[0] ? firstName(others[0].person.name) : dial?.name ?? room.title}</span><small>{dial ? t('A chamar…') : <Clock from={room.at} />}</small></span><Controls now={now} small hand={role === 'ouvinte' ? !!room.members.find((m) => m.person.id === me.id)?.hand : undefined} /><Act only label={t('Voltar à chamada')} short={t('Voltar')} icon={Expand} onClick={back} /><Leave now={now} small /></div></section>}
      {now && room && !!room.knocking?.length && <Suspense fallback={null}><Porta room={room} /></Suspense>}
    </>
  );
}
interface Over { who: Person[]; title: string; from: number; secs?: number; chat?: string; video: boolean }
/** O fim da chamada: quanto durou, e dois caminhos. Sai sozinho ao fim de pouco tempo. */
function Ended({ x, onClose }: { x: Over; onClose: () => void }) {
  const navigate = useNavigate(), [stay, setStay] = useState(false); useEffect(() => { if (stay) return; const k = setTimeout(onClose, 9000); return () => clearTimeout(k); }, [stay]); // eslint-disable-line react-hooks/exhaustive-deps
  return <section role="status" aria-label={t('Chamada terminada')} className="u-fim" onPointerEnter={() => setStay(true)} onPointerLeave={() => setStay(false)} onFocus={() => setStay(true)} onBlur={() => setStay(false)}><Round label={t('Fechar')} icon={X} onClick={onClose} />{x.who.length === 1 ? <Avatar who={x.who[0]!} size={80} /> : <Faces who={x.who} size={48} />}<strong>{x.title}</strong><small>{t('Falaram durante {time}', { time: span(x.secs ?? 0) })}</small>{x.chat && <div><button type="button" onClick={() => { onClose(); call({ kind: 'chamada', chat: x.chat!, video: x.video }); }}>{t('Ligar outra vez')}</button><button type="button" onClick={() => { onClose(); void navigate(`/mensagens/${x.chat}`); }}>{t('Escrever')}</button></div>}</section>;
}
const cai = pinga(doSino);
function Ringing({ id }: { id: string }) {
  const { data: room } = useGetIf(id, 'getRoom', { id }), me = useMe(); const loud = me.settings.som && (me.settings.sossego ?? 0) < Date.now(); useEffect(() => (loud ? ring() : undefined), [loud]); useEffect(() => { const k = setTimeout(() => ringing.set(null), 45_000); return () => clearTimeout(k); }, [id]); useEffect(() => { if (room?.ended) ringing.set(null); }, [room?.ended]);
  const [say, setSay] = useState(false); if (!room || room.ended) return null; const caller = room.host;
  // Recusar com uma palavra: a pessoa fica a saber porquê, sem ter de ir às mensagens.
  const answer = async (text: string) => { ringing.set(null); fire('declineCall', { id }); try { await rpc('sendMessage', { chat: room.chat ?? (await rpc('openChat', { who: caller.id })).id, text }); toast(t('A mensagem já seguiu para {name}.', { name: firstName(caller.name) })); } catch (e) { toast((e as Error).message); } };
  return <section ref={cai} data-breu role="alertdialog" aria-label={t('{name} está a ligar', { name: caller.name })} className={`u-toca ${tint(caller.tone)}`}><span className="u-pulsa"><i /><i /><span><Avatar who={caller} size={128} /></span></span><strong>{caller.name}</strong><small><Icon as={room.video ? Video : Phone} size={18} />{room.video ? t('Videochamada') : t('Chamada de voz')}</small>
    {say && <span role="group" aria-label={t('Responder com uma mensagem')} className="u-frases">{[t('Já te ligo!'), t('Agora não me dá jeito. Ligo-te mais logo.'), t('Podes mandar mensagem?')].map((x) => <button key={x} type="button" onClick={() => void answer(x)}>{x}</button>)}</span>}
    <span className="u-escolhas"><Act label={t('Recusar')} short={t('Recusar')} icon={PhoneOff} tone="nao" onClick={() => { ringing.set(null); fire('declineCall', { id }); }} /><Act label={t('Responder com uma mensagem')} short={t('Mensagem')} icon={MessageSquareReply} aria-expanded={say} onClick={() => setSay(!say)} /><Act label={t('Atender')} short={t('Atender')} icon={room.video ? Video : Phone} tone="sim" onClick={() => { ringing.set(null); void enter({ room: id, key: Date.now() }); }} /></span></section>;
}
