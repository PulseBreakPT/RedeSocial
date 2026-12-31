// Movimento partilhado. Nada disto corre com "Menos movimento" ligado, no site ou no sistema.
import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { getPrefs } from '../lib/prefs';

export const still = () => getPrefs().calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));

/** Botão magnético: segue o rato até 5 px e o rótulo vai mais longe do que ele. Voltam ao lugar quando o rato sai. */
export const magnet = {
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || still()) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = clamp((e.clientX - r.left - r.width / 2) * 0.16, 5), y = clamp((e.clientY - r.top - r.height / 2) * 0.22, 4), word = el.querySelector<HTMLElement>('[data-rotulo-solto]');
    el.style.translate = `${x}px ${y}px`; if (word) word.style.translate = `${x * 0.8}px ${y * 0.8}px`;
  },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.translate = ''; const word = e.currentTarget.querySelector<HTMLElement>('[data-rotulo-solto]'); if (word) word.style.translate = ''; },
};

/** Indicador que desliza até à opção marcada com `selector`. A caixa tem de ter position: relative. `fit` acerta-o ao sítio onde ficou. */
export function useGlide<T extends HTMLElement>(selector: string, fit?: (pill: HTMLElement, on: HTMLElement, box: HTMLElement) => void) {
  const box = useRef<T>(null), pill = useRef<HTMLSpanElement>(null);
  const place = useCallback((snap: boolean) => {
    const p = pill.current, on = box.current?.querySelector<HTMLElement>(selector); if (!p) return;
    if (!on) { p.style.opacity = '0'; return; }
    const jump = snap || p.style.opacity !== '1', x = on.offsetLeft, y = on.offsetTop, w = on.offsetWidth, h = on.offsetHeight, goal = `${x} ${y} ${w} ${h}`; if (!jump && p.dataset.em === goal) return;
    // A frente chega primeiro e a traseira apanha-a: a meio do caminho a marca cobre os dois.
    const look = getComputedStyle(p), [a = 0, b = 0] = look.translate.split(' ').map(parseFloat), from = { x: a, y: b || 0, w: parseFloat(look.width), h: parseFloat(look.height) }; p.dataset.em = goal; p.style.transition = 'none';
    Object.assign(p.style, { opacity: '1', width: `${w}px`, height: `${h}px`, translate: `${x}px ${y}px` }); fit?.(p, on, box.current!);
    p.getAnimations?.().forEach((k) => k.cancel()); if (jump || still() || !p.animate) return; const at = (x: number, y: number, w: number, h: number) => ({ translate: `${x}px ${y}px`, width: `${w}px`, height: `${h}px` }), l = Math.min(from.x, x), t = Math.min(from.y, y);
    p.animate([{ ...at(from.x, from.y, from.w, from.h), easing: 'ease-out' }, { ...at(l, t, Math.max(from.x + from.w, x + w) - l, Math.max(from.y + from.h, y + h) - t), offset: 0.42, easing: 'cubic-bezier(.3,.3,.1,1)' }, at(x, y, w, h)], 460);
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
        // Um brilho passa da esquerda para a direita: atrás dele fica o conteúdo, à frente ainda está o esqueleto.
        const sweep = (x: Element, a: string, b: string) => { const mask = `linear-gradient(90deg, ${a} 46%, ${b} 54%)`; return x.animate([{ maskImage: mask, maskSize: '220% 100%', maskPosition: '100% 0' }, { maskImage: mask, maskSize: '220% 100%', maskPosition: '0% 0' }], { duration: 460, easing: 'ease-out', fill: x === ghost ? 'forwards' : 'none' }); };
        fresh.slice(0, 8).forEach((x) => sweep(x, '#000', 'transparent'));
        ghost.removeAttribute('aria-label'); ghost.removeAttribute('aria-busy'); ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '4', pointerEvents: 'none' });
        document.body.append(ghost); const shine = document.createElement('i'); Object.assign(shine.style, { position: 'absolute', insetBlock: '0', left: '0', width: '30%', background: 'linear-gradient(90deg, transparent, light-dark(#ffffffcc, #ffffff24), transparent)' }); ghost.style.overflow = 'hidden'; ghost.append(shine); shine.animate([{ translate: '-60% 0' }, { translate: '300% 0' }], { duration: 460, easing: 'ease-out' });
        const bye = sweep(ghost, 'transparent', '#000'); bye.onfinish = bye.oncancel = () => ghost.remove();
      });
    };
  }, [ref]);
}

/** Para `ref` no que o React tira logo da página: fica uma cópia no mesmo sítio, já sem se lhe poder tocar, a esbater-se. `dy` é para onde sai. */
export const parting = (dy = 8) => (el: HTMLElement | null) => () => {
  if (!el?.animate || !el.isConnected || document.hidden || still()) return; const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || Number(getComputedStyle(el).opacity) < 0.5) return;
  const ghost = el.cloneNode(true) as HTMLElement; for (const k of ['popover', 'id', 'role', 'aria-label']) ghost.removeAttribute(k); ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { position: 'fixed', inset: 'auto', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '80', pointerEvents: 'none', animationName: 'none', translate: '', transform: 'none' }); document.body.append(ghost);
  const a = ghost.animate([{ opacity: 1 }, { opacity: 0, translate: `0 ${dy}px`, scale: '.96' }], { duration: 240, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => ghost.remove();
};
