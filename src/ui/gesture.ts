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
  const back = (el: HTMLElement) => { id = -1; on = false; far = 0; el.style.transition = 'translate 260ms cubic-bezier(.2,.8,.2,1)'; el.style.translate = ''; el.style.setProperty('--puxo', '0'); };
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
    onPointerDown: (e: PointerEvent<HTMLElement>) => { held = eat = false; if (e.pointerType !== 'touch' || !e.isPrimary || (e.target as Element).closest('input, video, audio, [role=slider]')) return; const el = e.currentTarget; x = e.clientX; y = e.clientY; wait = setTimeout(() => { held = true; el.style.transition = 'scale 160ms'; el.style.scale = '.96'; feel('agarra'); }, 380); },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { if (wait && !held && Math.hypot(e.clientX - x, e.clientY - y) > 8) stop(e); },
    onPointerUp: (e: PointerEvent<HTMLElement>) => { stop(e); if (held) { held = false; eat = true; setTimeout(done); } },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => { stop(e); if (held) { held = false; setTimeout(done); } },
    onContextMenu: (e: MouseEvent) => { if (wait || held) e.preventDefault(); },
    onClickCapture: (e: MouseEvent) => { if (eat) { eat = false; e.preventDefault(); e.stopPropagation(); } },
  };
}
