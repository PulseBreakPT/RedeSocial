// O que se abre a partir de um botão nasce dele e volta a entrar nele. Serve menus, listas, calendários e avisos.
import { still } from './motion';

export interface From { x: number; y: number; w: number; h: number }
const OUT = 'cubic-bezier(.3,.3,.1,1)';
/** A caixa recortada até ao tamanho do botão e posta em cima dele. */
export function folded(t: { left: number; top: number; width: number; height: number }, at: From) {
  const w = Math.min(at.w, t.width), h = Math.min(at.h, t.height), x = Math.min(Math.max(at.x + at.w / 2 - t.left, w / 2), t.width - w / 2), y = Math.min(Math.max(at.y + at.h / 2 - t.top, h / 2), t.height - h / 2);
  return { transform: `translate(${Math.round(at.x + at.w / 2 - t.left - x)}px, ${Math.round(at.y + at.h / 2 - t.top - y)}px)`, clipPath: `inset(${Math.round(y - h / 2)}px ${Math.round(t.width - x - w / 2)}px ${Math.round(t.height - y - h / 2)}px ${Math.round(x - w / 2)}px round 22px)` };
}
const going = new WeakMap<HTMLElement, Animation>();
/** Abre ou fecha `el` a partir de `at`. Devolve `false` se não houver nada para mexer: aí é como se já tivesse acabado. */
export function bloom(el: HTMLElement, at: From, open: boolean, then?: () => void): boolean {
  const t = el.getBoundingClientRect(); if (still() || !el.animate || !t.width || at.y + at.h < 0 || at.y > innerHeight) { then?.(); return false; }
  // Fechar a meio de abrir: volta para trás de onde ia, sem saltar primeiro para aberto.
  const mid = going.get(el); if (!open && mid?.playState === 'running') { mid.effect?.updateTiming({ fill: 'both' }); mid.reverse(); if (then) mid.onfinish = mid.oncancel = then; return true; }
  const small = folded(t, at), full = { transform: 'none', clipPath: `inset(-40px round 24px)` }; el.style.animationName = 'none';
  const a = el.animate(open ? [{ ...small, opacity: 0.4 }, { opacity: 1, offset: 0.35 }, { ...full, opacity: 1 }] : [{ ...full, opacity: 1 }, { opacity: 1, offset: 0.6 }, { ...small, opacity: 0 }], { duration: 240, easing: OUT, fill: open ? 'none' : 'forwards' });
  // Chega como uma gota: passa um nada do tamanho e assenta.
  if (open) { if (el.matches('.n-folha')) el.style.transformOrigin = '50% 100%'; el.animate([{ scale: '.96 .9' }, { scale: '1.008 1.02', offset: 0.55 }, { scale: '1' }], { duration: 460, easing: 'ease-out' }); }
  if (open) going.set(el, a); if (then) a.onfinish = a.oncancel = then; return true;
}
