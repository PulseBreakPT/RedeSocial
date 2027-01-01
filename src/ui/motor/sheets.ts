// Janelas com peso: no telemóvel arrastam-se pela barra de cima, param a meio ou fecham com um empurrão. Todas saem como entraram.
import { feel } from '../../lib/touch';
import { assenta, derrama, origem, passagem, quadro, type From } from '../bloom';
import { still } from '../motion';
import { between, land, OUT, pace, rubber, spring, TIME, type Spring } from './spring';

const phone = () => matchMedia('(max-width: 640px)').matches;
interface Sheet { full: number; now: number; high: number; view: number; box?: From; move?: Spring; /** Para onde volta ao fechar. */ from?: HTMLElement | undefined; seat?: From | undefined }
const sheets = new WeakMap<HTMLElement, Sheet>(), caixa = (r: DOMRect): From => ({ x: r.left, y: r.top, w: r.width, h: r.height });
/** A janela que acabou de sair. Se outra entrar logo a seguir, é a mesma matéria a mudar de forma. */
let saida: { box(): From; at: number; s: Sheet; fim(): void } | undefined;

const seen = (el: HTMLElement | undefined) => { if (!el?.isConnected) return; const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? caixa(r) : undefined; };
/** O botão de onde veio; se já não está à vista, uma gota que sobe do fundo no telemóvel ou que nasce no meio no computador. */
const fonte = (s: Sheet, t: From): From => seen(s.from) ?? s.seat ?? (phone() ? { x: t.x + t.w / 2 - 44, y: innerHeight, w: 88, h: 8 } : { x: t.x + t.w / 2 - 44, y: t.y + t.h / 2 - 22, w: 88, h: 44 });
const acende = (el: HTMLElement) => { for (const k of el.firstElementChild?.children ?? []) k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TIME.curto, delay: 80, easing: OUT, fill: 'backwards' }); };

const size = new ResizeObserver((all) => { for (const { target } of all) {
  const el = target as HTMLDialogElement, s = sheets.get(el); if (!s || !el.open) continue; const h = el.offsetHeight, was = s.high, old = s.box; if (s.now) continue; const t = s.box = caixa(el.getBoundingClientRect()); s.high = h;
  if (!was) { // Primeira medida: acabou de abrir e ainda não se pintou.
    s.view = innerHeight; el.dataset.abriu = ''; const o = origem(), sai = saida && performance.now() - saida.at < 360 ? saida : undefined, menu = passagem.menu; s.from = sai?.s.from ?? o?.el; s.seat = sai ? sai.s.seat : o?.el ? undefined : o?.box; if (still()) { menu?.end(); sai?.fim(); continue; }
    // Havia um menu ou outra janela a sair: não fecha um e abre outro, a forma passa de um para o outro.
    const de = menu?.box() ?? sai?.box() ?? fonte(s, t); if (menu || sai) el.dataset.herdada = ''; menu?.end(); sai?.fim(); saida = undefined; derrama(el, de, t); acende(el); continue;
  }
  if (!old || still() || s.view !== innerHeight || Math.abs(h - was) < 8 && !quadro(el)) { s.view = innerHeight; continue; }
  // O que está dentro cresceu ou encolheu: a janela já tem a altura certa e a superfície enche ou abate até lá.
  derrama(el, old, t);
} });
export function adopt(el: HTMLElement) { if (sheets.has(el)) return; sheets.set(el, { full: 0, now: 0, high: 0, view: innerHeight }); size.observe(el); dragList(el as HTMLDialogElement); }

/** Depois de o React a tirar, a janela fica um instante para voltar ao sítio de onde veio. Já não se lhe pode tocar. */
export function leave(el: HTMLElement) {
  const s = sheets.get(el); size.unobserve(el); if (!s?.high || still() || !el.animate) return; sheets.delete(el); const ia = quadro(el) ?? s.box!; assenta(el);
  const shade = document.createElement('div'); shade.setAttribute('aria-hidden', 'true'); shade.className = 'jn-sombra'; document.body.append(shade);
  const fade = shade.animate([{ opacity: Number(el.style.getPropertyValue('--fundo') || 1) }, { opacity: 0 }], { duration: TIME.medio, easing: OUT, fill: 'forwards' }); fade.onfinish = fade.oncancel = () => shade.remove(); if (el.dataset.saiu !== undefined) return;
  el.inert = true; el.setAttribute('aria-hidden', 'true'); el.removeAttribute('open'); Object.assign(el.style, { display: 'block', position: 'fixed', zIndex: '59', inset: '0', pointerEvents: 'none' }); document.body.append(el);
  const gone = () => { el.remove(); if (saida?.s === s) saida = undefined; }; saida = { box: () => quadro(el) ?? ia, at: performance.now(), s, fim: () => { shade.remove(); gone(); } };
  el.firstElementChild?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: OUT, fill: 'forwards' }); el.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }); derrama(el, ia, fonte(s, ia), true, gone);
}

/** `p` é a altura que se vê. Acima do natural resiste, abaixo do meio desce inteira. */
function put(el: HTMLElement, s: Sheet, p: number, floor: number) {
  s.now = p; el.dataset.solta = ''; el.style.height = `${p > s.full ? s.full + rubber(p - s.full, 60) : Math.max(p, floor)}px`; el.style.transform = p < floor ? `translateY(${floor - p + 24 * (1 - p / floor)}px)` : ''; el.style.setProperty('--fundo', String(between(p / s.full, 0, 1)));
}
const free = (el: HTMLElement, s: Sheet) => { s.now = 0; s.high = 0; delete el.dataset.solta; el.style.height = el.style.transform = ''; el.style.removeProperty('--fundo'); s.high = el.offsetHeight; s.box = caixa(el.getBoundingClientRect()); /* Solta a meio, a superfície ainda vem com balanço. */ derrama(el, s.box, s.box, false, undefined, 160); };
/** Um arrasto. Pela barra de cima, a janela também pára a meio; pela lista, volta ao sítio ou fecha, e basta um terço do caminho. */
function grab(el: HTMLDialogElement, y0: number, list = false) {
  const s = sheets.get(el); if (!s) return; assenta(el);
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
