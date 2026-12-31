// Uma janela pequena que se arrasta e encosta ao canto para onde ia. A minha imagem e a chamada minimizada usam a mesma.
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { store } from '../../lib/store';
import { feel } from '../../lib/touch';
import { still } from '../../ui/motion';
import { between, pace, spring, type Spring } from '../../ui/motor/spring';

/** [direita, baixo]. */
export type Corner = readonly [0 | 1, 0 | 1];
export interface Pads { top: number; right: number; bottom: number; left: number }
/** O canto onde vai parar, contando com a velocidade a que se largou. */
export const cornerAt = (x: number, y: number, vx: number, vy: number, w: number, h: number): Corner => [x + vx * 200 > w / 2 ? 1 : 0, y + vy * 200 > h / 2 ? 1 : 0];
type Kept = ReturnType<typeof store<Corner>>;
/** `kept` guarda o canto fora da peça: fechar e abrir não o muda. `pads` são as margens onde não pode assentar. */
export function useCorner(box: RefObject<HTMLElement | null>, kept: Kept, pads: Pads, tap?: () => void) {
  const at = kept.use(), move = useRef<{ x: Spring; y: Spring }>(undefined), from = useRef<{ x: number; y: number; px: number; py: number; far: boolean; vx: ReturnType<typeof pace>; vy: ReturnType<typeof pace> }>(null), here = useRef({ x: 0, y: 0 }), dragged = useRef(false);
  const area = () => { const host = box.current!.offsetParent as HTMLElement | null; return host && host !== document.body ? [host.clientWidth, host.clientHeight] as const : [innerWidth, innerHeight] as const; };
  const spot = ([r, b]: Corner) => { const el = box.current!, [w, h] = area(); return { x: r ? w - el.offsetWidth - pads.right : pads.left, y: b ? h - el.offsetHeight - pads.bottom : pads.top }; };
  const draw = () => { if (box.current) box.current.style.translate = `${here.current.x}px ${here.current.y}px`; };
  const go = (to: Corner, vx = 0, vy = 0, jump = false) => { const m = move.current; if (!m || !box.current) return; const end = spot(to); if (jump || still()) { m.x.set(end.x); m.y.set(end.y); } else { m.x.to(end.x, vx); m.y.to(end.y, vy); } };
  useLayoutEffect(() => { const pull = { stiff: 190, damp: 24 }; move.current = { x: spring(0, (n) => { here.current.x = n; draw(); }, pull), y: spring(0, (n) => { here.current.y = n; draw(); }, pull) }; go(kept.get(), 0, 0, true); return () => { move.current?.x.stop(); move.current?.y.stop(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Rodar o telemóvel, ou a barra dos comandos a esconder-se: o canto é o mesmo, o sítio não.
  const first = useRef(true), flung = useRef(false); useEffect(() => { if (first.current || flung.current) { first.current = flung.current = false; return; } if (!from.current) go(at); }, [at[0], at[1], pads.top, pads.bottom, pads.left, pads.right]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = () => { if (!from.current) go(kept.get(), 0, 0, true); }; if (typeof ResizeObserver === 'undefined') return; const eye = new ResizeObserver(on); eye.observe(box.current!); const host = box.current!.offsetParent; if (host && host !== document.body) eye.observe(host); addEventListener('resize', on); return () => { eye.disconnect(); removeEventListener('resize', on); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const up = (e: PointerEvent) => { const f = from.current; if (!f) return; from.current = null; if (!f.far) return; const [w, h] = area(), el = box.current!, vx = f.vx.speed(e.timeStamp), vy = f.vy.speed(e.timeStamp), to = cornerAt(here.current.x + el.offsetWidth / 2, here.current.y + el.offsetHeight / 2, vx, vy, w, h), old = kept.get(); if (to[0] !== old[0] || to[1] !== old[1]) { feel('limite'); flung.current = true; } go(to, vx, vy); kept.set(to); };
  return {
    onPointerDown: (e: PointerEvent) => { if (e.button || (e.target as HTMLElement).closest('[data-fixo]')) return; dragged.current = false; move.current!.x.stop(); move.current!.y.stop(); from.current = { ...here.current, px: e.clientX, py: e.clientY, far: false, vx: pace(), vy: pace() }; },
    onPointerMove: (e: PointerEvent) => {
      const f = from.current; if (!f) return; const dx = e.clientX - f.px, dy = e.clientY - f.py; f.vx.add(e.clientX, e.timeStamp); f.vy.add(e.clientY, e.timeStamp);
      if (!f.far) { if (Math.hypot(dx, dy) < 7) return; f.far = dragged.current = true; feel('agarra'); box.current!.setPointerCapture?.(e.pointerId); }
      const [w, h] = area(), el = box.current!; move.current!.x.set(between(f.x + dx, 4, w - el.offsetWidth - 4)); move.current!.y.set(between(f.y + dy, 4, h - el.offsetHeight - 4));
    },
    onPointerUp: up, onPointerCancel: up,
    // Quem arrastou não carregou.
    onClickCapture: (e: { stopPropagation(): void; preventDefault(): void }) => { if (dragged.current) { e.stopPropagation(); e.preventDefault(); dragged.current = false; } }, onClick: () => tap?.(),
    onKeyDown: (e: KeyboardEvent) => { if (e.target !== e.currentTarget) return; const [r, b] = kept.get(), to = ({ ArrowLeft: [0, b], ArrowRight: [1, b], ArrowUp: [r, 0], ArrowDown: [r, 1] } as Partial<Record<string, Corner>>)[e.key]; if (to) { e.preventDefault(); e.stopPropagation(); kept.set(to); } },
  };
}
