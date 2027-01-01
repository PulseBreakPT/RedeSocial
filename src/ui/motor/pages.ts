// Ir e voltar: cada mudança de página mexe-se para o lado que faz sentido, e no telemóvel espreita-se a anterior antes de largar.
import { bareTitle } from '../../lib/titulo';
import { t } from '../../lib/i18n';
import { feel } from '../../lib/touch';
import { still } from '../motion';
import { shrink, unfold } from './nav';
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
  if (to.length > 1 && (to[0] !== 'definicoes' || innerWidth <= 640)) return go('dentro'); const i = ORDER.indexOf(to[0] ?? ''), k = ORDER.indexOf(from[0] ?? ''); go(i >= 0 && k >= 0 && i < k ? 'esquerda' : 'direita');
}

// ---------- a página de onde se veio ----------
interface Left { nodes: HTMLElement[]; y: number; title: string }
const trail = new Map<number, Left>(); let at = here(), y = scrollY, title = bareTitle();
/** O que o React acaba de tirar da página ainda está inteiro: guarda-se tal como estava, sem copiar nada. */
export function turned(list: MutationRecord[]) {
  const host = main(), gone = list.filter((m) => m.target === host).flatMap((m) => [...m.removedNodes]).filter((n): n is HTMLElement => n instanceof HTMLElement), now = here();
  if (gone.length && now !== at) { if (now > at) trail.set(now - 1, { nodes: gone, y, title }); for (const k of trail.keys()) if (k >= now || k < now - 3) trail.delete(k); }
  if (now !== at) { at = now; y = scrollY; cover(); shrink(true); } title = bareTitle(); edge.hidden = !inside();
}
const inside = () => at > 0 && matchMedia('(pointer: coarse)').matches && parts(location.pathname).length > 0;
/** Mudou-se de página, mesmo que o React tenha aproveitado a que lá estava. */
export const moved = () => here() !== at;
const edge = document.createElement('div');

/** Arrastar da margem esquerda ou, com `now`, de qualquer parte da página. Onde o sistema já tem este gesto, é ele que fica com o dedo e isto não chega a começar. */
export const goBack = () => !edge.hidden;
export function peek(e: PointerEvent, now?: PointerEvent) {
  if (!e.isPrimary || e.button || document.hidden || document.querySelector('dialog[open]')) return; const host = main(), kids = [...host?.children ?? []] as HTMLElement[]; if (!kids.length) return;
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, speed = pace(), wide = innerWidth, back = trail.get(at - 1), under = document.createElement('div'); let on = false, ready = false;
  const draw = (x: number) => { const k = between(x / wide, 0, 1); for (const el of kids) { el.style.translate = `${Math.max(0, x)}px 0`; } under.style.setProperty('--volta-k', String(k)); };
  const slide = spring(0, draw), begin = () => {
    on = true; edge.setPointerCapture(id); under.className = 'm-atras'; under.inert = true; under.setAttribute('aria-hidden', 'true'); const top = document.querySelector<HTMLElement>('[data-barra]')?.getBoundingClientRect().bottom ?? 0;
    if (back) { const box = document.createElement('div'); box.style.translate = `0 ${Math.max(0, top) - back.y}px`; box.append(...back.nodes); under.append(box); } else { const p = document.createElement('p'); p.textContent = t('Voltar atrás'); under.append(p); }
    for (const el of kids) { el.style.position = 'relative'; el.style.zIndex = '1'; } document.body.append(under); root.dataset.puxar = '';
  };
  const clear = () => { under.remove(); for (const el of kids) el.style.translate = el.style.position = el.style.zIndex = ''; delete root.dataset.puxar; };
  const move = (k: PointerEvent) => { if (k.pointerId !== id) return; const dx = k.clientX - x0, dy = Math.abs(k.clientY - y0); if (!on) { if (dy > 10 && dy > dx) return end(k); if (dx < 8) return; begin(); } speed.add(k.clientX, k.timeStamp); const was = ready; ready = dx > wide * 0.35; if (ready !== was) feel('limite'); slide.set(dx); };
  const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hidden); edge.removeEventListener('lostpointercapture', lost); };
  // Uma interrupção não é uma confirmação do gesto. Limpar já, sem esperar por frames em segundo plano.
  const cancel = () => { off(); if (on) { slide.stop(); clear(); if (edge.hasPointerCapture?.(id)) edge.releasePointerCapture(id); } };
  const hidden = () => { if (document.hidden) cancel(); }, lost = (k: PointerEvent) => { if (k.pointerId === id) cancel(); };
  const end = (k: PointerEvent) => {
    if (k.pointerId !== id) return; off();
    if (!on) { if (k.type === 'pointerup' && Math.hypot(k.clientX - x0, k.clientY - y0) < 8) { edge.hidden = true; (document.elementFromPoint(k.clientX, k.clientY) as HTMLElement | null)?.click(); edge.hidden = false; } return; }
    const v = speed.speed(k.timeStamp); if (k.type === 'pointercancel' || k.clientX - x0 + v * 180 < wide * 0.45) return slide.to(0, Math.min(0, v), clear);
    slide.to(wide, Math.max(v, 0.6), () => { go('nada'); let late: ReturnType<typeof setTimeout> | undefined = undefined; const done = () => { clearTimeout(late); watch.disconnect(); requestAnimationFrame(() => requestAnimationFrame(clear)); }, watch = new MutationObserver(done); watch.observe(host!, { childList: true, subtree: true }); late = setTimeout(done, 900); history.back(); });
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('blur', cancel); document.addEventListener('visibilitychange', hidden); edge.addEventListener('lostpointercapture', lost); if (now) move(now);
}

