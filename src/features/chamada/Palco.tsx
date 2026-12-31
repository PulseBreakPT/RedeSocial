// Onde se vê quem está na chamada: a dois, em grelha ou com uma pessoa em grande.
import { Hand, Maximize2, MicOff, Minimize2, Pin, Repeat2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Chat, Person, Room } from '../../../core/types';
import { t } from '../../lib/i18n';
import type { Session } from '../../lib/rtc';
import { store } from '../../lib/store';
import { firstName } from '../../lib/util';
import { Avatar, Icon, IconButton } from '../../ui/controls';
import { useMediaUrl } from '../../ui/media-url';
import { ChatFace } from '../ChatFace';
import { paper } from '../paper';
import { useCorner, type Corner, type Pads } from './canto';
import './chamada.css';
import { arrange, type Fit } from './grelha';
import { useVoice } from './som';

type Member = Room['members'][number];
/** Um vídeo ao alto num ecrã deitado mostra-se inteiro: cortado, ficava só o nariz. */
export function Screen({ stream, mirror }: { stream: MediaStream; mirror?: boolean | undefined }) {
  const ref = useRef<HTMLVideoElement>(null), [whole, setWhole] = useState(false);
  useEffect(() => { const v = ref.current!; v.srcObject = stream; void v.play().catch(() => {}); }, [stream]);
  useEffect(() => { const v = ref.current!, fit = () => { if (v.videoWidth && v.clientHeight) setWhole((v.clientWidth / v.clientHeight) / (v.videoWidth / v.videoHeight) > 1.75); }; v.addEventListener('resize', fit); v.addEventListener('loadedmetadata', fit); const eye = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(fit); eye?.observe(v); return () => { eye?.disconnect(); v.removeEventListener('resize', fit); v.removeEventListener('loadedmetadata', fit); }; }, []);
  return <video ref={ref} autoPlay muted playsInline className="ch-video" data-inteiro={whole ? '' : undefined} data-espelho={mirror ? '' : undefined} />;
}
/** A luz por trás da cara, com a cor ou a fotografia da pessoa. */
export function Luz({ who }: { who: { tone: number; photo?: string | undefined } }) { const url = useMediaUrl(who.photo); return <span aria-hidden data-foto={url ? '' : undefined} className={`ch-luz ${paper(who.tone).paper}`} style={url ? { backgroundImage: `url("${url}")` } : undefined} />; }

