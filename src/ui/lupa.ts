import { still } from './motion';

/** O que está debaixo do dedo cresce e os vizinhos acompanham, como numa barra de aplicações. `undefined` volta tudo ao lugar. */
export function lupa(box: HTMLElement, x?: number) {
  const calm = still();
  for (const el of box.children as Iterable<HTMLElement> & HTMLCollection) {
    const b = el as HTMLElement, r = b.offsetWidth || 40, mid = b.getBoundingClientRect().left + b.getBoundingClientRect().width / 2;
    // Um cosseno: 1 em cima do dedo, 0 a duas casas e meia de distância.
    const near = x === undefined || calm ? 0 : Math.max(0, Math.cos(Math.min(1, Math.abs(x - mid) / (r * 2.5)) * (Math.PI / 2)));
    b.style.transformOrigin = '50% 100%'; b.style.transition = 'scale 120ms ease-out, margin 120ms ease-out'; b.style.scale = near ? String(1 + 0.4 * near * near) : ''; b.style.marginInline = near ? `${(r * 0.18 * near * near).toFixed(1)}px` : '';
  }
}
