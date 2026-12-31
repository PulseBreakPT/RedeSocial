// Reações que se veem passar numa chamada, sala ou direto. Não ficam guardadas em lado nenhum.
import { SmilePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { In } from '../api/backend';
import type { Room } from '../../core/types';
import { fire } from '../api/queries';
import { onLive } from '../layout/live';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { firstName } from '../lib/util';
import { Ato } from './chamada/Ato';
import './chamada/chamada.css';

type Emoji = In<'reactRoom'>['emoji'];
const LIST: Emoji[] = ['👏', '😂', '❤️', '😮', '👍', '🎉'];
/** O que os outros mandam, a subir pelo ecrã. Põe-se dentro de um contentor `relative`. */
export function Waves({ room }: { room: Room }) {
  const [list, setList] = useState<{ key: number; e: string; who: string; at: number }[]>([]);
  useEffect(() => onLive((m) => { if (m.t !== 'sala' || m.room !== room.id || !m.emoji) return; const key = Date.now() + Math.random(), x = m.emoji; setList((l) => [...l.slice(-14), { key, e: x.e, who: x.who, at: 8 + Math.random() * 74 }]); setTimeout(() => setList((l) => l.filter((k) => k.key !== key)), 2800); }), [room.id]);
  const name = (id: string) => { const p = room.members.find((m) => m.person.id === id)?.person; return !p ? '' : p.friendship === 'eu' ? t('Tu') : firstName(p.name); };
  return <div aria-hidden className="ch-ondas">{list.map((k) => <span key={k.key} style={{ left: `${k.at}%` }}>{k.e}<b>{name(k.who)}</b></span>)}</div>;
}
/** A barra onde está tem de ser `relative`: o tabuleiro abre-se por cima dela, ao meio. Fica aberto enquanto se usa, e fecha-se com Esc ou com um toque fora. */
export function WaveButton({ room, small }: { room: string; small?: boolean }) {
  const [open, setOpen] = useState(false), tray = useRef<HTMLSpanElement>(null), [used, setUsed] = useState(0);
  useEffect(() => {
    if (!open) return; const k = setTimeout(() => setOpen(false), 6000), esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false); } }, out = (e: PointerEvent) => { if (!tray.current?.parentElement?.contains(e.target as Node)) setOpen(false); };
    addEventListener('keydown', esc, true); addEventListener('pointerdown', out); return () => { clearTimeout(k); removeEventListener('keydown', esc, true); removeEventListener('pointerdown', out); };
  }, [open, used]);
  return <>{open && <span ref={tray} role="group" aria-label={t('Reagir')} className="ch-emojis">{LIST.map((e) => <button key={e} type="button" aria-label={t('Mandar {e}', { e })} onClick={() => { feel('toque'); setUsed((n) => n + 1); fire('reactRoom', { id: room, emoji: e }); }}>{e}</button>)}</span>}<Ato icon={SmilePlus} label={t('Reagir')} say={t('Reagir')} tecla="R" small={small} data-reagir="" aria-expanded={open} onClick={() => setOpen(!open)} /></>;
}
