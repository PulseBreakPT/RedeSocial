// Dois gestos pequenos, só para o que se faz de vez em quando: recuar antes de partir e voar em curva até ao sítio.
import { still } from './motion';

const OUT = 'cubic-bezier(.3,.3,.1,1)';
/** Encolhe um nada antes de partir: avisa que vem aí alguma coisa. Não atrasa o que já começou. */
export const recuo = (el: Element | null | undefined) => { if (el?.animate && !still()) el.animate([{ scale: '1' }, { scale: '1.03 .9', offset: 0.4, easing: OUT }, { scale: '1' }], { duration: 240, easing: 'ease-out' }); };
interface Box { left: number; top: number; width: number; height: number }
/** Uma cópia de `el` voa até ao meio de `to`, a subir primeiro e a cair depois. Devolve `false` se não voar. */
export function arco(el: Element | null | undefined, to: Element | Box | null | undefined, then?: () => void): boolean {
  if (!el?.getAnimations || !to || still()) return false; const a = el.getBoundingClientRect(), b = to instanceof Element ? to.getBoundingClientRect() : to; if (!a.width || !b.width) return false;
  // De lado anda uma caixa, para cima e para baixo anda o que vai dentro dela: as duas juntas fazem a curva.
  const box = document.createElement('span'), copy = el.cloneNode(true) as HTMLElement, x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2, lift = Math.min(0, y) - 28 - Math.min(40, Math.abs(x) * 0.15);
  box.setAttribute('aria-hidden', 'true'); Object.assign(box.style, { position: 'fixed', zIndex: '80', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, pointerEvents: 'none', color: getComputedStyle(el).color }); copy.style.display = 'block'; box.append(copy); (to instanceof Element && to.closest('dialog, [popover]') || document.body).append(box);
  const time = 340, way = box.animate([{ transform: 'none' }, { transform: `translateX(${x}px)` }], { duration: time, easing: 'linear', fill: 'forwards' });
  copy.animate([{ transform: 'none', easing: 'ease-out' }, { transform: `translateY(${lift}px) scale(.9)`, offset: 0.42, easing: 'ease-in' }, { transform: `translateY(${y}px) scale(${Math.min(1, 24 / a.width)})` }], { duration: time, fill: 'forwards' });
  way.onfinish = way.oncancel = () => { box.remove(); then?.(); }; return true;
}
