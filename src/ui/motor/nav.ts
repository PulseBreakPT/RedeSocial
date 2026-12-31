// A barra de baixo e os gestos de lado: encolhe com o scroll, abre atalhos ao manter o dedo, corre-se com o dedo e troca de separador.
import { flushSync } from 'react-dom';
import { feel } from '../../lib/touch';
import { still } from '../motion';
import { cover, goBack, peek } from './pages';
import { between, OUT, pace, rubber, SPRING, spring } from './spring';

const root = document.documentElement, bar = () => document.querySelector<HTMLElement>('[data-abas]');
const KINDS = ['inicio', 'explorar', 'criar', 'mensagens', 'menu'] as const;

// ---------- encolher ----------
/** Quantos pontos de scroll vão da barra inteira à barra curta. */
const ROOM = 72;
let y = scrollY, want = 0, way = 0, high = 0, stopped: ReturnType<typeof setTimeout> | undefined;
/** 0 é inteira, 1 é curta. As duas barras saem daqui, por isso andam sempre a par. Só se mexe, escala e esbate: nada muda de tamanho a sério, e a página não se volta a medir. */
const fold = spring(0, (k) => {
  // No cimo, a barra de cima já faz parte da página: nunca fica mais recolhida do que o que se andou, senão via-se o vazio por trás.
  const nav = bar(); nav?.style.setProperty('--c', k.toFixed(4)); if (nav && 'curta' in nav.dataset !== k > 0.5) nav.toggleAttribute('data-curta', k > 0.5);
  const top = document.querySelector<HTMLElement>('[data-barra]'), strip = document.querySelector<HTMLElement>('[data-compacta]'), off = Math.min(k * high, Math.max(0, scrollY)), up = off ? `0 ${(-off).toFixed(2)}px` : '';
  if (top) { top.style.translate = up; (top.firstElementChild as HTMLElement).style.opacity = up ? String(between(1 - (off / high) * 1.3, 0, 1)) : ''; } if (strip) strip.style.translate = up; cover();
}, { stiff: 260, damp: 32 });
/** As barras voltam inteiras, de onde estiverem. */
export const unfold = () => { want = 0; clearTimeout(stopped); if (fold.at || fold.moving) fold.to(0); };
/** Onde as barras devem estar depois de andar `dy`, com a página em `at`. No cimo estão sempre inteiras. */
export const folded = (from: number, dy: number, at: number) => between(from + dy / ROOM, 0, between(at / ROOM, 0, 1));
/** Parada a meio, acaba para o lado em que se ia; um toque de nada para o outro lado não chega para a virar. */
export const settle = (k: number, dir: number) => (dir > 0 ? (k > 0.2 ? 1 : 0) : k > 0.8 ? 1 : 0);
export function shrink(reset = false) {
  // Em alguns telemóveis a página estica para lá do fim e volta: isso não é andar.
  const now = between(scrollY, 0, Math.max(0, root.scrollHeight - innerHeight)), dy = now - y; y = now; if (reset || innerWidth > 760) return unfold(); if (!dy) return;
  const top = document.querySelector<HTMLElement>('[data-barra]'), nav = bar();
  if (root.dataset.puxar !== undefined || nav?.querySelector('[data-mira]') || document.activeElement?.closest('[data-barra], [data-abas]') && document.activeElement.matches(':focus-visible')) return unfold();
  high = top && innerWidth <= 640 ? top.offsetHeight - parseFloat(getComputedStyle(top).paddingTop || '0') : 0; way = dy; want = folded(want, dy, now); fold.to(want);
  clearTimeout(stopped); if (want > 0 && want < 1) stopped = setTimeout(() => { want = y > ROOM ? settle(want, way) : 0; fold.to(want); }, 110);
}

// ---------- menu do computador ----------
/** O conteúdo passa logo ao tamanho final e desliza até ao sítio, em vez de se refazer a cada passo. */
export function widen(run: () => void) {
  const side = document.querySelector<HTMLElement>('[data-lateral]'), page = document.querySelector<HTMLElement>('[data-empurra]:not([data-abas])'); if (!side || !page || still()) return run();
  const was = page.getBoundingClientRect().left; page.getAnimations().forEach((a) => { if (a.id === 'lateral') a.cancel(); }); flushSync(run); const by = was - page.getBoundingClientRect().left;
  if (!by) return; const time = { id: 'lateral', duration: 440, easing: OUT };
  // A abrir, o menu já tem a largura toda e destapa-se. A fechar, a página traz atrás dela uma faixa da cor do menu, para não se ver o fundo.
  if (by < 0) side.animate([{ clipPath: `inset(0 ${-by}px 0 0)` }, { clipPath: 'inset(0)' }], time); else page.style.boxShadow = `${-by}px 0 0 ${getComputedStyle(side).backgroundColor}`;
  const a = page.animate([{ transform: `translateX(${by}px)` }, { transform: 'none' }], time); a.onfinish = a.oncancel = () => { page.style.boxShadow = ''; };
}

