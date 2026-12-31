// Janelas com peso: no telemóvel arrastam-se pela barra de cima, param a meio ou fecham com um empurrão. Todas saem como entraram.
import { feel } from '../../lib/touch';
import { still } from '../motion';
import { between, land, OUT, pace, rubber, spring, TIME, type Spring } from './spring';

const phone = () => matchMedia('(max-width: 640px)').matches;
interface Sheet { full: number; now: number; high: number; top: number; view: number; busy: boolean; move?: Spring; from?: HTMLElement }
const sheets = new WeakMap<HTMLElement, Sheet>();
let last: { el: HTMLElement; at: number } | undefined;
/** O botão em que se carregou por último: é dele que nascem as janelas. */
export const pressed = (e: Event) => { const el = (e.target as Element).closest?.<HTMLElement>('button, a'); if (el && !el.closest('dialog')) last = { el, at: performance.now() }; };

const seen = (el: HTMLElement | undefined) => { if (!el?.isConnected) return; const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? r : undefined; };
/** A janela recortada até caber no botão, com a cor dele por cima. Aberta, é ela mesma. */
function morph(el: HTMLElement, from: HTMLElement, r: DOMRect, open: boolean, then: () => void) {
  const t = el.getBoundingClientRect(), look = getComputedStyle(from), y = Math.max(0, (t.height - r.height) / 2), x = Math.max(0, (t.width - r.width) / 2), tint = document.createElement('span'), clear = look.backgroundColor === 'rgba(0, 0, 0, 0)';
  tint.setAttribute('aria-hidden', 'true'); Object.assign(tint.style, { position: 'absolute', inset: '0', zIndex: '9', pointerEvents: 'none', backgroundColor: clear ? getComputedStyle(from.closest('article, section, div') ?? from).backgroundColor : look.backgroundColor }); el.append(tint);
  const small = { transform: `translate(${r.left + r.width / 2 - t.left - t.width / 2}px, ${r.top + r.height / 2 - t.top - t.height / 2}px)`, clipPath: `inset(${y}px ${x}px round ${look.borderTopLeftRadius})`, opacity: 1 }, full = { transform: 'none', clipPath: 'inset(0 round 20px)', opacity: 1 };
  const time = { duration: open ? TIME.longo : TIME.medio, easing: OUT, fill: open ? 'none' : 'forwards' } as const; from.style.opacity = '0';
  tint.animate(open ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { ...time, fill: 'forwards' });
  const a = el.animate(open ? [small, full] : [full, small], time); a.onfinish = a.oncancel = () => { tint.remove(); from.style.opacity = ''; then(); };
}

const size = new ResizeObserver((all) => { for (const { target } of all) {
  const el = target as HTMLDialogElement, s = sheets.get(el); if (!s || !el.open) continue; const h = el.offsetHeight;
  if (!s.high) { // Primeira medida: acabou de abrir e ainda não se pintou.
    s.high = h; s.top = el.offsetTop; s.view = innerHeight; el.dataset.abriu = ''; /* No telemóvel a folha sobe do fundo, só com deslocação. Recortá-la a partir do botão obrigava a pintá-la inteira a cada passo. */ const r = !still() && !phone() && last && performance.now() - last.at < 2500 ? seen(last.el) : undefined;
    if (r) { s.from = last!.el; s.busy = true; el.style.animationName = 'none'; morph(el, last!.el, r, true, () => { s.busy = false; s.high = el.offsetHeight; }); } continue;
  }
  const was = s.high, by = h - was, down = s.top - el.offsetTop; s.high = h; s.top = el.offsetTop; if (s.busy || s.now || still() || s.view !== innerHeight || Math.abs(h - was) < 8) { s.view = innerHeight; continue; }
  // O que está dentro cresceu ou encolheu: a janela já tem a altura certa e desliza de onde estava. O lado de baixo tapa-se ou prolonga-se até lá chegar.
  s.busy = true; const low = phone(), far = Math.max(0, -by); if (low && far) el.style.boxShadow = `0 ${far}px 0 ${getComputedStyle(el).backgroundColor}`;
  const a = el.animate([{ translate: `0 ${down}px`, ...(!low && { clipPath: `inset(-80px -80px ${by > 0 ? by : -80}px)` }) }, { translate: '0 0', ...(!low && { clipPath: 'inset(-80px)' }) }], { duration: TIME.medio, easing: OUT }); a.onfinish = a.oncancel = () => { s.busy = false; s.high = el.offsetHeight; s.top = el.offsetTop; el.style.boxShadow = ''; };
} });
export function adopt(el: HTMLElement) { if (sheets.has(el)) return; sheets.set(el, { full: 0, now: 0, high: 0, top: 0, view: innerHeight, busy: false }); size.observe(el); dragList(el as HTMLDialogElement); }

