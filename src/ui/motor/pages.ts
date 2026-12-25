// Ir e voltar: cada mudança de página mexe-se para o lado que faz sentido, e no telemóvel espreita-se a anterior antes de largar.
import { t } from '../../lib/i18n';
import { feel } from '../../lib/touch';
import { still } from '../motion';
import { backSurface, swipeDirection } from '../../layout/navigation-gestures';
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
let at = here(), y = scrollY;
/** Não conservar nós da página anterior: a privacidade pode ter mudado entretanto. */
export function turned(_list: MutationRecord[]) {
  const now = here(); if (now !== at) { at = now; y = scrollY; bar(true); cover(); } edge.hidden = !inside();
}
const inside = () => at > 0 && matchMedia('(pointer: coarse)').matches && parts(location.pathname).length > 1;
const edge = document.createElement('div');

/** Arrastar da margem esquerda. Onde o sistema já tem este gesto, é ele que fica com o dedo e isto não chega a começar. */
function peek(e: PointerEvent) {
  if (!e.isPrimary || e.button || document.querySelector('dialog[open]')) return; const host = main(), kids = [...host?.children ?? []] as HTMLElement[]; if (!kids.length) return;
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, speed = pace(), wide = innerWidth, under = document.createElement('div'); let on = false, ready = false;
  const draw = (x: number) => { const k = between(x / wide, 0, 1); for (const el of kids) { el.style.translate = `${Math.max(0, x)}px 0`; } under.style.setProperty('--volta-k', String(k)); };
  const slide = spring(0, draw), begin = () => {
    on = true; edge.setPointerCapture(id); under.className = 'm-atras'; under.inert = true; under.setAttribute('aria-hidden', 'true'); const preview=document.createElement('section');preview.className='m-previsto';const p=document.createElement('p');p.textContent=t('Voltar atrás');preview.append(p);for(let n=0;n<3;n++){const card=document.createElement('div');card.className='m-previsto-card';card.append(document.createElement('i'),document.createElement('b'),document.createElement('b'));preview.append(card);}under.append(preview);
    for (const el of kids) { el.style.position = 'relative'; el.style.zIndex = '1'; } document.body.append(under); root.dataset.puxar = '';
  };
  const clear = () => { under.remove(); for (const el of kids) el.style.translate = el.style.position = el.style.zIndex = ''; delete root.dataset.puxar; };
  const move = (k: PointerEvent) => { if (k.pointerId !== id) return; const dx = k.clientX - x0, dy = Math.abs(k.clientY - y0); if (!on) { if (dy > 10 && dy > dx) return end(k); if (dx < 8) return; begin(); } speed.add(k.clientX, k.timeStamp); const was = ready; ready = dx > wide * 0.35; if (ready !== was) feel('limite'); slide.set(dx); };
  const end = (k: PointerEvent) => {
    if (k.pointerId !== id) return; edge.removeEventListener('pointermove', move); edge.removeEventListener('pointerup', end); edge.removeEventListener('pointercancel', end);
    if (!on) { if (k.type === 'pointerup' && Math.hypot(k.clientX - x0, k.clientY - y0) < 8) { edge.hidden = true; (document.elementFromPoint(k.clientX, k.clientY) as HTMLElement | null)?.click(); edge.hidden = false; } return; }
    const v = speed.speed(k.timeStamp); if (k.type === 'pointercancel' || k.clientX - x0 + v * 180 < wide * 0.45) return slide.to(0, Math.min(0, v), clear);
    slide.to(wide, Math.max(v, 0.6), () => { go('nada'); let late: ReturnType<typeof setTimeout> | undefined = undefined; const done = () => { clearTimeout(late); watch.disconnect(); requestAnimationFrame(() => requestAnimationFrame(clear)); }, watch = new MutationObserver(done); watch.observe(host!, { childList: true, subtree: true }); late = setTimeout(done, 900); history.back(); });
  };
  edge.addEventListener('pointermove', move); edge.addEventListener('pointerup', end); edge.addEventListener('pointercancel', end);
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
  const strip = document.querySelector<HTMLElement>('[data-compacta]'), h1 = document.querySelector('#conteudo h1'); if (!strip || !h1) return; const line = strip.getBoundingClientRect().top, k = between((line - h1.getBoundingClientRect().bottom) / 28, 0, 1), show = still() ? Math.round(k) : k;
  strip.style.setProperty('--k', show.toFixed(3)); strip.inert = show < 0.5;
}
let frame = 0; export const scrolled = () => { frame ||= requestAnimationFrame(() => { frame = 0; bar(); cover(); }); };
/** Voltar também no corpo da página, sem roubar gestos a carrosséis, links ou controlos. */
let gesture: { id: number; x: number; y: number; at: number; url: string; scroll: number } | undefined;
const hint = document.createElement('div');
function cancelBody() { gesture = undefined; hint.hidden = true; }
// Touch events passivos: o navegador pode cancelar PointerEvents ao iniciar o pan nativo.
function beginBody(e: TouchEvent) {
  const host=main(), target=e.target, finger=e.touches[0];
  if(e.touches.length!==1){cancelBody();return;}
  if (!finger || here()<=0 || parts(location.pathname).length<2 || !host || !(target instanceof Element) || !backSurface(target,host) || finger.clientX<24 || document.querySelector('dialog[open], [role=menu]') || /\/(mensagens|direto|videos)(\/|$)|\/canais\//.test(location.pathname)) return;
  gesture={id:finger.identifier,x:finger.clientX,y:finger.clientY,at:e.timeStamp,url:location.href,scroll:scrollY};
}
function moveBody(e: TouchEvent) {
  if(!gesture)return;const finger=[...e.touches].find(t=>t.identifier===gesture!.id);if(!finger||e.touches.length!==1)return cancelBody();
  const dx=finger.clientX-gesture.x,dy=Math.abs(finger.clientY-gesture.y);
  if(dy>16&&dy>=dx||dx< -18||location.href!==gesture.url||Math.abs(scrollY-gesture.scroll)>12)return cancelBody();
  if(dx>32&&dx>dy*1.65){hint.hidden=false;hint.style.setProperty('--back-progress',String(Math.min(1,dx/88)));}
}
function endBody(e: TouchEvent) {
  if(!gesture)return;const g=gesture, finger=[...e.changedTouches].find(t=>t.identifier===g.id);cancelBody();
  if(e.type==='touchend'&&finger&&g.url===location.href&&Math.abs(scrollY-g.scroll)<=12&&!document.querySelector('dialog[open], [role=menu]')&&document.getSelection()?.isCollapsed!==false&&swipeDirection(g,{x:finger.clientX,y:finger.clientY},e.timeStamp-g.at,88)===1){feel('toque');go('fora');history.back();}
}
export function startPages() {
  edge.className = 'm-borda'; edge.setAttribute('aria-hidden', 'true'); edge.hidden = !inside(); edge.addEventListener('pointerdown', peek); document.body.append(edge); cover();
  hint.className='m-voltar-corpo'; hint.hidden=true; hint.setAttribute('aria-hidden','true'); hint.textContent='← '+t('Voltar atrás'); document.body.append(hint);
  addEventListener('touchstart',beginBody,{passive:true});addEventListener('touchmove',moveBody,{passive:true});addEventListener('touchend',endBody,{passive:true});addEventListener('touchcancel',endBody,{passive:true});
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
