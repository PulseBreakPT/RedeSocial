// Gestos e filas que rolam. À parte, para não pesarem no arranque.
import type { MouseEvent, PointerEvent } from 'react';
import { clamp, still } from './motion';
import { feel } from '../lib/touch';

/** Para `ref` numa fila que rola de lado: os cartões inclinam-se com a velocidade e endireitam ao parar. */
export function tiltRail(el: HTMLElement | null) {
  if (!el) return;
  let x = el.scrollLeft, at = performance.now(), goal = 0, now = 0, frame = 0;
  const paint = () => { goal *= 0.9; now += (goal - now) * 0.35; const rest = Math.abs(now) < 0.05 && Math.abs(goal) < 0.05; for (const k of el.children) (k as HTMLElement).style.transform = rest ? '' : `perspective(700px) rotateY(${now.toFixed(2)}deg)`; frame = rest ? 0 : requestAnimationFrame(paint); if (rest) now = goal = 0; };
  const scroll = () => { const t = performance.now(), v = (el.scrollLeft - x) / Math.max(8, t - at); x = el.scrollLeft; at = t; if (still()) return; goal = clamp(v * 9, 16); frame ||= requestAnimationFrame(paint); };
  el.addEventListener('scroll', scroll, { passive: true });
  return () => { el.removeEventListener('scroll', scroll); cancelAnimationFrame(frame); };
}

/** Deslizar para a direita com o dedo. `--puxo` vai de 0 a 1 e serve para mostrar o ícone. */
export function swipeRight(done: () => void) {
  let x = 0, y = 0, id = -1, on = false, far = 0; const FAR = 56;
  const back = (el: HTMLElement) => { id = -1; on = false; far = 0; el.style.transition = 'translate 400ms cubic-bezier(.3,.3,.1,1)'; el.style.translate = ''; el.style.setProperty('--puxo', '0'); };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { if (e.pointerType !== 'touch' || !e.isPrimary || (e.target as Element).closest('input, video, audio, [role=slider]')) return; id = e.pointerId; x = e.clientX; y = e.clientY; on = false; far = 0; },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId !== id) return; const el = e.currentTarget, dx = e.clientX - x, dy = Math.abs(e.clientY - y);
      if (!on) { if (dy > 10 && dy > dx) { id = -1; return; } if (dx < 12) return; on = true; el.setPointerCapture(id); el.style.transition = 'none'; }
      const was = far; far = Math.max(0, dx - 12); if (far > FAR) far = FAR + (far - FAR) * 0.2; far = Math.min(far, 78); if (was < FAR && far >= FAR) feel('limite');
      el.style.translate = `${far}px 0`; el.style.setProperty('--puxo', String(Math.min(1, far / FAR)));
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => { if (e.pointerId !== id) return; const go = on && far >= FAR; back(e.currentTarget); if (go) done(); },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => { if (e.pointerId === id) back(e.currentTarget); },
  };
}

/** Manter o dedo. Só abre depois de o levantar: aberto antes, o navegador dava o mesmo toque como carregar fora do menu e fechava-o. */
export function hold(done: () => void) {
  let x = 0, y = 0, wait: ReturnType<typeof setTimeout> | undefined, held = false, eat = false;
  const stop = (e: PointerEvent<HTMLElement>) => { clearTimeout(wait); wait = undefined; e.currentTarget.style.scale = ''; };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { held = eat = false; if (e.pointerType !== 'touch' || !e.isPrimary || (e.target as Element).closest('input, video, audio, [role=slider]')) return; const el = e.currentTarget; x = e.clientX; y = e.clientY; wait = setTimeout(() => { held = true; el.style.transition = 'scale 240ms'; el.style.scale = '.96'; feel('agarra'); }, 380); },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { if (wait && Math.hypot(e.clientX - x, e.clientY - y) > (held ? 24 : 8)) { held = false; stop(e); } },
    onPointerUp: (e: PointerEvent<HTMLElement>) => { stop(e); if (held) { held = false; eat = true; setTimeout(done); } },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => { stop(e); if (held) { held = false; setTimeout(done); } },
    onContextMenu: (e: MouseEvent) => { if (wait || held) e.preventDefault(); },
    onClickCapture: (e: MouseEvent) => { if (eat) { eat = false; e.preventDefault(); e.stopPropagation(); } },
  };
}

export type Side = 'direita' | 'esquerda';
/** Deslizar uma linha com o dedo para um dos lados. `going` diz para onde vai, para mostrar o que lá está por trás, e nada quando volta ao sítio. */
export function swipeSides(done: (to: Side) => void, going: (to?: Side) => void) {
  let x = 0, y = 0, id = -1, far = 0, to: Side | undefined, eat = false; const FAR = 88;
  const rest = (el: HTMLElement, away = false) => { id = -1; el.style.transition = still() ? 'none' : 'translate 260ms cubic-bezier(.3,.3,.1,1)'; el.style.translate = away ? '-105% 0' : ''; const was = to; to = undefined; far = 0; setTimeout(() => { if (id === -1) going(undefined); if (away && was) done(was); }, still() ? 0 : 260); };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { eat = false; if (e.pointerType !== 'touch' || !e.isPrimary) return; id = e.pointerId; x = e.clientX; y = e.clientY; far = 0; to = undefined; },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId !== id) return; const el = e.currentTarget, dx = e.clientX - x, wide = Math.abs(dx), high = Math.abs(e.clientY - y);
      if (!to) { if (high > 10 && high > wide) { id = -1; return; } if (wide < 14) return; eat = true; el.setPointerCapture?.(id); el.style.transition = 'none'; }
      const now: Side = dx > 0 ? 'direita' : 'esquerda', was = far; if (now !== to) { to = now; going(now); }
      far = Math.max(0, wide - 14); if (was < FAR && far >= FAR) feel('limite'); el.style.translate = `${(dx > 0 ? 1 : -1) * (far > FAR ? FAR + (far - FAR) * 0.3 : far)}px 0`;
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => { if (e.pointerId !== id) return; const go = to && far >= FAR ? to : undefined; rest(e.currentTarget, go === 'esquerda'); if (go === 'direita') done(go); },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => { if (e.pointerId === id) rest(e.currentTarget); },
    onClickCapture: (e: MouseEvent) => { if (eat) { eat = false; e.preventDefault(); e.stopPropagation(); } },
  };
}
type Hands = Partial<Record<'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onContextMenu' | 'onClickCapture', (e: never) => void>>;
/** Dois gestos no mesmo elemento: cada toque passa pelos dois. */
export function both(a: Hands, b: Hands) {
  const out: Record<string, (e: never) => void> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Hands>) out[k] = (e) => { a[k]?.(e); b[k]?.(e); };
  return out as Hands;
}
