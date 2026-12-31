// O tema que se abre, a mensagem que voa, a linha da resposta e as grelhas que se arrumam.
import { feel } from '../../lib/touch';
import { arriving, still } from '../motion';
import { c } from '../../theme/tokens.stylex';
import { mix, OUT, spring, TIME } from './spring';

// ---------- tema ----------
let touch = { x: innerWidth / 2, y: 0 };
export const point = (e: MouseEvent) => { const r = (e.target as Element).getBoundingClientRect?.(); touch = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : touch; };
export function theme(run: () => void) {
  const root = document.documentElement; if (still() || !document.startViewTransition || document.hidden) return run(); root.dataset.tinta = ''; const { x, y } = touch, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const v = document.startViewTransition(() => { run(); return new Promise<void>((r) => { setTimeout(r); }); }), end = () => { delete root.dataset.tinta; };
  v.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: TIME.longo * 1.4, easing: OUT, pseudoElement: '::view-transition-new(root)' })).catch(() => {}); v.finished.then(end, end);
}

// ---------- mensagem ----------
let flight: { log: Element; box: DOMRect; until: number; fly?: () => void } | undefined;
const mine = (log: Element) => [...log.querySelectorAll<HTMLElement>('[data-minha]')].at(-1);
export function send(field: HTMLElement) { const log = field.closest('[data-conversa]')?.querySelector('[role=log]'); if (!log || still()) return; flight = { log, box: field.getBoundingClientRect(), until: performance.now() + 1500 }; }
/** A bolha sai do campo onde se escreveu e segue o lugar dela, mesmo que a conversa role ou a mensagem fique logo entregue. */
export function landed(node: HTMLElement) {
  const f = flight, el = f?.log.contains(node) && (node.matches('[data-minha]') ? node : node.querySelector<HTMLElement>('[data-minha]')); if (!f || !el) return; if (f.fly) return f.fly(); if (performance.now() > f.until) { flight = undefined; return; }
  const ghost = el.cloneNode(true) as HTMLElement, look = getComputedStyle(el); let real = el; const w = el.offsetWidth;
  ghost.setAttribute('aria-hidden', 'true'); ghost.removeAttribute('data-minha'); Object.assign(ghost.style, { position: 'fixed', left: '0', top: '0', width: `${w}px`, margin: '0', zIndex: '30', pointerEvents: 'none', opacity: '1', backgroundColor: look.backgroundColor, color: look.color, transformOrigin: '0 0' });
  const hide = () => { const now = mine(f.log); if (now && now !== real) real.style.visibility = ''; if (now) { real = now; real.style.visibility = 'hidden'; } }; hide(); document.body.append(ghost); f.fly = hide;
  const own = look.backgroundColor, ink = look.color; ghost.animate([{ backgroundColor: c.inset, color: c.ink }, { backgroundColor: own, color: ink }], { duration: TIME.medio, easing: 'ease-out' });
  spring(0, (k) => { const r = real.getBoundingClientRect(), up = Math.min(1, k) ** 0.7; ghost.style.transform = `translate(${mix(f.box.left, r.left, k)}px, ${mix(f.box.top, r.top, up)}px)`; }, { stiff: 150, damp: 22 }).to(1, 0, () => { ghost.remove(); real.style.visibility = ''; const now = mine(f.log); if (now) now.style.visibility = ''; flight = undefined; });
}
/** Mostra de onde vem a resposta. Sem movimento, a linha aparece já desenhada e fica o mesmo tempo. */
export function trace(from: HTMLElement, to: HTMLElement) {
  const box = to.closest<HTMLElement>('[role=log]'); if (!box) return; box.querySelector('.m-linha')?.remove(); box.style.position = 'relative'; const o = box.getBoundingClientRect(), mid = (el: HTMLElement) => { const r = (el.querySelector('[data-bolha]') ?? el).getBoundingClientRect(); return { x: r.left - o.left - 3, y: r.top - o.top + box.scrollTop + Math.min(24, r.height / 2) }; }, a = mid(from), b = mid(to), side = 4;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), line = document.createElementNS('http://www.w3.org/2000/svg', 'path'), dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), bend = Math.min(18, Math.abs(a.y - b.y) / 2);
  svg.classList.add('m-linha'); svg.setAttribute('aria-hidden', 'true'); Object.assign(svg.style, { height: `${box.scrollHeight}px` }); line.setAttribute('pathLength', '1'); line.setAttribute('d', `M${a.x} ${a.y}Q${side} ${a.y} ${side} ${a.y - bend}L${side} ${b.y + bend}Q${side} ${b.y} ${b.x} ${b.y}`); dot.setAttribute('cx', String(b.x)); dot.setAttribute('cy', String(b.y)); dot.setAttribute('r', '4'); svg.append(line, dot); box.append(svg);
  if (!still()) { line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: TIME.longo * 1.3, easing: OUT }); dot.animate([{ scale: 0 }, { scale: 0, offset: 0.7 }, { scale: 1 }], { duration: TIME.longo * 1.6 }); } feel('passo'); setTimeout(() => svg.remove(), 1900);
}

// ---------- grelhas ----------
type Box = { x: number; y: number; w: number; h: number }; const was = new WeakMap<Element, Map<Element, Box>>();
const measure = (el: Element) => new Map([...el.children].slice(0, 80).map((k) => { const n = k as HTMLElement; return [k, { x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight }]; }));
/** O que já cá estava desliza para o lugar novo e o que chegou entra. Se mudar outra vez a meio, parte de onde se vê: sem salto e sem somar animações, que não corriam na placa gráfica. */
export function settle(el: Element) {
  const old = was.get(el), now = measure(el); was.set(el, now); if (!old || still()) return; const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; let fresh = 0; const calm = arriving(), kept = [...now.keys()].some((k) => old.has(k));
  for (const [k, n] of now) {
    const o = old.get(k); if (!n.w || !n.h) continue;
    // Se nada ficou do que lá estava, é o esqueleto que deu lugar ao conteúdo: esse já aparece no sítio.
    if (!o) { if (kept) k.animate([{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], { duration: TIME.medio, delay: Math.min(6, fresh++) * 24, easing: OUT, fill: 'backwards' }); continue; }
    if (calm || !o.w || Math.abs(o.x - n.x) + Math.abs(o.y - n.y) < 3) continue; const run = k.getAnimations().find((a) => a.id === 'lugar'), [x = 0, y = 0] = run ? getComputedStyle(k).translate.split(' ').map((v) => parseFloat(v) || 0) : []; run?.cancel();
    k.animate([{ translate: `${o.x - n.x + x}px ${o.y - n.y + y}px` }, { translate: '0 0' }], { id: 'lugar', duration: TIME.longo, easing: OUT });
  }
}
/** Quem sai da página também dá sinal, já sem pai: deixa-se de vigiar. Cada grelha arruma-se uma só vez por volta. */
const grid = new ResizeObserver((all) => { const due = new Set<Element>(); for (const { target } of all) { const box = target.matches('[data-fluxo]') ? target : target.parentElement; if (!target.isConnected || !box) grid.unobserve(target); else due.add(box); } due.forEach(settle); });
export const watchGrid = (el: Element) => { if (was.has(el)) return; was.set(el, measure(el)); grid.observe(el); for (const k of el.children) grid.observe(k); };
export const regrid = (el: Element) => { for (const k of el.children) if (!was.get(el)?.has(k)) grid.observe(k); settle(el); };
