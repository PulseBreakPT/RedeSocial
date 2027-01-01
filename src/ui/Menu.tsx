// Menu de ações. Aqui fica só o botão; o que se abre chega depois da página.
import type { StyleXStyles } from '@stylexjs/stylex';
import { EllipsisVertical, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { hush } from '../lib/falhou';
import { IconButton } from './controls';

export interface Item { label: string; icon?: LucideIcon; note?: string; run?: () => void; to?: string; danger?: boolean; on?: boolean; /** Em ícone grande, na grelha por cima da lista: o que se usa mais. */ tile?: boolean; /** Segundo nível: a mesma peça muda de tamanho e mostra-o. */ more?: Items | /** Chega só quando se entra. */ (() => Promise<Items>); /** Quantas coisas estão à espera. */ n?: number; /** Em vez do ícone. */ rosto?: ReactNode; /** Quem está por cá: uma cara na fila de cima. */ cara?: boolean }
export type Items = (Item | false | undefined | null | '' | 0)[];
export type Quick = { label: string; icon: LucideIcon; on: boolean; run: () => void }[] | false | undefined;
export interface Seat { x: number; y: number; w: number; h: number }
type Box = typeof import('./MenuBox'); let box: Box | undefined;
const load = () => import('./MenuBox').then((m) => (box = m));
/** Uma falha de rede no primeiro toque não pode deixar o botão morto: tenta-se outra vez antes de desistir. */
const insist = () => load().catch(() => { hush(); return new Promise((ok) => setTimeout(ok, 500)).then(load); });
// Pré-carrega só quando há intenção de abrir o menu, nunca no arranque da página.
const prepareMenu = () => { if (!box) void load().catch(() => {}); };
/** Cresce a partir do botão que o abriu e fecha com Esc, com um clique fora ou ao escolher. */
export function Menu({ label, icon = EllipsisVertical, items, quick, pick, trigger, size, style, onOpen }: { /** Lista de onde se escolhe uma coisa; ocupa a largura toda. */ pick?: boolean;  label: string; icon?: LucideIcon; items: Items | (() => Items); /** Só ícones, em fila, por cima do resto. */ quick?: Quick; trigger?: (open: () => void, on: boolean) => ReactNode; size?: number; style?: StyleXStyles; /** Avisa quando abre e quando fecha. */ onOpen?: (on: boolean) => void }) {
  const [at, setAt] = useState<Seat>(), [, setReady] = useState(box), anchor = useRef<HTMLSpanElement>(null), M = box?.MenuBox;
  /** Carregar no botão com o menu aberto fecha-o. Se ele ainda se está a ir embora, abre logo outro: nenhum toque se perde. */
  const same = useRef(false), turn = useRef(0), held = useRef<ReturnType<typeof setTimeout>>(undefined), from = useRef([0, 0]), calm = () => clearTimeout(held.current);
  const before = (e: PointerEvent) => { const pop = anchor.current!.querySelector('[popover]'); same.current = !!pop && !pop.contains(e.target as Node) && pop.matches(':popover-open');
    // Manter o dedo abre já, com ele em baixo: arrasta-se até ao que se quer e larga-se. O clique que vem a seguir já não conta.
    from.current = [e.clientX, e.clientY]; calm(); if (e.pointerType !== 'touch' || !e.isPrimary || pop || pick) return; held.current = setTimeout(() => { if (!anchor.current?.isConnected || anchor.current.querySelector(':disabled')) return; open(); same.current = true; }, 260);
  };
  const open = () => { if (same.current) { same.current = false; return; } turn.current++; const r = anchor.current!.getBoundingClientRect(); setAt({ x: r.left, y: r.top, w: r.width, h: r.height }); };
  useEffect(() => calm, []);
  useEffect(() => { if (at && !M) insist().then(setReady, () => setAt(undefined)); }, [at, M]);
  useEffect(() => { if (!at) return; onOpen?.(true); return () => onOpen?.(false); }, [!!at]);
  return (
    <span ref={anchor} onPointerDownCapture={before} onPointerMove={(e) => { if (Math.hypot(e.clientX - from.current[0]!, e.clientY - from.current[1]!) > 8) calm(); }} onPointerUp={calm} onPointerCancel={calm} onFocus={prepareMenu} onPointerEnter={prepareMenu} style={{ display: pick ? 'block' : 'inline-flex' }}>
      {trigger ? trigger(open, !!at) : <IconButton label={label} icon={icon} size={size} style={style} aria-haspopup="menu" aria-expanded={!!at} onClick={open} />}
      {at && M && <M key={turn.current} at={at} label={label} items={items} quick={quick} pick={pick} onClose={() => setAt((now) => (now === at ? undefined : now))} />}
    </span>
  );
}
