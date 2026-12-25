// O segundo nível de um menu, ao lado da linha que o abre. Só com rato: ao toque, o próprio menu muda de conteúdo.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { deckTheme } from '../theme/themes';
import { c, ease } from '../theme/tokens.stylex';
import { aiming } from './aim';

const grow = stylex.keyframes({ from: { opacity: 0, transform: 'scale(.94)' } });
const s = stylex.create({
  box: { position: 'fixed', inset: 'auto', margin: 0, padding: 6, width: 280, maxHeight: 'min(70dvh, 560px)', overflowY: 'auto', borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 16, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, animationName: grow, animationDuration: '140ms', animationTimingFunction: ease.out },
  at: (left: number, top: number, transformOrigin: string) => ({ left, top, transformOrigin }),
});
export function Submenu({ row, label, onLeave, children }: { row: HTMLElement; label: string; onLeave: (focus?: boolean) => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [pos, setPos] = useState<[number, number, string]>([-9999, 0, '0 0']);
  useLayoutEffect(() => { const el = box.current!; el.showPopover?.(); const r = row.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, right = r.right + w + 4 < innerWidth - 8; setPos([right ? r.right + 2 : Math.max(8, r.left - w - 2), Math.max(8, Math.min(r.top - 7, innerHeight - h - 8)), right ? '0 24px' : '100% 24px']); }, [row]);
  useEffect(() => {
    let from: [number, number] | undefined, still: ReturnType<typeof setTimeout> | undefined;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return; clearTimeout(still); const at = e.target as Node;
      if (row.contains(at) || box.current?.contains(at)) { from = [e.clientX, e.clientY]; return; }
      if (!from || !box.current) return; if (!aiming(from, [e.clientX, e.clientY], box.current.getBoundingClientRect())) return onLeave();
      // Parado a meio do caminho já não vai a lado nenhum.
      still = setTimeout(() => onLeave(), 300);
    };
    addEventListener('pointermove', move); return () => { clearTimeout(still); removeEventListener('pointermove', move); };
  }, [row, onLeave]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); return onLeave(true); } const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation();
    const all = [...box.current!.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length]?.focus();
  };
  return <div ref={box} popover="manual" role="menu" aria-label={label} onKeyDown={key} {...stylex.props(deckTheme, s.box, s.at(...pos))}>{children}</div>;
}
