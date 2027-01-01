// Reações que se veem passar numa chamada, sala ou direto. Não ficam guardadas em lado nenhum.
import * as stylex from '@stylexjs/stylex';
import { SmilePlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { In } from '../api/backend';
import type { Room } from '../../core/types';
import { fire } from '../api/queries';
import { onLive } from '../layout/live';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { Icon } from '../ui/controls';
import { BOARD, Mesa, type Som } from './chamada/mesa';

const rise = stylex.keyframes({ from: { transform: 'translateY(20px) scale(.6)', opacity: 0 }, '12%': { transform: 'translateY(0) scale(1.1)', opacity: 1 }, '80%': { opacity: 1 }, to: { transform: 'translateY(-240px) scale(1)', opacity: 0 } });
const s = stylex.create({
  layer: { position: 'absolute', zIndex: 3, inset: 0, overflow: 'hidden', pointerEvents: 'none' }, one: { position: 'absolute', bottom: 136, display: 'grid', justifyItems: 'center', gap: 2, fontSize: 39, lineHeight: 1, animationName: rise, animationDuration: '2.8s', animationTimingFunction: 'cubic-bezier(.3,.3,.1,1)', animationFillMode: 'forwards' }, who: { paddingBlock: 4, paddingInline: 8, borderRadius: 12, backgroundColor: '#0f1117cc', color: '#ffffff', fontSize: 12, fontWeight: 600 },
  tray: { position: 'absolute', zIndex: 4, bottom: 'calc(100% + 12px)', left: '50%', translate: '-50% 0', display: 'flex', gap: 2, padding: 4, borderRadius: 99, backgroundColor: '#171a21', boxShadow: '0 0 0 1px #3b3f4b' }, tall: { flexDirection: 'column', width: 336, maxWidth: 'calc(100vw - 32px)', padding: 12, borderRadius: 16, gap: 8 }, row: { display: 'flex', justifyContent: 'space-between', gap: 2 }, pick: { width: 44, height: 44, borderRadius: '50%', fontSize: 25, lineHeight: 1, backgroundColor: { default: 'transparent', ':hover': '#2b2f3a' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff' },
});
type Emoji = In<'reactRoom'>['emoji'];
const LIST: Emoji[] = ['👏', '😂', '❤️', '😮', '👍', '🎉'];
/** O que os outros mandam, a subir pelo ecrã. Põe-se dentro de um contentor `relative`. */
export function Waves({ room }: { room: Room }) {
  const [list, setList] = useState<{ key: number; e: string; who: string; at: number }[]>([]);
  useEffect(() => onLive((m) => { if (m.t !== 'sala' || m.room !== room.id || !(m.emoji || m.sound)) return; const key = Date.now() + Math.random(), x = m.emoji ?? { who: m.sound!.who, e: BOARD[m.sound!.s as Som]?.[0] ?? '🔔' }; setList((l) => [...l.slice(-14), { key, e: x.e, who: x.who, at: 8 + Math.random() * 74 }]); setTimeout(() => setList((l) => l.filter((k) => k.key !== key)), 2800); }), [room.id]);
  const name = (id: string) => { const p = room.members.find((m) => m.person.id === id)?.person; return !p ? '' : p.friendship === 'eu' ? t('Tu') : firstName(p.name); };
  return <div aria-hidden {...stylex.props(s.layer)}>{list.map((k) => <span key={k.key} {...stylex.props(s.one)} style={{ left: `${k.at}%` }}>{k.e}<span {...stylex.props(s.who)}>{name(k.who)}</span></span>)}</div>;
}
/** A barra onde está tem de ser `relative`: o tabuleiro abre-se por cima dela, ao meio. */
export function WaveButton({ room, board }: { room: string; /** Com a mesa de sons por baixo das reações. */ board?: boolean }) {
  const [open, setOpen] = useState(false), /** Cada toque dá mais tempo ao tabuleiro. */ [busy, setBusy] = useState(0); useEffect(() => { if (!open) return; const k = setTimeout(() => setOpen(false), board ? 12000 : 6000), esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; addEventListener('keydown', esc); return () => { clearTimeout(k); removeEventListener('keydown', esc); }; }, [open, busy, board]);
  return <>{open && <span {...stylex.props(s.tray, board && s.tall)} onPointerDown={() => setBusy((n) => n + 1)}><span role="group" aria-label={t('Reagir')} {...stylex.props(s.row)}>{LIST.map((e) => <button key={e} type="button" aria-label={t('Mandar {e}', { e })} onClick={() => fire('reactRoom', { id: room, emoji: e })} {...stylex.props(s.pick)}>{e}</button>)}</span>{board && <Mesa room={room} />}</span>}<button data-ui-chrome type="button" className="u-b" aria-label={t('Reagir')} aria-expanded={open} data-tom={open ? 'on' : undefined} onClick={() => setOpen(!open)}><i><Icon as={SmilePlus} size={24} /></i><em aria-hidden>{t('Reagir')}</em></button></>;
}
