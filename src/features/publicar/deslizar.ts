// Escolher a reação sem levantar o dedo: depois de manter premido, desliza-se até à cara e larga-se.
import { feel } from '../../lib/touch';

/** Segue o dedo que já está em baixo. Se largar sem ter apontado a nenhuma, as caras ficam abertas para se tocar. */
export function slide(tray: () => HTMLElement | null | undefined) {
  let on: HTMLElement | undefined;
  const aim = (next?: HTMLElement) => { if (next === on) return; if (on) on.style.scale = on.style.translate = ''; on = next; if (next) { Object.assign(next.style, { scale: '1.3', translate: '0 -8px' }); feel('toque'); } };
  const move = (e: PointerEvent) => {
    const box = tray(), at = box?.getBoundingClientRect(); if (!box || !at) return aim();
    // O dedo tapa o que toca: conta também o que está logo por baixo da fila.
    if (e.clientY < at.top - 48 || e.clientY > at.bottom + 8 || e.clientX < at.left - 24 || e.clientX > at.right + 24) return aim();
    const all = [...box.querySelectorAll('button')], gap = (b: HTMLElement) => { const r = b.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - e.clientX); };
    aim(all.reduce((a, b) => (gap(b) < gap(a) ? b : a)));
  };
  const end = (e: Event) => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); const pick = on; aim(); if (pick && e.type === 'pointerup') pick.click(); };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
