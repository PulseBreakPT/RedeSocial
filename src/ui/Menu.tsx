// Menu de ações. Vive sozinho porque a moldura o usa logo no arranque, e o resto das peças não.
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Check, EllipsisVertical, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { c, ease } from '../theme/tokens.stylex';
import { Go, Icon, IconButton } from './controls';

const pop = stylex.keyframes({ from: { opacity: 0, transform: 'scale(.82)' } });
const s = stylex.create({
  quick: { display: 'flex', gap: 2, padding: 4 },
  quickOne: { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: '50%', color: { default: c.second, ':hover': c.like }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'scale', transitionDuration: '120ms', scale: { default: null, ':hover': 1.14 }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  quickOn: { color: c.like, backgroundColor: c.hover },
  menu: { pointerEvents: 'auto', position: 'fixed', inset: 'auto', margin: 0, padding: 6, minWidth: 232, maxWidth: 'min(340px, calc(100vw - 16px))', maxHeight: 'min(70dvh, 560px)', overflowY: 'auto', borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 16, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, animationName: pop, animationDuration: '190ms', animationTimingFunction: ease.out },
  item: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, paddingInline: 12, borderRadius: 8, fontSize: 16, fontWeight: 500, textAlign: 'left', color: c.ink, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  itemRed: { color: c.danger },
  itemNote: { display: 'block', fontSize: 13, fontWeight: 400, color: c.muted, lineHeight: 1.35, paddingBottom: 3 },
  at: (left: number, top: number, transformOrigin: string) => ({ left, top, transformOrigin }),
  grow: { flexGrow: 1 },
});

export interface Item { label: string; icon?: LucideIcon; note?: string; run?: () => void; to?: string; danger?: boolean; on?: boolean }
export type Items = (Item | false | undefined | null | '' | 0)[];
/** Menu de ações. Cresce a partir do botão que o abriu e fecha com Esc, com um clique fora ou ao escolher. */
export function Menu({ label, icon = EllipsisVertical, items, quick, trigger, size, style }: { label: string; icon?: LucideIcon; items: Items | (() => Items); /** Só ícones, em fila, por cima do resto. */ quick?: { label: string; icon: LucideIcon; on: boolean; run: () => void }[] | false; trigger?: (open: () => void, on: boolean) => ReactNode; size?: number; style?: StyleXStyles }) {
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number }>(), anchor = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null), [pos, setPos] = useState<[number, number, string]>([-9999, 0, '0 0']);
  const open = () => { const r = anchor.current!.getBoundingClientRect(); setAt({ x: r.left, y: r.top, w: r.width, h: r.height }); }, close = () => { setAt(undefined); setPos([-9999, 0, '0 0']); };
  useEffect(() => { const el = box.current; if (!at || !el) return; el.showPopover?.(); const w = el.offsetWidth, h = el.offsetHeight, left = Math.max(8, Math.min(at.x + at.w - w, innerWidth - w - 8)), top = at.y + at.h + 4 + h > innerHeight - 8 ? Math.max(8, at.y - h - 4) : at.y + at.h + 4; setPos([left, top, `${at.x + at.w / 2 - left}px ${at.y + at.h / 2 - top}px`]); el.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); }, [at]);
  const list = at ? (typeof items === 'function' ? items() : items).filter((i): i is Item => !!i) : [];
  const move = (e: React.KeyboardEvent) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.current!.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length]?.focus(); };
  return (
    <span ref={anchor} style={{ display: 'inline-flex' }}>
      {trigger ? trigger(open, !!at) : <IconButton label={label} icon={icon} size={size} style={style} aria-haspopup="menu" aria-expanded={!!at} onClick={open} />}
      {at && (
        <div ref={box} popover="auto" role="menu" aria-label={label} onToggle={(e) => { if (e.newState === 'closed') close(); }} onKeyDown={move} {...stylex.props(s.menu, s.at(...pos))}>
          {quick && <div role="group" aria-label={t('Reagir')} {...stylex.props(s.quick)}>{quick.map((q) => <button key={q.label} type="button" role="menuitemradio" aria-checked={q.on} aria-label={q.label} data-dica={q.label} onClick={() => { close(); q.run(); }} {...stylex.props(s.quickOne, q.on && s.quickOn)}><Icon as={q.icon} size={24} /></button>)}</div>}
          {list.map((i) => { const inner = <>{i.icon && <Icon as={i.icon} size={19} />}<span {...stylex.props(s.grow)}>{i.label}{i.note && <span {...stylex.props(s.itemNote)}>{i.note}</span>}</span>{i.on && <Icon as={Check} size={18} />}</>; return i.to ? <Go key={i.label} to={i.to} role="menuitem" onClick={close} style={s.item}>{inner}</Go> : <button key={i.label} type="button" role="menuitem" onClick={() => { close(); i.run?.(); }} {...stylex.props(s.item, i.danger && s.itemRed)}>{inner}</button>; })}
        </div>
      )}
    </span>
  );
}
