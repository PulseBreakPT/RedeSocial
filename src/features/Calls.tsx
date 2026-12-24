import * as stylex from '@stylexjs/stylex';
import { Clapperboard, Expand, Hand, Mic, MicOff, Minimize2, MonitorOff, MonitorUp, Phone, PhoneOff, RefreshCw, Users, Video, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { Room } from '../../core/types';
import { rpc } from '../api/backend';
import { fire, useGetIf, useMe } from '../api/queries';
import { ring } from '../lib/audio';
import { t } from '../lib/i18n';
import { canShare, enter, hangUp, session, setMic, setScreen, setVideo, syncRoom, type Session } from '../lib/rtc';
import { firstName, plural, span } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Icon, IconButton } from '../ui/controls';
import { joined, ringing, wish } from './call-state';
import { callUrl } from './PlannedCalls';
import { CopyButton } from './ShareDialog';
import { openTogether, Together } from './Together';

const s = stylex.create({
  full: { position: 'fixed', inset: 0, zIndex: 30, display: 'flex', flexDirection: 'column', backgroundColor: '#131112', color: '#ffffff' }, top: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, paddingInline: 20, paddingTop: 'env(safe-area-inset-top)' }, title: { flexGrow: 1, fontWeight: 700, fontSize: 17 }, sub: { display: 'block', fontWeight: 400, fontSize: 14, color: '#c9c3c4', fontVariantNumeric: 'tabular-nums' },
  grid: { flexGrow: 1, minHeight: 0, display: 'grid', gap: 10, padding: { default: 16, [bp.phone]: 8 }, gridAutoRows: 'minmax(0, 1fr)' }, cols: (n: number) => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }), tile: { position: 'relative', overflow: 'hidden', display: 'grid', placeItems: 'center', borderRadius: 16, backgroundColor: '#282324', minHeight: 90 }, speak: { boxShadow: 'inset 0 0 0 3px #7f9dff' }, wide: { gridColumn: '1 / -1', gridRow: 'span 2' }, video: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }, whole: { objectFit: 'contain' }, mirror: { transform: 'scaleX(-1)' },
  tag: { position: 'absolute', left: 10, bottom: 10, display: 'flex', alignItems: 'center', gap: 6, paddingBlock: 4, paddingInline: 10, borderRadius: 20, backgroundColor: '#131112cc', color: '#ffffff', fontSize: 13, fontWeight: 600 }, bar: { display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 10, padding: 16, paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }, act: { width: 52, height: 52, borderRadius: '50%', color: '#ffffff', backgroundColor: { default: '#3a3436', ':hover': '#4b4447' } }, off: { color: '#131112', backgroundColor: { default: '#ffffff', ':hover': '#e6e2e3' } }, end: { backgroundColor: { default: '#c0392b', ':hover': '#a93226' } }, yes: { backgroundColor: { default: '#1f8a4c', ':hover': '#1a7440' } },
  mini: { position: 'fixed', zIndex: 20, left: { default: 24, [bp.phone]: 12 }, bottom: { default: 24, [bp.compact]: 'calc(84px + env(safe-area-inset-bottom))' }, display: 'flex', alignItems: 'center', gap: 8, padding: 8, paddingLeft: 14, borderRadius: 30, backgroundColor: '#1f1b1c', color: '#ffffff', boxShadow: c.float, fontSize: 14, fontWeight: 600 }, small: { width: 40, height: 40 }, ring: { position: 'fixed', zIndex: 31, top: 'max(16px, env(safe-area-inset-top))', left: '50%', translate: '-50% 0', width: 'min(420px, calc(100vw - 24px))', display: 'flex', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, backgroundColor: '#1f1b1c', color: '#ffffff', boxShadow: c.float },
});
function Screen({ stream, mirror, whole }: { stream: MediaStream; mirror?: boolean; whole?: boolean }) { const ref = useRef<HTMLVideoElement>(null); useEffect(() => { const v = ref.current!; v.srcObject = stream; void v.play().catch(() => {}); }, [stream]); return <video ref={ref} autoPlay muted playsInline {...stylex.props(s.video, whole && s.whole, mirror && s.mirror)} />; }
function Sound({ stream }: { stream: MediaStream }) { const ref = useRef<HTMLAudioElement>(null); useEffect(() => { const a = ref.current!, go = () => void a.play().catch(() => {}); a.srcObject = stream; go(); addEventListener('pointerdown', go, { once: true }); return () => removeEventListener('pointerdown', go); }, [stream]); return <audio ref={ref} autoPlay />; }
/** Contorno em quem está a falar. */
function useSpeaking(stream: MediaStream | undefined, on: boolean) {
  const [loud, setLoud] = useState(false);
  useEffect(() => { if (!stream?.getAudioTracks().length || !on || typeof AudioContext === 'undefined') { setLoud(false); return; } const x = new AudioContext(), a = x.createAnalyser(), src = x.createMediaStreamSource(stream), buf = new Uint8Array(a.fftSize = 512); src.connect(a); let quiet = 0; const k = setInterval(() => { a.getByteTimeDomainData(buf); let max = 0; for (const b of buf) max = Math.max(max, Math.abs(b - 128)); if (max > 12) { quiet = 0; setLoud(true); } else if (++quiet > 4) setLoud(false); }, 150); return () => { clearInterval(k); src.disconnect(); void x.close(); }; }, [stream, stream?.getAudioTracks().length, on]); return loud;
}
export function Tile({ room, m, now }: { room: Room; m: Room['members'][number]; now: Session | null }) {
  const own = m.peer === now?.peer, r = now?.remotes[m.peer], cam = own ? now?.cam : r?.cam, seen = !!cam && (own ? now!.video : m.cam) && cam.getVideoTracks().length > 0, loud = useSpeaking(cam, m.mic), wait = !own && !!now && !!r && r.state !== 'connected' && r.state !== 'disconnected';
  return <div {...stylex.props(s.tile, loud && s.speak)}>{seen ? <Screen stream={cam!} mirror={own} /> : <Avatar who={m.person} size={room.watch ? 56 : 84} />}<span {...stylex.props(s.tag)}>{!m.mic && <Icon as={MicOff} size={14} />}{m.hand && <Icon as={Hand} size={14} />}{own ? t('Tu') : firstName(m.person.name)}{wait && ` · ${t('a ligar…')}`}{!own && r?.state === 'disconnected' && ` · ${t('rede fraca')}`}{room.host.id === m.person.id && room.kind !== 'chamada' && ` · ${t('anfitrião')}`}</span></div>;
}
export function Shared({ room, now }: { room: Room; now: Session | null }) { const list = room.members.filter((m) => m.screen).map((m) => ({ m, x: m.peer === now?.peer ? now.screen : now?.remotes[m.peer]?.screen })); return list.map(({ m, x }) => x && <div key={m.peer} {...stylex.props(s.tile, s.wide)}><Screen stream={x} whole /><span {...stylex.props(s.tag)}><Icon as={MonitorUp} size={14} />{t('Ecrã de {name}', { name: firstName(m.person.name) })}</span></div>); }
export function Controls({ now, hand, small }: { now: Session; hand?: boolean | undefined; small?: boolean }) {
  const [front, setFront] = useState(true), look = small ? s.small : undefined;
  return <>{hand !== undefined ? <IconButton label={hand ? t('Baixar a mão') : t('Pedir a palavra')} icon={Hand} aria-pressed={hand} style={[s.act, look, hand && s.off]} onClick={() => fire('setMyRoom', { id: now.room, hand: !hand })} /> : <><IconButton label={now.mic ? t('Desligar o microfone') : t('Ligar o microfone')} icon={now.mic ? Mic : MicOff} aria-pressed={!now.mic} style={[s.act, look, !now.mic && s.off]} onClick={() => void setMic(!now.mic)} />{now.kind !== 'sala' && !small && <IconButton label={now.video ? t('Desligar a câmara') : t('Ligar a câmara')} icon={now.video ? Video : VideoOff} aria-pressed={!now.video} style={[s.act, !now.video && s.off]} onClick={() => void setVideo(!now.video)} />}{now.video && !small && <IconButton label={t('Trocar de câmara')} icon={RefreshCw} style={s.act} onClick={() => { setFront(!front); void setVideo(true, !front); }} />}{canShare() && now.kind !== 'sala' && !small && <IconButton label={now.screen ? t('Parar de mostrar o ecrã') : t('Mostrar o ecrã')} icon={now.screen ? MonitorOff : MonitorUp} style={[s.act, !!now.screen && s.off]} onClick={() => void setScreen(!now.screen)} />}</>}<IconButton label={now.kind === 'chamada' ? t('Desligar') : t('Sair')} icon={PhoneOff} style={[s.act, look, s.end]} onClick={() => void hangUp()} /></>;
}
function Clock({ from }: { from: number }) { const [, go] = useState(0); useEffect(() => { const k = setInterval(() => go((n) => n + 1), 1000); return () => clearInterval(k); }, []); return <>{span((Date.now() - from) / 1000)}</>; }