// ---------- a capa acompanha o dedo ----------
/** Quando o nome sai por cima, passa para uma faixa estreita debaixo da barra. */
export function cover() {
  const strip = document.querySelector<HTMLElement>('[data-compacta]'), h1 = document.querySelector('#conteudo h1'), word = document.querySelector<HTMLElement>('[data-barra] [data-palavra]');
  // Sem capa, o título grande sai por cima e passa para a barra.
  if (word) { const top = word.closest('[data-barra]')!.getBoundingClientRect().bottom; if (!strip && h1 && scrollY > 0 && parts(location.pathname).length && h1.getBoundingClientRect().bottom < top + 6) word.dataset.palavra = bareTitle().split(' | ')[0]; else if (word.dataset.palavra) word.dataset.palavra = ''; }
  let show = 0, line = document.querySelector('[data-barra]')?.getBoundingClientRect().bottom ?? 0;
  if (strip && h1) { const top = strip.getBoundingClientRect().top, k = between(Math.min((top + 14 - h1.getBoundingClientRect().bottom) / 44 + 1, scrollY / 44), 0, 1); show = still() ? Math.round(k) : k; strip.style.setProperty('--k', show.toFixed(3)); strip.inert = show < 0.5; if (show >= 0.5) line = strip.firstElementChild!.getBoundingClientRect().bottom; }
  // Os cantos redondos só nascem quando a folha chega à barra. Antes disso está lá a moldura, e recortavam-na.
  const head = document.querySelector('#conteudo > header'), under = !!head && scrollY > 0 && head.getBoundingClientRect().bottom <= line + 0.5; if ('folha' in root.dataset !== under) root.toggleAttribute('data-folha', under);
  // O véu da barra de baixo é da cor do que tapa: com a moldura até ao fundo, branco era uma faixa.
  const low = head ? innerHeight - head.getBoundingClientRect().bottom : 999, veil = low < 34 ? 'moldura' : low < 110 ? 'meio' : ''; if ((root.dataset.fundo ?? '') !== veil) { if (veil) root.dataset.fundo = veil; else delete root.dataset.fundo; }
}
let frame = 0; export const scrolled = () => { frame ||= requestAnimationFrame(() => { frame = 0; y = scrollY; shrink(); cover(); }); };
export function startPages() {
  edge.className = 'm-borda'; edge.setAttribute('aria-hidden', 'true'); edge.hidden = !inside(); edge.addEventListener('pointerdown', peek); document.body.append(edge); cover(); new ResizeObserver(cover).observe(document.body); addEventListener('resize', cover);
  addEventListener('popstate', () => { if (root.dataset.rumo !== 'nada') go('fora'); }, true); addEventListener('focusin', (e) => { if ((e.target as Element).closest?.('[data-barra], [data-abas]') && (e.target as Element).matches(':focus-visible')) unfold(); });
}
/** Só entra o que é novo: o que fica igual nos dois separadores não se mexe. Nunca se anima uma imagem da região, porque a altura muda e ela esticava. */
export function swap(el: HTMLElement, side: number, run: () => void) {
  if (still()) return run();
  const eye = new MutationObserver((list) => {
    const fresh = list.flatMap((m) => [...m.addedNodes]).filter((n): n is HTMLElement => n instanceof HTMLElement && n.isConnected); if (!fresh.length) return; eye.disconnect(); clearTimeout(late);
    // Sem este corte, o que entra de lado alarga a página no telemóvel e a barra de baixo salta.
    el.style.overflowX = 'clip'; setTimeout(() => { el.style.overflowX = ''; }, TIME.medio + 60);
    for (const n of fresh.slice(0, 12)) n.animate([{ opacity: 0, translate: `${Math.sign(side) * 28}px 0` }, { opacity: 1, translate: '0 0' }], { duration: TIME.medio, easing: OUT });
  }), late = setTimeout(() => eye.disconnect(), 600);
  eye.observe(el, { childList: true, subtree: true }); run();
}
