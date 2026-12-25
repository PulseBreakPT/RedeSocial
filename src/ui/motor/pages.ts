// Ir e voltar: cada mudança de página mexe-se para o lado que faz sentido, e no telemóvel espreita-se a anterior antes de largar.
import { t } from '../../lib/i18n';
import { feel } from '../../lib/touch';
import { still } from '../motion';
import { shrink } from './nav';
import { between, OUT, pace, spring, TIME } from './spring';

const root = document.documentElement, main = () => document.getElementById('conteudo'), here = () => (history.state as { idx?: number } | null)?.idx ?? 0;
/** A ordem por que as zonas aparecem nos menus: ir para a seguinte anda para a direita. */
const ORDER = ['', 'videos', 'notificacoes', 'mensagens', 'amigos', 'grupos', 'eventos', 'explorar', 'diretos', 'guardados', 'atividade', 'memorias'];
const parts = (path: string) => path.slice(import.meta.env.BASE_URL.length - 1).split('/').filter(Boolean);
let wait: ReturnType<typeof setTimeout> | undefined;
const go = (way: string) => { root.dataset.rumo = way; clearTimeout(wait); wait = setTimeout(() => { delete root.dataset.rumo; }, 700); };
/** Abrir uma coisa aproxima; mudar de zona anda para o lado. */
export function heading(e: MouseEvent) {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]'); if (!a || a.origin !== location.origin || e.metaKey || e.ctrlKey) return; const to = parts(a.pathname), from = parts(location.pathname);
  if (to.length > 1 && to[0] !== 'definicoes') return go('dentro'); const i = ORDER.indexOf(to[0] ?? ''), k = ORDER.indexOf(from[0] ?? ''); go(i >= 0 && k >= 0 && i < k ? 'esquerda' : 'direita');
}

// ---------- a página de onde se veio ----------
interface Left { nodes: HTMLElement[]; y: number; title: string }
const trail = new Map<number, Left>(); let at = here(), y = scrollY, title = document.title;
/** O que o React acaba de tirar da página ainda está inteiro: guarda-se tal como estava, sem copiar nada. */
export function turned(list: MutationRecord[]) {
  const host = main(), gone = list.filter((m) => m.target === host).flatMap((m) => [...m.removedNodes]).filter((n): n is HTMLElement => n instanceof HTMLElement), now = here();
  if (gone.length && now !== at) { if (now > at) trail.set(now - 1, { nodes: gone, y, title }); for (const k of trail.keys()) if (k >= now || k < now - 3) trail.delete(k); }
  if (now !== at) { at = now; y = scrollY; bar(true); cover(); shrink(true); } title = document.title; edge.hidden = !inside();
}
const inside = () => at > 0 && matchMedia('(pointer: coarse)').matches && parts(location.pathname).length > 1;
const edge = document.createElement('div');

/** Arrastar da margem esquerda ou, com `now`, de qualquer parte da página. Onde o sistema já tem este gesto, é ele que fica com o dedo e isto não chega a começar. */
export const goBack = () => !edge.hidden;
export function peek(e: PointerEvent, now?: PointerEvent) {
  if (!e.isPrimary || e.button || document.querySelector('dialog[open]')) return; const host = main(), kids = [...host?.children ?? []] as HTMLElement[]; if (!kids.length) return;
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, speed = pace(), wide = innerWidth, back = trail.get(at - 1), under = document.createElement('div'); let on = false, ready = false;
  const draw = (x: number) => { const k = between(x / wide, 0, 1); for (const el of kids) { el.style.translate = `${Math.max(0, x)}px 0`; } under.style.setProperty('--volta-k', String(k)); };
  const slide = spring(0, draw), begin = () => {
    on = true; edge.setPointerCapture(id); under.className = 'm-atras'; under.inert = true; under.setAttribute('aria-hidden', 'true'); const top = document.querySelector<HTMLElement>('[data-barra]')?.getBoundingClientRect().bottom ?? 0;
    if (back) { const box = document.createElement('div'); box.style.translate = `0 ${Math.max(0, top) - back.y}px`; box.append(...back.nodes); under.append(box); } else { const p = document.createElement('p'); p.textContent = t('Voltar atrás'); under.append(p); }
    for (const el of kids) { el.style.position = 'relative'; el.style.zIndex = '1'; } document.body.append(under); root.dataset.puxar = '';
  };
  const clear = () => { under.remove(); for (const el of kids) el.style.translate = el.style.position = el.style.zIndex = ''; delete root.dataset.puxar; };
  const move = (k: PointerEvent) => { if (k.pointerId !== id) return; const dx = k.clientX - x0, dy = Math.abs(k.clientY - y0); if (!on) { if (dy > 10 && dy > dx) return end(k); if (dx < 8) return; begin(); } speed.add(k.clientX, k.timeStamp); const was = ready; ready = dx > wide * 0.35; if (ready !== was) feel('limite'); slide.set(dx); };
  const end = (k: PointerEvent) => {
    if (k.pointerId !== id) return; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    if (!on) { if (k.type === 'pointerup' && Math.hypot(k.clientX - x0, k.clientY - y0) < 8) { edge.hidden = true; (document.elementFromPoint(k.clientX, k.clientY) as HTMLElement | null)?.click(); edge.hidden = false; } return; }
    const v = speed.speed(k.timeStamp); if (k.type === 'pointercancel' || k.clientX - x0 + v * 180 < wide * 0.45) return slide.to(0, Math.min(0, v), clear);
    slide.to(wide, Math.max(v, 0.6), () => { go('nada'); let late: ReturnType<typeof setTimeout> | undefined = undefined; const done = () => { clearTimeout(late); watch.disconnect(); requestAnimationFrame(() => requestAnimationFrame(clear)); }, watch = new MutationObserver(done); watch.observe(host!, { childList: true, subtree: true }); late = setTimeout(done, 900); history.back(); });
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); if (now) move(now);
}

