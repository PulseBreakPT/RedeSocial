// A barra de baixo e os gestos de lado: encolhe com o scroll, abre atalhos ao manter o dedo, corre-se com o dedo e troca de separador.
import { feel } from '../../lib/touch';
import { still } from '../motion';
import { goBack, peek } from './pages';
import { pace, rubber, SPRING, spring } from './spring';

const root = document.documentElement, bar = () => document.querySelector<HTMLElement>('[data-abas]');
const KINDS = ['inicio', 'videos', 'criar', 'mensagens', 'menu'] as const;

// ---------- encolher ----------
let y = scrollY, run = 0;
/** Só muda depois de se andar um bocado para o mesmo lado, para não ficar a tremer. */
export function shrink(reset = false) {
  const dy = scrollY - y; y = scrollY; if (reset || scrollY < 120) { run = 0; delete root.dataset.curta; return; }
  run = Math.sign(dy) === Math.sign(run) ? run + dy : dy; if (run > 48) root.dataset.curta = ''; else if (run < -24) delete root.dataset.curta;
}

// ---------- tocar ----------
/** Cada ícone tem o seu gesto: amassa, estica e pousa. O da claquete bate, o da conversa abana. */
const MOVES: Partial<Record<(typeof KINDS)[number], string[]>> = { videos: ['none', 'rotate(-14deg)', 'rotate(6deg)', 'none'], mensagens: ['none', 'rotate(-10deg)', 'rotate(9deg)', 'none'] };
export function tapped(e: Event) {
  const el = (e.target as Element).closest?.<HTMLElement>('[data-abas] > *'); if (!el || still()) return; const icon = el.querySelector<HTMLElement | SVGElement>('svg, [data-cara]') ?? el, i = [...el.parentElement!.children].indexOf(el), turn = MOVES[KINDS[i]!] ?? ['none', 'none', 'none', 'none'];
  icon.animate([{ scale: '1 1', translate: '0 0', transform: turn[0]! }, { scale: '1.16 .8', translate: '0 2px', transform: turn[1]!, offset: 0.25 }, { scale: '.9 1.16', translate: '0 -4px', transform: turn[2]!, offset: 0.6 }, { scale: '1 1', translate: '0 0', transform: turn[3]! }], { duration: 280, easing: 'ease-out' });
}

// ---------- manter o dedo e correr a barra ----------
const eat = () => { const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 350); };
export function press(e: PointerEvent) {
  const nav = bar(), first = (e.target as Element).closest?.<HTMLElement>('[data-abas] > *'); if (!nav || !first || !e.isPrimary || e.button) return;
  const seats = [...nav.children] as HTMLElement[], id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let held = false, slid = false, aim = first;
  const mark = (el?: HTMLElement) => { for (const k of seats) if (k === el) k.dataset.mira = ''; else delete k.dataset.mira; };
  const wait = setTimeout(() => { held = true; feel('toque'); if (!still()) first.animate([{ scale: '1' }, { scale: '.88' }, { scale: '1' }], { duration: 240, easing: SPRING }); }, 420);
  const move = (k: PointerEvent) => {
    if (k.pointerId !== id || held) return; if (!slid) { if (Math.hypot(k.clientX - x0, k.clientY - y0) < 14) return; clearTimeout(wait); if (e.pointerType === 'mouse' || Math.abs(k.clientX - x0) < Math.abs(k.clientY - y0)) return done(k); slid = true; }
    const el = seats.find((q) => { const r = q.getBoundingClientRect(); return k.clientX >= r.left && k.clientX < r.right; }), over = el && k.clientY > nav.getBoundingClientRect().top - 60 ? el : first; if (over !== aim) { aim = over; feel('toque'); } mark(aim);
  };
  const done = (k: PointerEvent) => {
    if (k.pointerId !== id) return; clearTimeout(wait); mark(); removeEventListener('pointermove', move); removeEventListener('pointerup', done); removeEventListener('pointercancel', done); if (k.type !== 'pointerup') return;
    if (held) { eat(); const kind = KINDS[seats.indexOf(first)] ?? 'criar', seat = first.getBoundingClientRect(); if (kind === 'criar') return void import('../../layout/composer-state').then((m) => m.openComposer()); void import('../../layout/Quick').then((m) => m.openQuick(kind, seat), () => {}); }
    // O clique do próprio dedo cai no separador onde começou: espera-se que passe.
    else if (slid) { eat(); if (aim !== first) setTimeout(() => aim.click(), 360); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', done); addEventListener('pointercancel', done);
}

// ---------- de lado, no conteúdo ----------
/** O que já usa o gesto de lado fica com ele: filas que rolam, campos, vídeos, mapas e as bolhas de uma conversa. */
function taken(el: Element | null, host: Element): boolean {
  for (let k = el; k && k !== host; k = k.parentElement) { if (k.matches('input, textarea, select, video, [contenteditable], [role=slider], [data-minha], [data-deles], [data-sem-gesto]')) return true; const look = getComputedStyle(k); if (look.touchAction === 'none' || (k.scrollWidth > k.clientWidth + 4 && /auto|scroll/.test(look.overflowX))) return true; } return false;
}
export function sideways(e: PointerEvent) {
  const host = document.getElementById('conteudo'), at = e.target as Element; if (!host || e.pointerType !== 'touch' || !e.isPrimary || !host.contains(at) || document.querySelector('dialog[open]') || taken(at, host)) return;
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, speed = pace(), body = host.querySelector<HTMLElement>('[data-corpo]'); let tab: HTMLElement | undefined, deep = false; const back = spring(0, (n) => { if (body) body.style.translate = n ? `${n}px 0` : ''; });
  const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
  const move = (k: PointerEvent) => {
    if (k.pointerId !== id) return; const dx = k.clientX - x0, dy = Math.abs(k.clientY - y0); speed.add(k.clientX, k.timeStamp);
    if (!tab) {
      if (dy > 10 && dy > Math.abs(dx)) return off(); if (Math.abs(dx) < 16) return; if (Math.abs(dx) < dy * 1.6) return off();
      const all = [...host.querySelectorAll<HTMLElement>(':scope > header [data-separadores] > button')], i = all.findIndex((q) => q.getAttribute('aria-pressed') === 'true'); tab = i < 0 ? undefined : all[i - Math.sign(dx)];
      if (!tab || !body) { off(); if (dx > 0 && goBack()) peek(e, k); return; } body.setPointerCapture(id);
    }
    back.set(rubber(dx, 84)); const far = Math.abs(dx) > 72; if (far !== deep) { deep = far; if (far) feel('limite'); }
  };
  const end = (k: PointerEvent) => { if (k.pointerId !== id) return; off(); if (!tab) return; const dx = k.clientX - x0, go = k.type === 'pointerup' && (Math.abs(dx) > 72 || Math.sign(speed.speed(k.timeStamp)) === Math.sign(dx) && Math.abs(speed.speed(k.timeStamp)) > 0.5); if (go) { back.set(0); tab.click(); } else back.to(0); };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