// ---------- tocar ----------
/** O ícone cede ao toque e volta. */
export function tapped(e: Event) {
  const el = (e.target as Element).closest?.<HTMLElement>('[data-abas] > *'); if (!el || still()) return;
  const kind = KINDS[[...el.parentElement!.children].indexOf(el)], icon = el.querySelector<SVGElement>('svg'), of = '12px 12px', play = (k: Element | null | undefined, frames: Keyframe[], duration = 460) => k?.animate(frames, { duration, easing: 'cubic-bezier(.3,.3,.1,1)' });
  // Cada ícone faz o que a coisa dele faz: a porta abre, a agulha procura o norte, o balão fala.
  if (kind === 'inicio' && icon) { play(icon, [{ translate: '0 0' }, { translate: '0 -3px', offset: 0.4 }, { translate: '0 0' }]); return void play(icon.firstElementChild, [{ transform: 'scaleX(1)', transformOrigin: of }, { transform: 'scaleX(.2)', transformOrigin: of, offset: 0.45 }, { transform: 'scaleX(1)', transformOrigin: of }]); }
  if (kind === 'explorar' && icon) return void play(icon.lastElementChild, [0, 210, 165, 190, 180].map((n) => ({ transform: `rotate(${n}deg)`, transformOrigin: of })), 760);
  if (kind === 'mensagens' && icon) return void play(icon, [0, -14, 10, -4, 0].map((n) => ({ rotate: `${n}deg`, scale: String(1 + Math.abs(n) / 120), transformOrigin: '20% 90%' })), 620);
  play(icon ?? el.querySelector('[data-cara]') ?? el, [{ scale: '1' }, { scale: '.84', offset: 0.35 }, { scale: '1' }], 340);
}

// ---------- manter o dedo e correr a barra ----------
const eat = () => { const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 350); };
export function press(e: PointerEvent) {
  const nav = bar(), first = (e.target as Element).closest?.<HTMLElement>('[data-abas] > *'); if (!nav || !first || !e.isPrimary || e.button || document.hidden) return;
  const seats = [...nav.children] as HTMLElement[], id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let held = false, slid = false, aim = first;
  const mark = (el?: HTMLElement) => { for (const k of seats) if (k === el) k.dataset.mira = ''; else delete k.dataset.mira; };
  const wait = setTimeout(() => { if (document.hidden || !first.isConnected) return cancel(); held = true; feel('toque'); if (!still()) first.animate([{ scale: '1' }, { scale: '.88' }, { scale: '1' }], { duration: 360, easing: SPRING }); }, 420);
  const move = (k: PointerEvent) => {
    if (k.pointerId !== id || held) return; if (!slid) { if (Math.hypot(k.clientX - x0, k.clientY - y0) < 14) return; clearTimeout(wait); if (e.pointerType === 'mouse' || Math.abs(k.clientX - x0) < Math.abs(k.clientY - y0)) return done(k); slid = true; unfold(); }
    const el = seats.find((q) => { const r = q.getBoundingClientRect(); return k.clientX >= r.left && k.clientX < r.right; }), over = el && k.clientY > nav.getBoundingClientRect().top - 60 ? el : first; if (over !== aim) { aim = over; feel('toque'); } mark(aim);
  };
  const cancel = () => { clearTimeout(wait); mark(); removeEventListener('pointermove', move); removeEventListener('pointerup', done); removeEventListener('pointercancel', done); removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hidden); first.removeEventListener('lostpointercapture', lost); };
  const hidden = () => { if (document.hidden) cancel(); }, lost = (k: PointerEvent) => { if (k.pointerId === id) cancel(); };
  // Mesmo após largar, a ação ainda espera por código ou pelo clique do dedo.
  // Uma passagem por segundo plano ou perda de foco revoga essa espera.
  const pending = () => {
    let active = true;
    const revoke = () => { active = false; removeEventListener('blur', revoke); document.removeEventListener('visibilitychange', hide); };
    const hide = () => { if (document.hidden) revoke(); };
    addEventListener('blur', revoke); document.addEventListener('visibilitychange', hide);
    return () => { const ok = active && !document.hidden && first.isConnected && bar() === nav; revoke(); return ok; };
  };
  const done = (k: PointerEvent) => {
    if (k.pointerId !== id) return; cancel(); if (k.type !== 'pointerup' || document.hidden || !first.isConnected) return;
    if (held) { eat(); const complete = pending(), kind = KINDS[seats.indexOf(first)] ?? 'criar', seat = first.getBoundingClientRect(); if (kind === 'criar') return void import('../../layout/composer-state').then((m) => { if (complete()) m.openComposer(); }, complete); void import('../../layout/Quick').then((m) => { if (complete()) m.openQuick(kind, seat); }, complete); }
    // O clique do próprio dedo cai no separador onde começou: espera-se que passe.
    else if (slid) { eat(); if (aim !== first) { const complete = pending(); setTimeout(() => { if (complete() && aim.isConnected) aim.click(); }, 360); } }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', done); addEventListener('pointercancel', done); addEventListener('blur', cancel); document.addEventListener('visibilitychange', hidden); first.addEventListener('lostpointercapture', lost);
}