export const seenBy = (m: Member, now: Session | null) => { const own = m.peer === now?.peer, cam = own ? now?.cam : now?.remotes[m.peer]?.cam, live = !!cam && (own ? now!.video : m.cam) && cam.getVideoTracks().length > 0; return { own, cam, live }; };
export function Tile({ room, m, now, big, bare, weak, onPin, onSay }: { room: Room; m: Member; now: Session | null; big?: boolean | undefined; /** Ocupa o palco todo, sem cantos nem nome: já está escrito no topo. */ bare?: boolean | undefined; weak?: boolean | undefined; onPin?: (() => void) | undefined; /** Começou a falar. */ onSay?: (() => void) | undefined }) {
  const box = useRef<HTMLDivElement>(null), { own, cam, live } = seenBy(m, now), r = now?.remotes[m.peer], loud = useVoice(cam, m.mic, box), wait = !own && !!now && !!r && r.state !== 'connected' && r.state !== 'disconnected', lost = !own && (r?.state === 'disconnected' || weak);
  useEffect(() => { if (loud) onSay?.(); }, [loud]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = own ? t('Tu') : firstName(m.person.name);
  return <div ref={box} onDoubleClick={onPin} className="ch-cara" data-fala={loud && !bare ? '' : undefined} data-nu={bare ? '' : undefined} data-cai={r?.state === 'disconnected' && !own ? '' : undefined}>
    {live ? <Screen stream={cam!} mirror={own} /> : <><Luz who={m.person} /><span className="ch-rosto"><Avatar who={m.person} size={bare || big ? 128 : 80} /></span></>}
    {m.hand && <span className="ch-mao"><Icon as={Hand} size={16} />{m.turn && m.turn > 1 ? t('{n}.º', { n: m.turn }) : t('Quer falar')}</span>}
    {!bare && <span className="ch-nome">{big && onPin && <Icon as={Pin} size={14} />}{!m.mic && <Icon as={MicOff} size={14} />}<span>{name}{wait && `, ${t('a ligar…')}`}{lost && `, ${t('rede fraca')}`}{room.host.id === m.person.id && room.kind !== 'chamada' && `, ${t('anfitrião')}`}</span></span>}
    {onPin && !bare && <span className="ch-pino"><IconButton label={big ? t('Voltar ao tamanho normal') : t('Pôr {name} em grande', { name: own ? t('o teu vídeo') : firstName(m.person.name) })} icon={big ? Minimize2 : Maximize2} size={18} aria-pressed={!!big} onClick={onPin} /></span>}
  </div>;
}
/** As caras do maior tamanho que couber, qualquer que seja o número de pessoas e o feitio do ecrã. */
export function Grelha({ n, gap = 8, children }: { n: number; gap?: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [fit, setFit] = useState<Fit>();
  useLayoutEffect(() => { const el = box.current!, on = () => setFit((old) => { const x = arrange(n, el.clientWidth, el.clientHeight, gap); return old && old.w === x.w && old.h === x.h && old.cols === x.cols ? old : x; }); on(); if (typeof ResizeObserver === 'undefined') return; const eye = new ResizeObserver(on); eye.observe(el); return () => eye.disconnect(); }, [n, gap]);
  return <div ref={box} className="ch-grelha"><div data-fluxo style={{ gap, ...(fit?.w && { '--w': `${fit.w}px`, '--h': `${fit.h}px`, width: fit.cols * (fit.w + gap) - gap }) } as CSSProperties}>{children}</div></div>;
}

const mine = store<Corner>([1, 1]);
/** A minha imagem, por cima da outra pessoa. Arrasta-se para o canto que der mais jeito; um toque troca os lugares. */
function Pequena({ room, m, now, pads, onSwap }: { room: Room; m: Member; now: Session; pads: Pads; onSwap: () => void }) {
  const box = useRef<HTMLDivElement>(null), hands = useCorner(box, mine, pads, onSwap), own = m.peer === now.peer;
  return <div ref={box} className="ch-eu" role="group" tabIndex={0} aria-label={own ? t('A tua imagem. As setas mudam-na de canto.') : t('{name}. As setas mudam a imagem de canto.', { name: m.person.name })} {...hands}><Tile room={room} m={m} now={now} bare /><span data-fixo className="ch-troca"><IconButton label={own ? t('Pôr-me em grande') : t('Pôr {name} em grande', { name: firstName(m.person.name) })} icon={Repeat2} size={16} onClick={(e) => { e.stopPropagation(); onSwap(); }} /></span>{!m.mic && <span className="ch-calado"><Icon as={MicOff} size={14} /></span>}</div>;
}
/** Só com voz, vê-se com quem se fala: a cara respira com o que se ouve. */
function Retrato({ who, m, now, children }: { who: Person; m: Member; now: Session; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), { cam } = seenBy(m, now); useVoice(cam, m.mic, box);
  return <div ref={box} className="ch-retrato"><Luz who={who} /><span className="ch-halo"><span aria-hidden /><Avatar who={who} size={128} /></span><strong>{who.name}</strong><span className="ch-diz">{children}</span>{!m.mic && <span className="ch-nome"><Icon as={MicOff} size={14} />{t('{name} está sem microfone', { name: firstName(who.name) })}</span>}</div>;
}
export function Duo({ room, now, other, me, pads, clock }: { room: Room; now: Session; other: Member; me: Member; pads: Pads; clock: ReactNode }) {
  const [swap, setSwap] = useState(false), film = seenBy(other, now).live || seenBy(me, now).live; if (!film) return <Retrato who={other.person} m={other} now={now}>{clock}</Retrato>;
  const [front, back] = swap ? [other, me] : [me, other];
  return <div className="ch-duo"><Tile key={back.peer} room={room} m={back} now={now} bare /><Pequena key="p" room={room} m={front} now={now} pads={pads} onSwap={() => setSwap(!swap)} /></div>;
}
/** Enquanto ninguém atende, vê-se a quem se está a ligar. Com a câmara ligada, a minha imagem fica por trás. */
export function Dialing({ chat, now }: { chat: Chat; now: Session }) {
  const cam = now.video && now.cam?.getVideoTracks().length ? now.cam : undefined, [late, setLate] = useState(false), one = chat.people[0];
  useEffect(() => { const k = setTimeout(() => setLate(true), 18_000); return () => clearTimeout(k); }, []);
  return <div className="ch-retrato ch-marca">{cam ? <><Screen stream={cam} mirror /><span aria-hidden className="ch-veu" /></> : <Luz who={{ tone: chat.isGroup ? chat.tone : one?.tone ?? chat.tone, photo: chat.isGroup ? chat.photo : one?.photo }} />}<span className="ch-halo ch-toque"><span aria-hidden /><span aria-hidden /><span style={{ position: 'relative', display: 'block' }}><ChatFace chat={chat} size={128} /></span></span><strong>{chat.name}</strong><span role="status" className="ch-diz">{late ? t('Está a demorar. Se não atender, dizemos-te o que podes fazer.') : t('A chamar…')}</span></div>;
}