// ---------- a barra e a capa acompanham o dedo ----------
let off = 0, stopped: ReturnType<typeof setTimeout> | undefined; const lift = spring(0, (n) => { off = n; const el = document.querySelector<HTMLElement>('[data-barra]'); if (el) el.style.translate = n ? `0 ${-n}px` : ''; document.body.style.setProperty('--barra-fora', `${n}px`); });
/** No telemóvel a barra sai e volta à medida do scroll, ponto por ponto; parada a meio, decide-se pelo lado mais perto. */
function bar(reset = false) {
  const el = document.querySelector<HTMLElement>('[data-barra]'), dy = scrollY - y; y = scrollY; if (!el) return; const high = el.offsetHeight - parseFloat(getComputedStyle(el).paddingTop || '0');
  if (reset || still() || innerWidth > 640 || el.contains(document.activeElement) || root.dataset.puxar !== undefined) { if (off) lift.set(0); return; }
  lift.set(between(off + dy, 0, Math.min(high, Math.max(0, scrollY)))); clearTimeout(stopped); if (off > 0 && off < high) stopped = setTimeout(() => lift.to(off > high / 2 && scrollY > high ? high : 0), 140);
}
/** Quando o nome sai por cima, passa para uma faixa estreita debaixo da barra. */
function cover() {
  const strip = document.querySelector<HTMLElement>('[data-compacta]'), h1 = document.querySelector('#conteudo h1'), word = document.querySelector<HTMLElement>('[data-barra] [data-palavra]');
  // Sem capa, o título grande sai por cima e passa para a barra.
  if (word) { const top = word.closest('[data-barra]')!.getBoundingClientRect().bottom; if (!strip && h1 && scrollY > 0 && parts(location.pathname).length && h1.getBoundingClientRect().bottom < top + 6) word.dataset.palavra = document.title.split(' · ')[0]; else if (word.dataset.palavra) word.dataset.palavra = ''; }
  if (!strip || !h1) return; const line = strip.getBoundingClientRect().top, k = between((line + 14 - h1.getBoundingClientRect().bottom) / 44 + 1, 0, 1), show = still() ? Math.round(k) : k;
  strip.style.setProperty('--k', show.toFixed(3)); strip.inert = show < 0.5;
}
let frame = 0; export const scrolled = () => { frame ||= requestAnimationFrame(() => { frame = 0; bar(); cover(); shrink(); }); };
export function startPages() {
  edge.className = 'm-borda'; edge.setAttribute('aria-hidden', 'true'); edge.hidden = !inside(); edge.addEventListener('pointerdown', peek); document.body.append(edge); cover();
  addEventListener('popstate', () => { if (root.dataset.rumo !== 'nada') go('fora'); }, true); addEventListener('focusin', (e) => { if (off && (e.target as Element).closest?.('[data-barra]')) lift.to(0); });
}
/** Só entra o que é novo: o que fica igual nos dois separadores não se mexe. Nunca se anima uma imagem da região, porque a altura muda e ela esticava. */
export function swap(el: HTMLElement, side: number, run: () => void) {
  if (still()) return run();
  const eye = new MutationObserver((list) => {
    const fresh = list.flatMap((m) => [...m.addedNodes]).filter((n): n is HTMLElement => n instanceof HTMLElement && n.isConnected); if (!fresh.length) return; eye.disconnect(); clearTimeout(late);
    // Sem este corte, o que entra de lado alarga a página no telemóvel e a barra de baixo salta.
    el.style.overflowX = 'clip'; setTimeout(() => { el.style.overflowX = ''; }, TIME.medio + 60);
    for (const n of fresh.slice(0, 12)) n.animate([{ opacity: 0, translate: `${Math.sign(side) * 14}px 0` }, { opacity: 1, translate: '0 0' }], { duration: TIME.medio, easing: OUT });
  }), late = setTimeout(() => eye.disconnect(), 600);
  eye.observe(el, { childList: true, subtree: true }); run();
}
