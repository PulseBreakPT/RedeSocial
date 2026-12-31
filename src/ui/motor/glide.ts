// A roda do rato com peso: cada volta empurra a página e ela trava devagar. Só para ratos de roda; dedos e placas táteis já têm a inércia do sistema.
import { still } from '../motion';
import { between, rich } from './spring';

/** Quanto demora a travar, em milésimos. */
const WEIGHT = 120;
/** Um passo do deslize. Não depende de quantas imagens por segundo o ecrã faz. */
export const drift = (y: number, goal: number, dt: number) => goal + (y - goal) * Math.exp(-dt / WEIGHT);
/** Uma roda de rato anda aos saltos certos; uma placa tátil manda números pequenos e quebrados. */
export const notched = (e: Pick<WheelEvent, 'deltaY' | 'deltaMode'> & { wheelDeltaY?: number }) => e.deltaMode === 1 || (Math.abs(e.deltaY) >= 50 && !!e.wheelDeltaY && e.wheelDeltaY % 120 === 0);
let goal = 0, y = 0, frame = 0, last = 0;
const halt = () => { cancelAnimationFrame(frame); frame = 0; };
const end = () => document.documentElement.scrollHeight - innerHeight;
const run = (now: number) => {
  // Se outra coisa mexeu na página (mudar de sítio, uma tecla, conteúdo que chegou por cima), é essa que manda.
  if (Math.abs(scrollY - y) > 2) return halt(); const dt = last ? Math.min(64, now - last) : 16; last = now; goal = between(goal, 0, end());
  y = drift(y, goal, dt); if (Math.abs(goal - y) < 0.6) y = goal; scrollTo({ top: y, behavior: 'instant' }); y = Math.abs(scrollY - y) > 2 ? scrollY : y; frame = y === goal ? 0 : requestAnimationFrame(run);
};
/** O que está debaixo do rato e ainda rola para esse lado fica com a roda. */
function inner(el: Element | null, way: number) {
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) { if (el.scrollHeight - el.clientHeight < 2) continue; const { overflowY } = getComputedStyle(el); if (overflowY !== 'auto' && overflowY !== 'scroll') continue; return way > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0; }
  return false;
}
function wheel(e: WheelEvent) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.deltaX || !e.deltaY || !notched(e)) return; if (still() || !rich() || document.querySelector('dialog[open]')) return halt();
  if (inner(e.target as Element, e.deltaY)) return; const room = end(); if (room < 2) return; e.preventDefault(); if (!frame) { goal = y = scrollY; last = 0; }
  const step = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; if (Math.sign(step) !== Math.sign(goal - y)) goal = y; goal = between(goal + step, 0, room); frame ||= requestAnimationFrame(run);
}
export function startGlide() { if (!matchMedia('(any-pointer: fine)').matches) return; addEventListener('wheel', wheel, { passive: false }); for (const k of ['pointerdown', 'keydown', 'popstate'] as const) addEventListener(k, halt, { passive: true, capture: true }); }