// ---------- de lado, no conteúdo ----------
/** O que já usa o gesto de lado fica com ele: filas que rolam (mesmo que agora caibam, porque o navegador fica com o dedo e o gesto parava a meio), campos, vídeos, mapas e as bolhas de uma conversa. */
function taken(el: Element | null, host: Element): boolean {
  for (let k = el; k && k !== host; k = k.parentElement) { if (k.matches('input, textarea, select, video, [contenteditable], [role=slider], [data-minha], [data-deles], [data-sem-gesto]')) return true; const look = getComputedStyle(k); if (look.touchAction === 'none' || /auto|scroll/.test(look.overflowX)) return true; } return false;
}
export function sideways(e: PointerEvent) {
  const host = document.getElementById('conteudo'), at = e.target as Element; if (!host || document.hidden || e.pointerType !== 'touch' || !e.isPrimary || !host.contains(at) || document.querySelector('dialog[open]') || taken(at, host)) return;
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, speed = pace(), body = host.querySelector<HTMLElement>('[data-corpo]'); let tab: HTMLElement | undefined, deep = false; const back = spring(0, (n) => { if (body) body.style.translate = n ? `${n}px 0` : ''; });
  const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hidden); body?.removeEventListener('lostpointercapture', lost); };
  const cancel = () => { off(); if (tab) { back.set(0); if (body?.hasPointerCapture?.(id)) body.releasePointerCapture(id); } };
  // O toque começa preso ao que está debaixo do dedo. Ao passar para a página, esse sítio também avisa que o perdeu, e isso não é uma interrupção.
  const hidden = () => { if (document.hidden) cancel(); }, lost = (k: PointerEvent) => { if (k.pointerId === id && k.target === body) cancel(); };
  const move = (k: PointerEvent) => {
    if (k.pointerId !== id) return; const dx = k.clientX - x0, dy = Math.abs(k.clientY - y0); speed.add(k.clientX, k.timeStamp);
    if (!tab) {
      if (dy > 10 && dy > Math.abs(dx)) return off(); if (Math.abs(dx) < 16) return; if (Math.abs(dx) < dy * 1.6) return off();
      const all = [...document.querySelectorAll<HTMLElement>('#topo-nome [data-separadores] > button, #conteudo > header [data-separadores] > button')], i = all.findIndex((q) => q.getAttribute('aria-pressed') === 'true'); tab = i < 0 ? undefined : all[i - Math.sign(dx)];
      if (!tab || !body) { off(); if (dx > 0 && goBack()) peek(e, k); return; } body.setPointerCapture(id);
    }
    back.set(rubber(dx, 84)); const far = Math.abs(dx) > 72; if (far !== deep) { deep = far; if (far) feel('limite'); }
  };
  const end = (k: PointerEvent) => { if (k.pointerId !== id) return; off(); if (!tab) return; const dx = k.clientX - x0, go = k.type === 'pointerup' && (Math.abs(dx) > 72 || Math.sign(speed.speed(k.timeStamp)) === Math.sign(dx) && Math.abs(speed.speed(k.timeStamp)) > 0.5); /* A página que chega entra do lado para onde se ia, com o balanço do dedo, em vez de saltar para o sítio. */ if (go) { back.set(-Math.sign(dx) * 56); tab.click(); back.to(0, speed.speed(k.timeStamp)); } else back.to(0); };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('blur', cancel); document.addEventListener('visibilitychange', hidden); body?.addEventListener('lostpointercapture', lost);
}
