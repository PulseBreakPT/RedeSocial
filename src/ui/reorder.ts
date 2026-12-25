// Arrastar para ordenar uma lista, com encaixe. As setas fazem o mesmo a quem usa o teclado.
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { c } from '../theme/tokens.stylex';
import { still } from './motion';
import { feel } from '../lib/touch';

/** `box` tem um filho por linha, pela ordem de `keys`. O que vier a mais no fim não se mexe. */
export function useReorder<K extends string>(keys: readonly K[], onMove: (k: K, to: number) => void) {
  const box = useRef<HTMLDivElement>(null), drag = useRef<{ k: K; y: number; to: number; h: number; from: number }>(null), rows = () => [...box.current!.children] as HTMLElement[];
  const move = (k: K, to: number) => onMove(k, Math.max(0, Math.min(keys.length - 1, to)));
  const slide = (e: PointerEvent) => {
    const d = drag.current; if (!d) return; const dy = Math.max(-d.from * d.h, Math.min((keys.length - 1 - d.from) * d.h, e.clientY - d.y)), to = d.from + Math.round(dy / d.h); if (to !== d.to) { d.to = to; feel('toque'); }
    rows().forEach((el, i) => { if (i === d.from) Object.assign(el.style, { translate: `0 ${dy}px`, zIndex: '2', boxShadow: c.float, transition: 'none' }); else Object.assign(el.style, { translate: `0 ${i > d.from && i <= to ? -d.h : i < d.from && i >= to ? d.h : 0}px`, transition: still() ? 'none' : 'translate 200ms cubic-bezier(.2,.8,.2,1)' }); });
  };
  // Encaixa: vai do sítio onde a largaram até ao lugar mais próximo.
  const drop = () => { const d = drag.current; if (!d) return; drag.current = null; const el = rows()[d.from]!, off = parseFloat(el.style.translate.split(' ')[1] ?? '0') - (d.to - d.from) * d.h; rows().forEach((x) => { x.style.translate = x.style.transition = x.style.zIndex = x.style.boxShadow = ''; }); if (d.to !== d.from) move(d.k, d.to); if (off && !still()) el.animate([{ translate: `0 ${off}px` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.3,1.25,.45,1)' }); };
  const grip = (k: K) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => { if (e.button) return; const i = keys.indexOf(k), r = rows(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { k, y: e.clientY, to: i, from: i, h: (r[1]?.offsetTop ?? 56) - (r[0]?.offsetTop ?? 0) }; },
    onPointerMove: slide, onPointerUp: drop, onPointerCancel: drop,
    onKeyDown: (e: KeyboardEvent) => { const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (d) { e.preventDefault(); move(k, keys.indexOf(k) + d); } },
  });
  return { box, grip, move };
}
export const placed = <K>(list: readonly K[], k: K, to: number) => { const l = list.filter((x) => x !== k); l.splice(to, 0, k); return l; };