/** Depois de o React a tirar, a janela fica um instante para sair pelo sítio certo. Já não se lhe pode tocar. */
export function leave(el: HTMLElement) {
  const s = sheets.get(el); size.unobserve(el); if (!s?.high || still() || !el.animate) return; sheets.delete(el);
  const shade = document.createElement('div'); shade.setAttribute('aria-hidden', 'true'); Object.assign(shade.style, { position: 'fixed', inset: '0', zIndex: '58', pointerEvents: 'none', backgroundColor: '#14171f99' }); document.body.append(shade);
  const fade = shade.animate([{ opacity: Number(el.style.getPropertyValue('--fundo') || 1) }, { opacity: 0 }], { duration: TIME.medio, easing: OUT, fill: 'forwards' }); fade.onfinish = fade.oncancel = () => shade.remove(); if (el.dataset.saiu !== undefined) return;
  el.inert = true; el.setAttribute('aria-hidden', 'true'); el.removeAttribute('open'); Object.assign(el.style, { display: 'block', position: 'fixed', zIndex: '59', inset: '0', pointerEvents: 'none', animationName: 'none' }); document.body.append(el);
  const gone = () => el.remove(), r = seen(s.from); if (r) return morph(el, s.from!, r, false, gone);
  const a = el.animate(phone() ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(20px)' }], { duration: phone() ? TIME.medio : TIME.curto, easing: OUT, fill: 'forwards' }); a.onfinish = a.oncancel = gone;
}

/** `p` é a altura que se vê. Acima do natural resiste, abaixo do meio desce inteira. */
function put(el: HTMLElement, s: Sheet, p: number, floor: number) {
  s.now = p; el.dataset.solta = ''; el.style.height = `${p > s.full ? s.full + rubber(p - s.full, 60) : Math.max(p, floor)}px`; el.style.transform = p < floor ? `translateY(${floor - p}px)` : ''; el.style.setProperty('--fundo', String(between(p / s.full, 0, 1)));
}
const free = (el: HTMLElement, s: Sheet) => { s.now = 0; s.high = 0; delete el.dataset.solta; el.style.height = el.style.transform = ''; el.style.removeProperty('--fundo'); s.high = el.offsetHeight; };
/** Um arrasto. Pela barra de cima, a janela também pára a meio; pela lista, volta ao sítio ou fecha, e basta um terço do caminho. */
function grab(el: HTMLDialogElement, y0: number, list = false) {
  const s = sheets.get(el); if (!s || s.busy) return; el.style.animationName = 'none';
  if (!s.now) s.full = el.offsetHeight; const half = Math.round(innerHeight * 0.5), stops = list ? [0, s.now || s.full] : s.full > half + 90 ? [0, half, s.full] : [0, s.full], floor = stops[1]!, start = s.move?.moving ? s.move.stop() : s.now || s.full, speed = pace(); let on = false, held = land(start, 0, stops);
  return {
    move(y: number, at: number) { on = true; speed.add(y, at); const p = start - (y - y0), near = land(p, 0, stops); if (near !== held) { held = near; feel('limite'); } put(el, s, p, floor); },
    end(at: number, off: boolean) {
      if (!on && !s.now) return; const v = -speed.speed(at), goal = off ? stops.at(-1)! : land(s.now - (list ? s.full * 0.18 : 0), v, stops); s.move = spring(s.now, (p) => put(el, s, p, floor));
      s.move.to(goal, on ? v : 0, () => { if (goal === s.full) free(el, s); else if (!goal) { el.dataset.saiu = ''; el.close(); } });
    },
  };
}
export function dragSheet(e: PointerEvent) {
  const head = (e.target as Element).closest?.<HTMLElement>('[data-folha][open] > div > header'); if (!head || !e.isPrimary || e.button || !phone() || (e.target as Element).closest('button, a, input')) return;
  const id = e.pointerId, y0 = e.clientY, g = grab(head.closest<HTMLDialogElement>('dialog')!, y0); if (!g) return; let on = false;
  const move = (k: PointerEvent) => { if (k.pointerId !== id) return; if (!on) { if (Math.abs(k.clientY - y0) < 5) return; on = true; head.setPointerCapture(id); } g.move(k.clientY, k.timeStamp); };
  const up = (k: PointerEvent) => { if (k.pointerId !== id) return; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); g.end(k.timeStamp, k.type === 'pointercancel'); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
/** O gesto é da lista, ou de uma peça que tem o seu próprio. */
const taken = (at: Element, el: Element) => { if (at.closest('input, textarea, select, canvas, video')) return true; for (let n: Element | null = at; n && n !== el; n = n.parentElement) if (n.scrollTop > 0 || getComputedStyle(n).touchAction !== 'auto' && !n.matches('button, a')) return true; return false; };
/** Com a lista no topo, puxá-la para baixo leva a janela atrás. Para os lados, ou para cima, a lista rola como sempre. */
function dragList(el: HTMLDialogElement) {
  let g: ReturnType<typeof grab>, live = false, x = 0, y = 0; const end = (e: TouchEvent) => { g?.end(e.timeStamp, e.type === 'touchcancel'); g = undefined; live = false; };
  el.addEventListener('touchstart', (e) => { const at = e.target as Element, k = e.touches[0]!; if (g) return; x = k.clientX; y = k.clientY; live = e.touches.length === 1 && phone() && !!at.closest('[data-folha] > div > div') && !taken(at, el); }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    const k = e.touches[0]!; if (!live) return; if (!g) { const dy = k.clientY - y, dx = Math.abs(k.clientX - x); if (dy < 4 && dy > -4 && dx < 4) return; if (dy <= dx || e.touches.length > 1 || !e.cancelable || !(g = grab(el, k.clientY, true))) { live = false; return; } }
    e.preventDefault(); g.move(k.clientY, e.timeStamp);
  }, { passive: false });
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
}
/** O que o teclado do telemóvel tapa por baixo, para as folhas subirem com ele. */
export function watchKeys() {
  const v = window.visualViewport; if (!v) return; let was = 0;
  const fit = () => { const h = v.scale > 1.05 ? 0 : Math.round(innerHeight - v.height - v.offsetTop), now = h > 60 ? h : 0; if (now !== was) { const r = document.documentElement; r.style.setProperty('--teclado', `${was = now}px`); r.toggleAttribute('data-teclado', !!now); } };
  v.addEventListener('resize', fit); v.addEventListener('scroll', fit);
}
