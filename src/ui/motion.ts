// Movimento partilhado. Nada disto corre com "Menos movimento" ligado, no site ou no sistema.
import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { getPrefs } from '../lib/prefs';

export const still = () => getPrefs().calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));

/** Botão magnético: segue o rato até 5 px e volta ao lugar quando ele sai. */
export const magnet = {
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || still()) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.translate = `${clamp((e.clientX - r.left - r.width / 2) * 0.16, 5)}px ${clamp((e.clientY - r.top - r.height / 2) * 0.22, 4)}px`;
  },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.translate = ''; },
};

/** Indicador que desliza até à opção marcada com `selector`. A caixa tem de ter position: relative. `fit` acerta-o ao sítio onde ficou. */
export function useGlide<T extends HTMLElement>(selector: string, fit?: (pill: HTMLElement, on: HTMLElement, box: HTMLElement) => void) {
  const box = useRef<T>(null), pill = useRef<HTMLSpanElement>(null);
  const place = useCallback((snap: boolean) => {
    const p = pill.current, on = box.current?.querySelector<HTMLElement>(selector); if (!p) return;
    if (!on) { p.style.opacity = '0'; return; }
    const jump = snap || p.style.opacity !== '1'; if (jump) p.style.transition = 'none';
    Object.assign(p.style, { opacity: '1', width: `${on.offsetWidth}px`, height: `${on.offsetHeight}px`, translate: `${on.offsetLeft}px ${on.offsetTop}px` }); fit?.(p, on, box.current!);
    if (jump) { void p.offsetWidth; p.style.transition = ''; }
  }, [selector, fit]);
  useLayoutEffect(() => place(false));
  // Ao mudar de tamanho acompanha logo, sem deslizar. A primeira chamada do observador é só o tamanho inicial.
  useEffect(() => { let first = true; const eye = new ResizeObserver(() => { if (!first) place(true); first = false; }); eye.observe(box.current!); void document.fonts?.ready.then(() => place(true)); return () => eye.disconnect(); }, [place]);
  return { box, pill };
}

/** Quando o esqueleto sai, fica uma cópia dele a desvanecer por cima enquanto o conteúdo entra. */
export function useHandoff(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current!;
    return () => {
      const host = el.parentElement; if (!host || !el.animate || still()) return;
      const r = el.getBoundingClientRect(), before = new Set(host.children), ghost = el.cloneNode(true) as HTMLElement;
      queueMicrotask(() => {
        if (el.isConnected || !host.isConnected) return;
        const fresh = [...host.children].filter((x) => !before.has(x)).flatMap((x) => (getComputedStyle(x).display === 'contents' ? [...x.children] : [x])); if (!fresh.length) return;
        fresh.slice(0, 8).forEach((x, i) => x.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 280, delay: i * 35, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
        ghost.removeAttribute('aria-label'); ghost.removeAttribute('aria-busy'); ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '4', pointerEvents: 'none' });
        document.body.append(ghost); const bye = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }); bye.onfinish = bye.oncancel = () => ghost.remove();
      });
    };
  }, [ref]);
}
