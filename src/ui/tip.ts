// As dicas do site: um só balão para todos os elementos com `data-dica` (o nome) e, se houver, `data-tecla` (o atalho).
// Uma dica diz o nome do que lá está e mais nada. O que é preciso saber para usar o site fica escrito na página.
import { still } from './motion';
import './tip.css';

/** Abre ao fim de meio segundo; fecha um instante depois de o rato sair. De um ícone para o outro não se espera. */
export const OPEN = 500, CLOSE = 100, GAP = 8;
const EDGE = 8, ARROW = 14;
export type Side = 'cima' | 'baixo' | 'direita';
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** Onde cabe a dica sem tapar o botão: por cima, ou por baixo quando não há espaço. */
export function place(at: Box, tip: { width: number; height: number }, view: { width: number; height: number }, want: Side = 'cima') {
  const keep = (v: number, max: number) => Math.max(EDGE, Math.min(v, Math.max(EDGE, max - EDGE))), midX = at.left + at.width / 2, midY = at.top + at.height / 2;
  const point = (v: number, size: number) => Math.round(Math.max(ARROW, Math.min(v, size - ARROW)));
  if (want === 'direita' && at.left + at.width + GAP + tip.width + EDGE <= view.width) {
    const top = keep(midY - tip.height / 2, view.height - tip.height); return { side: 'direita' as Side, left: Math.round(at.left + at.width + GAP), top: Math.round(top), arrow: point(midY - top, tip.height) };
  }
  const above = at.top - GAP - tip.height, below = at.top + at.height + GAP, up = want === 'baixo' ? below + tip.height + EDGE > view.height : above >= EDGE || below + tip.height + EDGE > view.height;
  const left = keep(midX - tip.width / 2, view.width - tip.width); return { side: (up ? 'cima' : 'baixo') as Side, left: Math.round(left), top: Math.round(up ? above : below), arrow: point(midX - left, tip.width) };
}

let box: HTMLElement | undefined, on: HTMLElement | undefined, soon: HTMLElement | undefined, opening: ReturnType<typeof setTimeout> | undefined, closing: ReturnType<typeof setTimeout> | undefined, touched = false;
const find = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('[data-dica]') ?? undefined;

function hide() { clearTimeout(opening); clearTimeout(closing); soon = on = undefined; touched = false; if (box) { box.hidePopover?.(); delete box.dataset.aberta; } }
function open(el: HTMLElement) {
  clearTimeout(opening); clearTimeout(closing); soon = undefined; const text = el.dataset.dica;
  // Um botão que já abriu o seu menu não precisa de dizer o nome por cima dele.
  if (!text || !el.isConnected || el.getAttribute('aria-expanded') === 'true' && el.getAttribute('aria-haspopup')) { hide(); return; }
  if (!box) { box = document.createElement('div'); box.className = 'dica'; box.setAttribute('aria-hidden', 'true'); box.setAttribute('popover', 'manual'); box.append(document.createElement('span'), document.createElement('kbd'), document.createElement('i')); document.body.append(box); }
  const [words, key] = box.children as unknown as [HTMLElement, HTMLElement], keys = el.dataset.tecla; words.textContent = text; key.textContent = keys ?? ''; key.style.display = keys ? '' : 'none';
  // Volta a entrar na camada de topo, para ficar por cima de uma janela que se tenha aberto entretanto.
  const was = on && box.getBoundingClientRect(); box.toggleAttribute('data-nova', !on); box.hidePopover?.(); box.showPopover?.(); box.dataset.aberta = ''; on = el;
  const p = place(el.getBoundingClientRect(), { width: box.offsetWidth, height: box.offsetHeight }, { width: document.documentElement.clientWidth, height: innerHeight }, el.dataset.lado as Side | undefined);
  box.dataset.lado = p.side; box.style.left = `${p.left}px`; box.style.top = `${p.top}px`; box.style.setProperty('--seta', `${p.arrow}px`);
  // De um ícone para o outro é o mesmo balão que corre, sem sair e voltar a entrar.
  if (was?.width && box.animate && !still()) box.animate([{ translate: `${was.left + was.width / 2 - p.left - box.offsetWidth / 2}px ${was.top - p.top}px` }, {}], { duration: 240, easing: 'cubic-bezier(.16,1,.3,1)' });
}

function over(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || e.buttons) return; const el = find(e);
  if (el === on) { clearTimeout(closing); clearTimeout(opening); soon = undefined; return; }
  if (!el) { leave(); return; }
  if (el === soon) return; if (on) { open(el); return; }
  clearTimeout(opening); soon = el; opening = setTimeout(() => open(el), OPEN);
}
function leave() { clearTimeout(opening); soon = undefined; if (on && !touched) { clearTimeout(closing); closing = setTimeout(hide, CLOSE); } }

/** Ao toque não há rato: um sinal que não é botão nem ligação diz o que é quando se lhe toca. Os botões fazem o que fazem. */
function tap(e: MouseEvent) {
  const el = find(e), finger = (e as PointerEvent).pointerType ? (e as PointerEvent).pointerType !== 'mouse' : matchMedia('(hover: none), (pointer: coarse)').matches; if (!finger || !el || el.closest('a, button, [role=button], label, summary')) return;
  e.preventDefault(); e.stopPropagation(); open(el); touched = true;
}

let started=false;
export function startTips(resume=false) {
  if(started)return;started=true;
  const o = { capture: true, passive: true } as const;
  document.addEventListener('pointerover', over, o); document.documentElement.addEventListener('pointerleave', leave);
  document.addEventListener('pointerdown', hide, o); document.addEventListener('click', tap, true); document.addEventListener('scroll', () => { if (on || soon) hide(); }, o);
  document.addEventListener('keydown', () => { if (on || soon) hide(); }, o); addEventListener('blur', hide); addEventListener('popstate', hide);
  // Um painel que se fecha devolve o foco a meio de sair: espera-se que acabe.
  // Pelo teclado aparece logo que se chega ao botão; Esc, ou outra tecla, fecha-a.
  const focus = (el:HTMLElement)=>{if(el.matches('[data-dica]:focus-visible')&&!matchMedia('(hover: none), (pointer: coarse)').matches)setTimeout(()=>{if(document.activeElement===el)open(el);});};
  document.addEventListener('focusin',e=>{const el=find(e);if(el===e.target)focus(el);},o);document.addEventListener('focusout',hide,o);
  if(resume)resumeTip(focus);
}

/** A entrada pode carregar este módulo só quando aparece a primeira dica. */
export function resumeTip(focus:(el:HTMLElement)=>void){
  const active=document.activeElement;if(active instanceof HTMLElement&&active.matches('[data-dica]:focus-visible')){focus(active);return;}
  if(matchMedia('(hover: hover) and (pointer: fine)').matches){const el=document.querySelector<HTMLElement>('[data-dica]:hover');if(el){soon=el;opening=setTimeout(()=>{if(el.isConnected&&el.matches(':hover'))open(el);},OPEN);}}
}
