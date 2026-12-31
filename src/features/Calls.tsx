import { ChevronDown, Expand, Link2, Phone, Unplug, Users, VideoOff, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { Chat, Person, Room } from '../../core/types';
import { useGetIf, useMe, type Failure } from '../api/queries';
import { t } from '../lib/i18n';
import { blurs, canPickOut, enter, gear, hangUp, session, setBlur, setMic, setVideo, syncRoom, type Session } from '../lib/rtc';
import { store } from '../lib/store';
import { useHabit } from '../lib/view';
import { firstName, span } from '../lib/util';
import { Avatar, Icon, IconButton } from '../ui/controls';
import { joined, ringing, wish } from './call-state';
import { ChatFace } from './ChatFace';
import { useCorner, type Corner } from './chamada/canto';
import { CallBar, EndAto, flip, HandAto, howMany, invite, leave, MicAto, mineToEnd, openPeople, useHold, useKeys, useTick } from './chamada/Comandos';
import type { Last } from './chamada/Fim';
import { usePhase, type Phase } from './chamada/ligacao';
import { Dialing, Duo, Grelha, Screen, seenBy, Tile } from './chamada/Palco';
import { useRingback } from './chamada/som';
import { Ringing } from './chamada/Tocar';
import './chamada/chamada.css';
import { Together } from './Together';
import { Waves } from './Waves';

export { Dialing, flip };
function Sound({ stream }: { stream: MediaStream }) { const ref = useRef<HTMLAudioElement>(null), { out } = gear.use(); useEffect(() => { const a = ref.current!, go = () => void a.play().catch(() => {}); a.srcObject = stream; if (out && canPickOut()) void (a as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(out).catch(() => {}); go(); addEventListener('pointerdown', go, { once: true }); return () => removeEventListener('pointerdown', go); }, [stream, out]); return <audio ref={ref} autoPlay />; }
function Clock({ from }: { from: number }) { useTick(); return <>{span((Date.now() - from) / 1000)}</>; }

const SAYS: Partial<Record<Phase, [typeof Wifi, string]>> = { ligar: [Wifi, 'A ligar…'], fraca: [Wifi, 'A ligação está fraquinha.'], voltar: [Unplug, 'A ligação falhou. Estamos a tentar voltar…'], voltaste: [Wifi, 'Voltaste! Já se ouvem outra vez.'], 'sem-rede': [WifiOff, 'Estás sem rede. Assim que voltar, a chamada continua.'] };
/** O que se passa com a ligação, só quando há o que dizer, e o que costuma ajudar. */
export function State({ phase, now }: { phase: Phase; now: Session }) {
  const says = SAYS[phase]; return <div role="status" className="ch-estado" data-fase={phase}>{says && <span><Icon as={says[0]} size={16} />{t(says[1])}{phase === 'fraca' && now.video && <button type="button" onClick={() => void setVideo(false)}><Icon as={VideoOff} size={16} />{t('Ficar só com voz')}</button>}</span>}</div>;
}

/** Vive por cima de todas as páginas: a chamada continua enquanto se navega. */
export function Calls() {
  const want = wish.use(), at = joined.use(), now = session.use(), called = ringing.use(), me = useMe(), { data:room,dataUpdatedAt,error,errorUpdatedAt }=useGetIf(at,'getRoom',{id:at?.id??''}),{pathname}=useLocation(),navigate=useNavigate();
  useEffect(() => { if (want) { wish.set(null); if (want.room && want.room === ringing.get()) ringing.set(null); void enter(want).then(() => { const s = session.get(); if (s && (s.kind === 'direto' || s.kind === 'sala')) void navigate(`/direto/${s.room}`); }); } }, [want]);
  // A perda de um lugar não é um pedido de reentrada. Uma nova entrada exige ação da pessoa.
  useEffect(()=>{if(!now||at?.id!==now.room)return;if(error&&errorUpdatedAt>=now.openedAt&&!(error as Failure).offline){void hangUp(true,true);return;}if(room&&room.id===now.room&&dataUpdatedAt>=now.openedAt)syncRoom(room);},[room,dataUpdatedAt,error,errorUpdatedAt,now?.room,now?.peer,at?.id]);
  // Passar de ouvinte a orador liga o microfone, com autorização de quem vai falar.
  const role = room?.members.find((m) => m.peer === now?.peer)?.role, was = useRef(role); useEffect(() => { if (was.current === 'ouvinte' && role === 'orador') void setMic(true); was.current = role; }, [role]);
  // Quem pediu o fundo desfocado antes de entrar entra já com ele.
  useEffect(() => { if (now?.video && gear.get().blur && blurs(now.cam)) void setBlur(true); }, [now?.peer]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = !!at && pathname === `/direto/${at.id}`, talk = now?.kind === 'chamada' || now?.kind === 'voz', others = room?.members.filter((m) => m.peer !== now?.peer) ?? [], { phase, weak } = usePhase(now, room);
  const { data: chats } = useGetIf(now?.kind === 'chamada' && room?.chat, 'getChats'), listed = chats?.find((x) => x.id === room?.chat),
    // Uma conversa onde ainda ninguém escreveu não vem na lista, mas já se pode ligar a partir dela.
    { data: bare } = useGetIf(!!chats && !listed && now?.kind === 'chamada' && !!room?.chat, 'getChat', { id: room?.chat ?? '' }), chat = listed ?? bare, alone = !!now && room?.kind === 'chamada' && !!room.chat && !room.link && !others.length, met = useRef<{ peer: string; at: number; who: Person[] }>(undefined), dial = alone && !room.watch && met.current?.peer !== now.peer ? chat : undefined;
  if (now && others.length && met.current?.peer !== now.peer) met.current = { peer: now.peer, at: Date.now(), who: [] }; if (now && others.length && met.current) met.current.who = others.map((m) => m.person);
  const from = room?.kind === 'chamada' && !room.link ? met.current?.at ?? room.at : room?.at ?? 0;
  useRingback(!!dial && me.settings.som);
  // Quando a chamada acaba esta peça sai da página no mesmo instante: o que se passou tem de ficar guardado antes.
  const last = useRef<Omit<Last, 'byMe' | 'secs' | 'rang'> & { peer: string; opened: number; since?: number | undefined }>(undefined);
  if (now && room?.id === now.room && now.kind === 'chamada') { const m = met.current?.peer === now.peer ? met.current : undefined; last.current = { room, others: m?.who ?? [], chat, peer: now.peer, opened: now.openedAt, since: m?.at, lost: phase === 'voltar' || phase === 'sem-rede', small: !!at?.small }; }
  const close = () => { const x = last.current; if (!x || session.get()?.peer === x.peer) return; last.current = undefined; const { peer, opened, since, ...rest } = x; void import('./chamada/Fim').then((m) => m.ended({ ...rest, byMe: mineToEnd.peer === peer, secs: since ? (Date.now() - since) / 1000 : 0, rang: ((since ?? Date.now()) - opened) / 1000 }), () => {}); };
  useEffect(() => { if (!now) close(); }, [!now]); useEffect(() => () => close(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {called && called !== at?.id && <Ringing key={called} id={called} busy={!!at} />}
      {now && Object.entries(now.remotes).map(([k, r]) => <span key={k}>{r.cam && <Sound stream={r.cam} />}</span>)}
      {now && room && talk && !at?.small && <Full room={room} now={now} dial={dial} chat={chat} phase={phase} weak={weak} from={from} met={met.current?.peer === now.peer} />}
      {now && room && (talk ? at?.small : !page) && <Small room={room} now={now} talk={talk} chat={chat} phase={phase} from={from} dial={!!dial} listen={role === 'ouvinte'} hand={!!room.members.find((m) => m.person.id === me.id)?.hand} open={() => { if (talk) joined.set((j) => j && { ...j, small: false }); else void navigate(`/direto/${room.id}`); }} />}
    </>
  );
}
/** A chamada em grande. */
function Full({ room, now, dial, chat, phase, weak, from, met }: { room: Room; now: Session; dial: Chat | undefined; chat: Chat | undefined; phase: Phase; weak: Set<string>; from: number; met: boolean }) {
  const [large, setLarge] = useState<string>(), [view, setView] = useHabit<'mosaico' | 'orador'>('chamada', 'mosaico', ['mosaico', 'orador']), [bare, setBare] = useState(false), box = useHold(true), stage = useRef<HTMLDivElement>(null);
  const me = room.members.find((m) => m.peer === now.peer), others = room.members.filter((m) => m.peer !== now.peer), n = room.members.length, group = n > 2, duo = n === 2 && !room.watch && me && others[0], film = !!duo && (seenBy(duo, now).live || seenBy(me, now).live), main = group || room.watch ? room.members.find((m) => m.peer === large) : undefined;
  const turn = () => { setLarge(undefined); setView(view === 'orador' ? 'mosaico' : 'orador'); }, small = () => joined.set((j) => j && { ...j, small: true }), hide = film && bare;
  useEffect(() => { if (!film) setBare(false); }, [film]);
  // Pôr em grande quem fala: a primeira pessoa a falar passa para o palco; até lá, fica quem chegou primeiro.
  const star = main ?? (view === 'orador' && group && !room.watch ? others[0] : undefined), rest = room.members.filter((m) => m !== star).sort((a, b) => Number(a.peer === now.peer) - Number(b.peer === now.peer)), pin = (peer: string) => (group ? () => { setView('mosaico'); setLarge(peer === main?.peer ? undefined : peer); } : undefined);
  const say = (peer: string) => (view === 'orador' && group && peer !== now.peer ? () => setLarge(peer) : undefined), face = (m: Room['members'][number], big?: boolean) => <Tile key={m.peer} room={room} m={m} now={now} big={big} weak={weak.has(m.peer)} onPin={pin(m.peer)} onSay={say(m.peer)} />;
  const listen = me?.role === 'ouvinte'; useKeys(true, { ...(!listen && { m: () => void setMic(!now.mic), c: () => void setVideo(!now.video) }), r: () => stage.current?.parentElement?.querySelector<HTMLElement>('[data-reagir]')?.click(), ...(group && { h: () => stage.current?.parentElement?.querySelector<HTMLElement>('.ch-barra [aria-keyshortcuts=H]')?.click(), g: turn }), escape: small });
  const title = room.kind === 'chamada' && duo && !room.link ? duo.person.name : chat?.isGroup ? chat.name : room.title, status = !others.length ? room.kind === 'voz' ? t('Para já, estás só tu no canal') : room.link ? t('Para já, estás só tu. Manda a ligação a quem quiseres chamar.') : dial ? '' : met ? t('Já saíram todos.') : t('A chamar…') : <><Clock from={from} />{group && `, ${howMany(n)}`}</>;
  return <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('Chamada')} className="ch-tudo" data-filme={film || (dial && now.video) ? '' : undefined} data-limpo={hide ? '' : undefined}>
    <header className="ch-topo"><IconButton label={t('Continuar a ver o Lusorae')} icon={ChevronDown} size={24} data-tecla="Esc" onClick={small} /><span className="ch-titulo">{!dial && (film || !duo) && <><b>{title}</b><span>{status}</span></>}</span>{room.link ? <button type="button" className="ch-juntar" onClick={() => invite(room)}><Icon as={Link2} size={18} />{t('Convidar')}</button> : !dial && <IconButton label={t('Quem está')} icon={Users} onClick={() => openPeople(room.id)} />}</header>
    <div ref={stage} className="ch-palco" onClick={(e) => { if (film && !(e.target as HTMLElement).closest('button, .ch-eu')) setBare(!bare); }}>
      <State phase={phase} now={now} /><Waves room={room} />
      {dial ? <Dialing chat={dial} now={now} /> : duo ? <Duo room={room} now={now} other={duo} me={me} pads={{ top: hide ? 16 : 76, right: 16, bottom: hide ? 24 : 136, left: 16 }} clock={<Clock from={from} />} />
        : star || room.watch ? <div className="ch-foco"><div className="ch-centro">{room.watch ? <Together room={room} /> : star && face(star, true)}</div><div className="ch-fila">{(room.watch ? room.members : rest).map((m) => face(m))}</div></div>
          : <Grelha n={n}>{[...others, ...(me ? [me] : [])].map((m) => face(m))}</Grelha>}
    </div>
    <CallBar room={room} now={now} group={group} look={{ view, setView: turn }} />
  </section>;
}
const low = store<Corner>([0, 1]);
/** A chamada em pequeno: com imagem é uma janela, só com voz é uma pílula. Arrasta-se para qualquer canto. */
function Small({ room, now, talk, chat, phase, from, dial, listen, hand, open }: { room: Room; now: Session; talk: boolean; chat: Chat | undefined; phase: Phase; from: number; dial: boolean; listen: boolean; hand: boolean; open: () => void }) {
  const box = useRef<HTMLElement>(null), narrow = innerWidth <= 1000, side = narrow ? 0 : document.querySelector('aside')?.offsetWidth ?? 0, hands = useCorner(box, low, { top: 72, right: narrow ? 12 : 24, bottom: narrow ? 92 : 24, left: (narrow ? 12 : 24) + side }, open), other = room.members.find((m) => m.peer !== now.peer && seenBy(m, now).live), film = other && seenBy(other, now).cam, first = room.members.find((m) => m.peer !== now.peer)?.person;
  const name = talk && !chat?.isGroup && first ? firstName(first.name) : chat?.name ?? room.title, says = phase === 'voltar' || phase === 'sem-rede' ? t('a tentar voltar…') : dial ? t('a chamar…') : undefined;
  return <section ref={box} tabIndex={0} aria-label={t('Estás numa chamada. As setas mudam-na de canto.')} className="ch-mini" data-filme={film ? '' : undefined} {...hands}>
    {film ? <Screen stream={film} /> : <span className="ch-mini-cara">{talk && chat ? <ChatFace chat={chat} size={40} /> : <Avatar who={first ?? room.host} size={40} />}</span>}
    <span className="ch-mini-nome"><b>{name}</b><span>{!film && <Icon as={talk ? Phone : Users} size={13} />}{says ?? <Clock from={from} />}</span></span>
    <span className="ch-mini-atos" data-fixo onClick={(e) => e.stopPropagation()}>{listen ? <HandAto room={room.id} hand={hand} small ask /> : <MicAto now={now} small />}<Ampliar run={open} /><EndAto now={now} small run={leave} /></span>
  </section>;
}
const Ampliar = ({ run }: { run: () => void }) => <span className="ch-ampliar"><IconButton label={t('Voltar à chamada')} icon={Expand} size={20} onClick={(e) => { e.stopPropagation(); run(); }} /></span>;
