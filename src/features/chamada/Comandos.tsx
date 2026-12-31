// Os comandos: o que se usa sempre à vista, com o nome por baixo, e o resto a um toque.
import { Clapperboard, Ellipsis, Hand, LayoutGrid, Link2, LogOut, Mic, MicOff, PhoneOff, RefreshCw, Settings2, UserRound, Users, Video, VideoOff, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Room } from '../../../core/types';
import { fire, useGetIf } from '../../api/queries';
import { t } from '../../lib/i18n';
import { hangUp, session, setMic, setVideo, type Session } from '../../lib/rtc';
import { store } from '../../lib/store';
import { feel } from '../../lib/touch';
import { firstName, plural } from '../../lib/util';
import { Avatar, Button, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Row, Stack, Tag, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { INK } from '../ink';
import { callUrl } from '../PlannedCalls';
import { openShareLink } from '../ShareDialog';
import { openTogether } from '../Together';
import { WaveButton } from '../Waves';
import { Ato } from './Ato';
import './chamada.css';

const offline = () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'));
export const openSetup = () => void import('../CallSetup').then((m) => m.openCallSetup(), offline);
/** Fui eu que desliguei: o que se mostra a seguir é diferente de a chamada ter caído. */
export const mineToEnd = { peer: '' };
export const leave = () => { const s = session.get(); if (s) mineToEnd.peer = s.peer; void hangUp(); };
/** A câmara da frente é a de origem em cada chamada. */
const front = store(true);
export const flip = () => { front.set(!front.get()); feel('toque'); void setVideo(true, front.get()); };

export const MicAto = ({ now, small }: { now: Session; small?: boolean }) => <Ato icon={now.mic ? Mic : MicOff} label={now.mic ? t('Desligar o microfone') : t('Ligar o microfone')} say={t('Microfone')} tecla="M" small={small} aria-pressed={!now.mic} onClick={() => { feel('toque'); void setMic(!now.mic); }} />;
export const CamAto = ({ now, small }: { now: Session; small?: boolean }) => <Ato icon={now.video ? Video : VideoOff} label={now.video ? t('Desligar a câmara') : t('Ligar a câmara')} say={t('Câmara')} tecla="C" small={small} aria-pressed={!now.video} onClick={() => { feel('toque'); void setVideo(!now.video); }} />;
export const HandAto = ({ room, hand, small, ask }: { room: string; hand: boolean; small?: boolean; /** Quem só ouve pede a palavra; quem já fala levanta a mão. */ ask?: boolean }) => <Ato icon={Hand} label={hand ? t('Baixar a mão') : ask ? t('Pedir a palavra') : t('Levantar a mão')} say={hand ? t('Baixar') : ask ? t('Pedir a palavra') : t('Mão')} tecla="H" small={small} aria-pressed={hand} onClick={() => { feel('toque'); fire('setMyRoom', { id: room, hand: !hand }); }} />;
export const EndAto = ({ now, small, run = leave }: { now: Session; small?: boolean; run?: () => void }) => <Ato icon={now.kind === 'chamada' ? PhoneOff : LogOut} label={now.kind === 'chamada' ? t('Desligar') : t('Sair')} say={now.kind === 'chamada' ? t('Desligar') : t('Sair')} tom="nao" small={small} onClick={run} />;

interface Extra { icon: LucideIcon; name: string; label?: string; on?: boolean; run: () => void }
export type Extras = (Extra | false | undefined)[];
/** O que se usa de vez em quando, em ícones grandes. */
export const openMore = (list: Extras) => show((close) => <Dialog title={t('Mais opções')} onClose={close}><div className="ch-mais" style={INK}>{list.map((x) => x && <button key={x.name} type="button" aria-label={x.label} aria-pressed={x.on} onClick={() => { close(); x.run(); }}><i><Icon as={x.icon} size={24} /></i>{x.name}</button>)}</div></Dialog>);

export interface Look { view: 'mosaico' | 'orador'; setView: () => void }
export function CallBar({ room, now, look, group }: { room: Room; now: Session; look: Look; /** Há mais do que duas pessoas. */ group: boolean }) {
  const me = room.members.find((m) => m.peer === now.peer), listen = me?.role === 'ouvinte', watch = !listen && { icon: Clapperboard, name: t('Ver um vídeo juntos'), on: !!room.watch, run: () => openTogether(room.id) };
  const more: Extras = [group && !listen && { icon: Hand, name: me?.hand ? t('Baixar a mão') : t('Levantar a mão'), on: !!me?.hand, run: () => fire('setMyRoom', { id: room.id, hand: !me?.hand }) }, now.video && { icon: RefreshCw, name: t('Trocar de câmara'), run: flip }, watch, group && { icon: look.view === 'orador' ? LayoutGrid : UserRound, name: look.view === 'orador' ? t('Todos do mesmo tamanho') : t('Pôr em grande quem fala'), run: look.setView }, { icon: Users, name: t('Quem está'), run: () => openPeople(room.id) }, !!room.link && { icon: Link2, name: t('Convidar'), run: () => invite(room) }, { icon: Settings2, name: t('Som, imagem e ligação'), run: openSetup }];
  return <div className="ch-barra"><div className="ch-atos">{listen ? <HandAto room={room.id} hand={!!me?.hand} ask /> : <><MicAto now={now} />{now.kind !== 'sala' && <CamAto now={now} />}</>}<WaveButton room={room.id} />
    {group && !listen && <span className="ch-largo"><HandAto room={room.id} hand={!!me?.hand} /></span>}{watch && <span className="ch-largo"><Ato icon={Clapperboard} label={t('Ver um vídeo em conjunto')} say={t('Ver juntos')} aria-pressed={watch.on} onClick={watch.run} /></span>}<span className="ch-largo"><Ato icon={Settings2} label={t('Som, imagem e ligação')} say={t('Ajustes')} onClick={openSetup} /></span>
    <span className="ch-estreito"><Ato icon={Ellipsis} label={t('Mais opções')} say={t('Mais')} aria-haspopup="dialog" onClick={() => openMore(more)} /></span><EndAto now={now} /></div></div>;
}
export const invite = (room: Room) => openShareLink(callUrl(room.link!), room.title);
export const openPeople = (id: string) => show((close) => <People id={id} onClose={close} />);
/** Quem está, e quem ainda falta: numa conversa de grupo dá jeito saber por quem se espera. */
function People({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: room } = useGetIf(true, 'getRoom', { id }), { data: chats } = useGetIf(!!room?.chat, 'getChats'), now = session.use(), chat = chats?.find((c) => c.id === room?.chat), away = chat?.isGroup ? chat.people.filter((p) => !room?.members.some((m) => m.person.id === p.id)) : [];
  useEffect(() => { if (!now || room?.ended) onClose(); }, [!!now, room?.ended]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = (m: Room['members'][number]) => [m.mic ? '' : t('sem microfone'), m.cam ? t('com câmara') : ''].filter(Boolean).join(', ');
  return <Dialog title={t('Quem está')} onClose={onClose} foot={room?.link && <Button variant="yes" icon={Link2} onClick={() => invite(room)}>{t('Convidar com a ligação')}</Button>}><Stack gap={8}><ul>{room?.members.map((m) => <Row key={m.peer} lead={<Avatar who={m.person} size={40} />} title={m.peer === now?.peer ? t('Tu') : m.person.name} sub={state(m)}>{m.hand && <Tag blue icon={Hand}>{t('quer falar')}</Tag>}</Row>)}</ul>{away.length > 0 && <><Text kind="strong">{t('Ainda não entraram')}</Text><Text kind="muted">{away.slice(0, 8).map((p) => firstName(p.name)).join(', ')}{away.length > 8 && ` ${t('e mais {n}', { n: away.length - 8 })}`}</Text></>}{room && room.members.length === 1 && <Text kind="muted">{t('Para já, estás só tu.')}</Text>}</Stack></Dialog>;
}

/** Um aviso no canto também é `popover`, mas não prende o teclado: só contam os menus. */
const menuOpen = () => { try { return !!document.querySelector('[popover=auto]:popover-open, [role=menu]:popover-open'); } catch { return false; } };
/** Os atalhos valem só com a chamada aberta em grande e deixam de valer nas janelas e nos campos de escrita. O que está por trás não os recebe. */
export function useKeys(on: boolean, keys: Partial<Record<string, () => void>>) {
  const map = useRef(keys); map.current = keys;
  useEffect(() => {
    if (!on) return; let held = false;
    const free = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]') && !document.querySelector('dialog[open], .ch-emojis') && !menuOpen();
    const down = (e: KeyboardEvent) => {
      if (!free(e)) return; const k = e.key.toLowerCase(), run = map.current[k];
      // Barra de espaços sem o microfone ligado: fala-se enquanto está carregada.
      if (k === ' ' && !(e.target as HTMLElement).closest?.('button, a, [role=button], [tabindex="0"]')) { const s = session.get(); e.preventDefault(); if (!e.repeat && s && !s.mic && map.current.m) { held = true; void setMic(true); } return; }
      if (run && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); run(); } else if (/^[a-z?/]$/.test(k)) e.stopImmediatePropagation();
    };
    const up = (e: KeyboardEvent) => { if (e.key === ' ' && held) { held = false; void setMic(false); } };
    addEventListener('keydown', down, true); addEventListener('keyup', up); return () => { removeEventListener('keydown', down, true); removeEventListener('keyup', up); if (held) void setMic(false); };
  }, [on]);
}
/** Prende o foco enquanto a peça tapa a página, e devolve-o a quem o tinha. */
export function useHold(on: boolean) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current; if (!on || !el) return; const was = document.activeElement as HTMLElement | null; if (!el.contains(was)) el.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key !== 'Tab' || document.querySelector('dialog[open]')) return; const list = [...el.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex="0"]')].filter((x) => !x.hasAttribute('disabled') && x.offsetParent !== null), a = list[0], z = list.at(-1), at = document.activeElement; if (!a || !z) return; if (!el.contains(at)) { e.preventDefault(); a.focus(); } else if (e.shiftKey ? at === a || at === el : at === z) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } };
    addEventListener('keydown', key); return () => { removeEventListener('keydown', key); if (was?.isConnected && (document.activeElement === document.body || el.contains(document.activeElement))) was.focus({ preventScroll: true }); };
  }, [on]);
  return box;
}
export function useTick(on = true) { const [, go] = useState(0); useEffect(() => { if (!on) return; const k = setInterval(() => go((n) => n + 1), 1000); return () => clearInterval(k); }, [on]); }
export const howMany = (n: number) => plural(n, 'pessoa', 'pessoas');
