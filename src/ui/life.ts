// Microtransições que não precisam de estar em cada componente: um só observador e poucos ouvintes, carregados depois da página.
// Nada disto muda o conteúdo ou o estado; com "Menos movimento" ligado, nada corre.
import { q, queryClient } from '../api/queries';
import { c } from '../theme/tokens.stylex';
import { still } from './motion';
import { startMotor } from './motor';
import { OUT, rich, SPRING } from './motor/spring';
import { feel } from '../lib/touch';

const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };

// ---------- botões e campos ----------
/** Onda que nasce onde se toca. Vive numa cópia da moldura do botão, para não mexer nos filhos dele. */
function ripple(e: PointerEvent) {
  const el = (e.target as Element).closest?.<HTMLElement>('button, [role=menuitem], [data-onda]'); if (!el || (el as HTMLButtonElement).disabled || still() || !rich()) return;
  const r = el.getBoundingClientRect(); if (r.width > 520 || r.height > 90) return;
  const box = document.createElement('span'), dot = document.createElement('span'), far = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY));
  // Uma caixa de diálogo ou um menu estão na camada de topo: a onda tem de nascer lá dentro.
  const host = el.closest<HTMLElement>('dialog, [popover]') ?? document.body, moved = host !== document.body && getComputedStyle(host).transform !== 'none', h = moved ? host.getBoundingClientRect() : { left: 0, top: 0 };
  box.setAttribute('aria-hidden', 'true'); Object.assign(box.style, { position: 'fixed', left: `${r.left - h.left}px`, top: `${r.top - h.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: getComputedStyle(el).borderRadius, overflow: 'hidden', pointerEvents: 'none', zIndex: '60', color: getComputedStyle(el).color });
  Object.assign(dot.style, { position: 'absolute', left: `${e.clientX - r.left - far}px`, top: `${e.clientY - r.top - far}px`, width: `${far * 2}px`, height: `${far * 2}px`, borderRadius: '50%', backgroundColor: 'currentColor' });
  box.append(dot); host.append(box);
  const a = dot.animate([{ transform: 'scale(.1)', opacity: 0.2 }, { transform: 'scale(1)', opacity: 0 }], { duration: 280, easing: OUT }); a.onfinish = a.oncancel = () => box.remove();
}
/** Encolhe para ganhar balanço, estica ao subir e pousa. */
const pop = (el: Element, big = 1.18) => { if (!still()) el.animate([{ scale: '1' }, { scale: '1.1 .84', offset: 0.2 }, { scale: `${big - 0.1} ${big + 0.04}`, offset: 0.55 }, { scale: '1.03 .97', offset: 0.8 }, { scale: '1' }], { duration: 280, easing: 'ease-out' }); };
const shake = (el: Element) => { if (!still()) el.animate([0, -7, 6, -4, 3, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 280, easing: 'ease-out' }); };
const wrong = new WeakSet<Element>();
/** Um campo recusado treme e fica marcado; quando passa a estar certo, o contorno muda de erro para certo. */
function invalid(e: Event) { const el = e.target as HTMLInputElement; if (!el.matches('input, textarea')) return; shake(el.closest('label, [data-campo]') ?? el); el.style.boxShadow = `0 0 0 2px ${c.danger}`; if (!wrong.has(el)) feel('erro'); wrong.add(el); }
function mended(e: Event) {
  const el = e.target as HTMLInputElement; if (!wrong.has(el) || !el.validity?.valid) return; wrong.delete(el); el.style.boxShadow = '';
  if (!still()) el.animate([{ boxShadow: `0 0 0 2px ${c.danger}` }, { boxShadow: `0 0 0 3px ${c.live}`, offset: 0.35 }, { boxShadow: '0 0 0 0 transparent' }], { duration: 900, easing: OUT });
}

// ---------- continuidade entre páginas ----------
/** O avatar ou a publicação em que se carrega é o mesmo elemento na página seguinte. Só um de cada vez pode ter o nome. */
function carry(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || still()) return;
  const link = (e.target as Element).closest?.<HTMLAnchorElement>('#conteudo a[href]'), path = link?.pathname ?? ''; if (!link) return;
  const face = /\/(perfil|grupos)\/[^/]+$/.test(path) && link.querySelector<HTMLElement>('[data-cara]'), card = /\/p\/[^/]+$/.test(path) && (link.closest('article')?.firstElementChild as HTMLElement | null | undefined), el = face || card; if (!el) return;
  const name = face ? 'cara' : 'ficha'; document.querySelectorAll<HTMLElement>(`[data-${name === 'cara' ? 'lead' : 'ficha'}]`).forEach((x) => { x.style.viewTransitionName = 'none'; });
  el.style.viewTransitionName = name; setTimeout(() => { el.style.viewTransitionName = ''; }, 1200);
}

/** Pede já os dados do destino, para o avatar ou a publicação terem para onde ir quando a página mudar. */
function ahead(e: PointerEvent) {
  const link = (e.target as Element).closest?.<HTMLAnchorElement>('#conteudo a[href]'), hit = link && /\/(perfil|grupos|p)\/([^/]+)$/.exec(link.pathname); if (!hit) return; const id = decodeURIComponent(hit[2]!);
  if (hit[1] === 'perfil') void queryClient.prefetchQuery(q('getProfile', { who: id })); else if (hit[1] === 'grupos') void queryClient.prefetchQuery(q('getGroup', { id })); else void queryClient.prefetchQuery(q('getPost', { id }));
}

/** Parar o rato sobre o nome ou a cara de alguém mostra o cartão dessa pessoa. Dentro de janelas e de cartões que já são da pessoa, não. */
let peek: ReturnType<typeof setTimeout> | undefined;
function meet(e: PointerEvent) {
  clearTimeout(peek); if (e.pointerType !== 'mouse' || e.buttons) return;
  const link = (e.target as Element).closest?.<HTMLAnchorElement>('#conteudo a[href]'), hit = link && /\/perfil\/([^/]+)$/.exec(link.pathname); if (!hit || link.pathname === location.pathname || link.closest('dialog, [data-gente]')) return;
  peek = setTimeout(() => { if (link.isConnected) void import('../features/Peek').then((m) => { if (link.matches(':hover')) m.openPeek(decodeURIComponent(hit[1]!), link); }).catch(() => {}); }, 480);
}

// ---------- listas: ordenar, filtrar, chegar e abrir ----------
type Spot = { x: number; y: number }; const spots = new WeakMap<Element, Map<Element, Spot>>(), tall = new WeakMap<Element, number>();
const place = (list: Element) => new Map([...list.children].slice(0, 80).map((k) => [k, { x: (k as HTMLElement).offsetLeft, y: (k as HTMLElement).offsetTop - (list as HTMLElement).offsetTop }]));
const eye = new ResizeObserver((all) => { for (const { target } of all) if (target.matches('ul, ol')) spots.set(target, place(target)); else if (!moving.has(target)) tall.set(target, (target as HTMLElement).offsetHeight); });
const moving = new WeakSet<Element>();
const enter = (list: Element[], step = 28) => list.slice(0, 12).forEach((k, i) => k.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 280, delay: i * step, easing: OUT, fill: 'backwards' }));
function flow(list: Element) {
  const was = spots.get(list), now = place(list); spots.set(list, now); if (!was || !visible(list)) return;
  const fresh: Element[] = []; let kept = 0;
  for (const [k, p] of now) { const o = was.get(k); if (!o) { fresh.push(k); continue; } kept++; const dx = o.x - p.x, dy = o.y - p.y; if (Math.abs(dx) + Math.abs(dy) > 2) k.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 280, easing: OUT }); }
  enter(fresh, kept ? 0 : 28);
  // Uma linha que chega sozinha a uma lista que já lá estava é novidade: realça-se um instante.
  if (fresh.length === 1 && kept && kept === was.size) fresh[0]!.animate([{ backgroundColor: c.soft }, { backgroundColor: c.soft, offset: 0.4 }, { backgroundColor: 'transparent' }], { duration: 1600 });
}
/** A altura do cartão acompanha o que abre ou fecha lá dentro. */
function stretch(card: HTMLElement) {
  const from = tall.get(card), to = card.offsetHeight; tall.set(card, to); if (from === undefined || Math.abs(from - to) < 8 || Math.abs(from - to) > 1400 || moving.has(card) || !visible(card)) return;
  moving.add(card); const over = card.style.overflow; card.style.overflow = 'clip';
  const a = card.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 280, easing: to > from ? SPRING : OUT }); a.onfinish = a.oncancel = () => { moving.delete(card); card.style.overflow = over; tall.set(card, card.offsetHeight); };
}

/** Os números sobem até ao valor. Se o valor mudar a meio, fica o novo. */
function tally(el: Element) {
  const node = el.firstChild; if (!(node instanceof Text) || !/^\d{1,3}(\D?\d{3})*$/.test(node.data) || el.childNodes.length > 1) return;
  const end = node.data, goal = Number(end.replace(/\D/g, '')), at = performance.now(); if (goal < 2) return; let last = end;
  const run = (now: number) => { if (node.data !== last || !node.isConnected) return; const k = Math.min(1, Math.max(0, now - at) / 700); last = k < 1 ? String(Math.round(goal * (1 - (1 - k) ** 3))) : end; node.data = last; if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run);
}
const pulse = (el: Element) => el.animate([{ boxShadow: `0 0 0 0 ${c.link}` }, { boxShadow: '0 0 0 9px transparent' }], { duration: 900, iterations: 2, easing: 'ease-out' });

function welcome(el: Element) {
  if (el.matches('[role=menu]')) [...el.children].slice(0, 14).forEach((k, i) => k.animate([{ opacity: 0, translate: '0 -6px' }, { opacity: 1, translate: '0 0' }], { duration: 200, delay: 20 + i * 24, easing: OUT, fill: 'backwards' }));
  if (el.matches('[role=alert]')) { shake(el); feel('erro'); }
  const all = (q: string) => (el.matches(q) ? [el] : [...el.querySelectorAll(q)]);
  all('[data-conta]').forEach(tally); all('[data-pulso]').slice(0, 4).forEach(pulse);
  all('main ul, main ol').forEach((l) => { if (spots.has(l)) return; spots.set(l, place(l)); eye.observe(l); if (l.closest('#conteudo header') || l.parentElement?.closest('ul')) { if (l.closest('nav')) enter([...l.children], 70); } else if (visible(l)) enter([...l.children]); });
  all('main article').forEach((a) => { const k = a.firstElementChild; if (k) eye.observe(k); });
}
function changed(list: MutationRecord[]) {
  if (still()) return; const lists = new Set<Element>(), cards = new Set<HTMLElement>();
  for (const m of list) {
    const at = m.target as Element, came = m.addedNodes[0];
    // Um ícone que troca por outro no mesmo sítio roda para dentro.
    if (came instanceof SVGSVGElement && list.some((o) => o.target === at && o.removedNodes[0] instanceof SVGSVGElement)) came.animate([{ opacity: 0, transform: 'rotate(-80deg) scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: SPRING });
    if (at.matches('main ul:not([data-fluxo]), main ol') && spots.has(at)) lists.add(at);
    for (const n of m.addedNodes) if (n instanceof HTMLElement) welcome(n);
    const card = at.closest('main article')?.firstElementChild as HTMLElement | null | undefined; if (card && tall.has(card)) cards.add(card);
  }
  lists.forEach(flow); cards.forEach(stretch);
}

// ---------- profundidade ----------
/** O cartão inclina-se para o rato, até 6 graus. */
function tilt(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return; const el = (e.target as Element).closest?.<HTMLElement>('[data-inclina]'); if (leaning && leaning !== el) { leaning.style.transform = ''; leaning = null; } if (!el || still() || !rich()) return;
  leaning = el; const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; el.style.transform = `perspective(800px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-3px)`;
}
let leaning: HTMLElement | null = null, frame = 0;
const parallax = () => { frame ||= requestAnimationFrame(() => { frame = 0; const img = document.querySelector<HTMLElement>('[data-capa] img'); if (img) { const max = img.offsetHeight * 0.16; img.style.transformOrigin = 'bottom'; img.style.transform = still() || !rich() ? '' : `translateY(${Math.min(max, scrollY * 0.22).toFixed(1)}px) scale(1.18)`; } }); };
/** Uma fotografia que acabou de chegar revela-se de cima para baixo e ganha nitidez. */
function reveal(e: Event) { const el = e.target; if (!(el instanceof HTMLImageElement) || !el.matches('[data-foto]') || el.dataset.vista || still()) return; el.dataset.vista = '1'; if (el.closest('[data-capa]')) parallax(); const own = getComputedStyle(el).filter, base = own === 'none' ? '' : own;
  // Já se via desfocada: só ganha nitidez.
  if (el.style.backgroundImage || getComputedStyle(el).backgroundImage !== 'none') { el.animate([{ filter: `${base} blur(14px)` }, { filter: `${base} blur(0)` }], { duration: 280, easing: OUT }); return; } el.animate([{ clipPath: 'inset(0 0 100% 0)', filter: `${own === 'none' ? '' : own} blur(12px)` }, { clipPath: 'inset(0 0 0% 0)', filter: `${own === 'none' ? '' : own} blur(0)` }], { duration: 280, easing: OUT }); }

export function startLife() {
  if (!Element.prototype.animate) return; startMotor();
  const quiet = { passive: true, capture: true } as const;
  addEventListener('pointerdown', ripple, quiet); addEventListener('pointerover', ahead, quiet); addEventListener('pointerover', meet, quiet); addEventListener('pointerdown', () => clearTimeout(peek), quiet); addEventListener('pointermove', tilt, quiet); addEventListener('scroll', parallax, quiet); addEventListener('load', reveal, true); addEventListener('invalid', invalid, true); addEventListener('input', mended, true); addEventListener('click', carry, true);
  addEventListener('change', (e) => { const el = e.target as HTMLInputElement; if (el.matches('input[type=checkbox], input[type=radio]')) { feel('toque'); if (!el.matches('[role=switch]')) pop(el, 1.28); } }, true);
  addEventListener('click', (e) => { const el = (e.target as Element).closest?.('[aria-pressed]'); if (!el) return; feel('toque'); if (still()) return; if (el.closest('[data-escolhas]')) pop(el, 1.06); }, true);
  new MutationObserver(changed).observe(document.body, { childList: true, subtree: true }); still() || document.querySelectorAll('main ul, main ol, main article').forEach((el) => { if (el.matches('article')) { if (el.firstElementChild) eye.observe(el.firstElementChild); } else { spots.set(el, place(el)); eye.observe(el); } });
}