/** Vive por cima de todas as páginas: a chamada continua enquanto se navega. */
export function Calls() {
  const want = wish.use(), at = joined.use(), now = session.use(), called = ringing.use(), me = useMe(), { data: room } = useGetIf(at, 'getRoom', { id: at?.id ?? '' }), { pathname } = useLocation(), navigate = useNavigate(), again = useRef(0);
  useEffect(() => { if (want) { wish.set(null); if (want.room && want.room === ringing.get()) ringing.set(null); void enter(want).then(() => { const s = session.get(); if (s && (s.kind === 'direto' || s.kind === 'sala')) void navigate(`/direto/${s.room}`); }); } }, [want]);
  useEffect(() => { if (!room || !now || room.id !== now.room) return; syncRoom(room); if (!room.ended && !room.mine && Date.now() - again.current > 5000) { again.current = Date.now(); void (room.link ? rpc('enterCallLink', { code: room.link, peer: now.peer }) : rpc('joinRoom', { id: room.id, peer: now.peer })).catch(() => void hangUp(true)); } }, [room, now?.room]);
  // Passar de ouvinte a orador liga o microfone, com autorização de quem vai falar.
  const role = room?.members.find((m) => m.peer === now?.peer)?.role, was = useRef(role); useEffect(() => { if (was.current === 'ouvinte' && role === 'orador') void setMic(true); was.current = role; }, [role]);
  const page = !!at && pathname === `/direto/${at.id}`, talk = now?.kind === 'chamada' || now?.kind === 'voz', others = room?.members.filter((m) => m.peer !== now?.peer) ?? [], n = (room?.members.length ?? 1) + (room?.members.some((m) => m.screen) || room?.watch ? 1 : 0);
  return (
    <>
      {called && !at && <Ringing id={called} />}
      {now && Object.entries(now.remotes).map(([k, r]) => <span key={k}>{r.cam && <Sound stream={r.cam} />}{r.screen && r.screen.getAudioTracks().length > 0 && <Sound stream={r.screen} />}</span>)}
      {now && room && talk && !at?.small && <section role="dialog" aria-modal="true" aria-label={t('Chamada')} {...stylex.props(s.full)}>
        <header {...stylex.props(s.top)}><span {...stylex.props(s.title)}>{room.kind === 'chamada' && others.length === 1 && !room.link ? others[0]!.person.name : room.title}<span role="status" {...stylex.props(s.sub)}>{!others.length ? room.kind === 'voz' ? t('Estás só tu no canal') : room.link ? t('Estás só tu. Envia a ligação a quem quiseres.') : t('A chamar…') : <><Clock from={room.at} /> · {plural(room.members.length, 'pessoa', 'pessoas')}</>}</span></span>{room.link && <CopyButton small text={callUrl(room.link)}>{t('Copiar ligação')}</CopyButton>}<IconButton label={t('Continuar a navegar')} icon={Minimize2} style={s.act} onClick={() => joined.set((j) => j && { ...j, small: true })} /></header>
        <div {...stylex.props(s.grid, s.cols(n <= 1 ? 1 : n <= 4 ? 2 : innerWidth < 640 ? 2 : 3))}>{room.watch && <Together room={room} />}<Shared room={room} now={now} />{room.members.map((m) => <Tile key={m.peer} room={room} m={m} now={now} />)}</div><div {...stylex.props(s.bar)}>{room.mine !== 'ouvinte' && <IconButton label={t('Ver um vídeo em conjunto')} icon={Clapperboard} aria-pressed={!!room.watch} style={[s.act, !!room.watch && s.off]} onClick={() => openTogether(room.id)} />}<Controls now={now} /></div>
      </section>}
      {now && room && (talk ? at?.small : !page) && <section aria-label={t('Em curso')} {...stylex.props(s.mini)}><Icon as={talk ? Phone : Users} size={17} /><span>{talk && others[0] ? firstName(others[0].person.name) : room.title} · <Clock from={room.at} /></span><Controls now={now} small hand={role === 'ouvinte' ? !!room.members.find((m) => m.person.id === me.id)?.hand : undefined} /><IconButton label={t('Voltar à chamada')} icon={Expand} style={[s.act, s.small]} onClick={() => { if (talk) joined.set((j) => j && { ...j, small: false }); else void navigate(`/direto/${room.id}`); }} /></section>}
    </>
  );
}
function Ringing({ id }: { id: string }) {
  const { data: room } = useGetIf(id, 'getRoom', { id }), me = useMe(); useEffect(() => (me.settings.som ? ring() : undefined), [me.settings.som]); useEffect(() => { const k = setTimeout(() => ringing.set(null), 45_000); return () => clearTimeout(k); }, [id]); useEffect(() => { if (room?.ended) ringing.set(null); }, [room?.ended]);
  if (!room || room.ended) return null; const caller = room.host;
  return <section role="alertdialog" aria-label={t('{name} está a ligar', { name: caller.name })} {...stylex.props(s.ring)}><Avatar who={caller} size={52} /><span {...stylex.props(s.title)}>{caller.name}<span {...stylex.props(s.sub)}>{room.video ? t('Videochamada') : t('Chamada de voz')}</span></span><IconButton label={t('Recusar')} icon={PhoneOff} style={[s.act, s.end]} onClick={() => { ringing.set(null); fire('declineCall', { id }); }} /><IconButton label={t('Atender')} icon={room.video ? Video : Phone} style={[s.act, s.yes]} onClick={() => { ringing.set(null); void enter({ room: id, key: Date.now() }); }} /></section>;
}
