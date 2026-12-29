import {sessionState} from './workspaceStorage';
// Recarregar deixa a pessoa onde estava. Fora do arranque.
import { queryClient } from '../api/queries';
import { back, here, SPOT, keepHomeScroll, type Spot } from './back';

const cards = () => [...document.querySelectorAll<HTMLElement>('[data-p]')], boxOf = (el: HTMLElement) => (el.firstElementChild ?? el).getBoundingClientRect();
function keep() {
  if (back.to) return; // Ainda não chegou: vale o que já estava guardado.
  if (import.meta.env.VITE_API) { keepHomeScroll(scrollY); return; }
  const el = cards().find((k) => boxOf(k).bottom > 120), first = queryClient.getQueriesData<{ pages: { next?: string }[] }>({ queryKey: ['posts', 'getFeed', { scope: 'paraTi' }] })[0]?.[1]?.pages[0]?.next;
  const spot: Spot = { at: here(), y: Math.round(scrollY), post: el?.dataset.p, ...(el && { top: Math.round(boxOf(el).top) }), since: first?.includes('~') ? first.split('~')[0] : undefined };
  try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).setItem(SPOT, JSON.stringify(spot)); } catch { /* sem espaço: abre no topo */ }
}
addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keep(); });

/** Segue o sítio enquanto a página cresce, até ela sossegar ou até alguém lhe tocar. */
export function goBack() {
  const to = back.to; if (!to) return; const began = performance.now(); let calm = 0, last = -1;
  const hands = ['pointerdown', 'wheel', 'touchstart', 'keydown'], stop = () => { back.to = undefined; hands.forEach((k) => removeEventListener(k, stop, true)); };
  hands.forEach((k) => addEventListener(k, stop, { capture: true, passive: true }));
  if (to.y < 8) { setTimeout(stop, 3000); return; }
  const step = () => {
    if (!back.to || here() !== to.at || performance.now() - began > 12_000) return stop();
    const el = to.post && cards().find((k) => k.dataset.p === to.post), aim = el ? scrollY + boxOf(el).top - (to.top ?? 0) : to.post ? undefined : to.y;
    if (aim !== undefined) { if (Math.abs(scrollY - aim) > 1) scrollTo({ top: aim, behavior: 'instant' }); const tall = document.documentElement.scrollHeight; calm = tall === last && Math.abs(scrollY - aim) <= 2 ? calm + 1 : 0; last = tall; if (calm > 45) return stop(); }
    requestAnimationFrame(step);
  };
  step();
}
