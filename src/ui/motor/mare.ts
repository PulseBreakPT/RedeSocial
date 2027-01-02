// A barra de baixo é água: levanta-se por baixo de onde estás, corre contigo de separador em separador, cede ao dedo e balança quando a página trava.
// Percebe o que se passa à volta: uma mensagem nova cai como uma gota no sítio dela, ao voltares à aplicação a água sobe onde há coisas por ver, e quando um menu abre fica lisa para ele sair dela.
import { still } from '../motion';
import { alto, bate, calma, COLUNAS, contorno, energia, ondula } from './mare-contas';
import { between, rich, tick } from './spring';

const seatOf = (nav: HTMLElement) => nav.querySelector<HTMLElement>(':scope > [data-mira]') ?? nav.querySelector<HTMLElement>(':scope > [aria-expanded=true]') ?? nav.querySelector<HTMLElement>(':scope > [aria-current]');
const middle = (el: HTMLElement) => el.offsetLeft + el.offsetWidth / 2;
const waiting = (nav: HTMLElement) => new Map([...nav.querySelectorAll<HTMLElement>('[data-conta]')].map((k) => [k.closest<HTMLElement>('[data-abas] > *')!, parseInt(k.textContent || '0', 10) || 0]));

export function mare(nav: HTMLElement) {
  const line = nav.querySelector<SVGPathElement>('[data-margem] path'); if (!line) return () => {};
  let water = calma(), x = 0, vx = 0, amp = 0, va = 0, fx = 0, fa = 0, vf = 0, finger = false, frame = 0, last = 0, w = 0, h = 0, seen = waiting(nav), before = scrollY, off = false;
  const draw = () => {
    if (!w || !h) return; const d = contorno(w, h, (k) => { const i = (k / w) * (COLUNAS - 1), a = Math.floor(i), b = Math.min(COLUNAS - 1, a + 1); return water.h[a]! + (water.h[b]! - water.h[a]!) * (i - a) + alto(k, x, amp, vx) + alto(k, fx, fa, 0, 24); });
    nav.style.setProperty('--forma', `path("${d}")`); line.setAttribute('d', d);
  };
  const goal = () => { const el = seatOf(nav); return { to: el ? middle(el) : x, up: el && nav.dataset.junta === undefined ? 9 : 0 }; };
  const run = (now: number) => {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now; const { to, up } = goal();
    [x, vx] = tick(x, vx, to, dt, { stiff: 190, damp: 20 }); [amp, va] = tick(amp, va, up, dt, { stiff: 210, damp: 15 }); [fa, vf] = tick(fa, vf, finger ? 5 : 0, dt, { stiff: 300, damp: 20 });
    // Ao correr, deixa esteira.
    if (Math.abs(vx) > 60) water = bate(water, between(x / w, 0, 1), -vx * dt * 1.6 * Math.sign(vx)); water = ondula(water, dt); draw();
    const rest = !finger && Math.abs(to - x) < .2 && Math.abs(vx) < 2 && Math.abs(up - amp) < .05 && Math.abs(va) < .5 && Math.abs(fa) < .05 && energia(water) < .05;
    if (rest || document.hidden || off) { x = to; vx = 0; amp = up; va = 0; fa = 0; vf = 0; water = calma(); frame = 0; last = 0; draw(); } else frame = requestAnimationFrame(run);
  };
  /** Sem movimento, ou num aparelho sem folga, a água já está no sítio. */
  const wake = () => { if (still() || !rich()) { cancelAnimationFrame(frame); frame = 0; const g = goal(); x = g.to; amp = g.up; fa = 0; water = calma(); draw(); } else if (!frame && !document.hidden && w) { last = 0; frame = requestAnimationFrame(run); } };
  const splash = (at: number, force: number) => { if (!w || still() || !rich()) return; water = bate(water, between(at / w, 0, 1), force); wake(); };
  const local = (e: PointerEvent) => { const r = nav.getBoundingClientRect(); return ((e.clientX - r.left) / (r.width || 1)) * w; };

  const size = new ResizeObserver(() => { w = nav.offsetWidth; h = nav.offsetHeight; if (!w || !h) return; const g = goal(); if (!frame) { x = g.to; amp = g.up; } draw(); nav.dataset.mare = ''; }); size.observe(nav);
  const eye = new MutationObserver(() => {
    const now = waiting(nav); for (const [el, n] of now) if (n > (seen.get(el) ?? 0)) splash(middle(el), 90); seen = now; wake();
  }); eye.observe(nav, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-current', 'aria-expanded', 'data-mira', 'data-junta'] });
  /** Um aviso saiu da barra, ou voltou para ela. */
  const pingo = (e: Event) => { const { x: at, force } = (e as CustomEvent<{ x: number; force: number }>).detail, r = nav.getBoundingClientRect(); splash(((at - r.left) / (r.width || 1)) * w, force); }; nav.addEventListener('pinga', pingo);
  const down = (e: PointerEvent) => { if (!e.isPrimary) return; fx = local(e); finger = true; splash(fx, 60); }, move = (e: PointerEvent) => { if (finger && e.isPrimary) { fx = local(e); wake(); } }, up = () => { if (!finger) return; finger = false; splash(fx, -50); };
  // A página anda e a água fica para trás: inclina-se para o lado contrário e volta.
  const scroll = () => { const dy = between(scrollY - before, -60, 60); before = scrollY; if (Math.abs(dy) > 14) { splash(w * .22, dy * .5); splash(w * .78, -dy * .5); } };
  // De volta à aplicação, o que está por ver chama com a água, uma vez.
  const back = () => { if (document.hidden) return; for (const [el, n] of waiting(nav)) if (n && !el.hasAttribute('aria-current')) splash(middle(el), -80); wake(); };
  const quiet = { passive: true } as const; nav.addEventListener('pointerdown', down, quiet); addEventListener('pointermove', move, quiet); addEventListener('pointerup', up, quiet); addEventListener('pointercancel', up, quiet); addEventListener('scroll', scroll, quiet); document.addEventListener('visibilitychange', back);
  return () => { off = true; cancelAnimationFrame(frame); size.disconnect(); eye.disconnect(); nav.removeEventListener('pointerdown', down); nav.removeEventListener('pinga', pingo); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('scroll', scroll); document.removeEventListener('visibilitychange', back); nav.style.removeProperty('--forma'); delete nav.dataset.mare; };
}
