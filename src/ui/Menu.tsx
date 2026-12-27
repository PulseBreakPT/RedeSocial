// Menu de ações. Aqui fica só o botão; o que se abre chega depois da página, em MenuBox.
import type { StyleXStyles } from '@stylexjs/stylex';
import { EllipsisVertical, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IconButton } from './controls';

export interface Item { label: string; icon?: LucideIcon; note?: string; run?: () => void; to?: string; danger?: boolean; on?: boolean; /** Em ícone grande, na grelha por cima da lista: o que se usa mais. */ tile?: boolean; /** Segundo nível: o que se usa menos. */ more?: Items }
export type Items = (Item | false | undefined | null | '' | 0)[];
export type Quick = { label: string; icon: LucideIcon; on: boolean; run: () => void }[] | false | undefined;
export interface Seat { x: number; y: number; w: number; h: number }
type Box = typeof import('./MenuBox'); let box: Box | undefined;
const load = () => import('./MenuBox').then((m) => (box = m));
// Pré-carrega só quando há intenção de abrir o menu, nunca no arranque da página.
const prepareMenu = () => { if (!box) void load().catch(() => {}); };
/** Cresce a partir do botão que o abriu e fecha com Esc, com um clique fora ou ao escolher. */
export function Menu({ label, icon = EllipsisVertical, items, quick, pick, trigger, size, style, onOpen }: { /** Lista de onde se escolhe uma coisa; ocupa a largura toda. */ pick?: boolean;  label: string; icon?: LucideIcon; items: Items | (() => Items); /** Só ícones, em fila, por cima do resto. */ quick?: Quick; trigger?: (open: () => void, on: boolean) => ReactNode; size?: number; style?: StyleXStyles; /** Avisa quando abre e quando fecha. */ onOpen?: (on: boolean) => void }) {
  const [at, setAt] = useState<Seat>(), [, setReady] = useState(box), anchor = useRef<HTMLSpanElement>(null), M = box?.MenuBox;
  const open = () => { const r = anchor.current!.getBoundingClientRect(); setAt({ x: r.left, y: r.top, w: r.width, h: r.height }); };
  useEffect(() => { if (at && !M) load().then(setReady, () => setAt(undefined)); }, [at, M]);
  useEffect(() => { if (!at) return; onOpen?.(true); return () => onOpen?.(false); }, [!!at]);
  return (
    <span ref={anchor} onFocus={prepareMenu} onPointerEnter={prepareMenu} style={{ display: pick ? 'block' : 'inline-flex' }}>
      {trigger ? trigger(open, !!at) : <IconButton label={label} icon={icon} size={size} style={style} aria-haspopup="menu" aria-expanded={!!at} onClick={open} />}
      {at && M && <M at={at} label={label} items={items} quick={quick} pick={pick} onClose={() => setAt(undefined)} />}
    </span>
  );
}
