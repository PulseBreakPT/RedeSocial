// O que o sistema mostraria por sua conta: o balão de campo em falta e o menu de manter o dedo carregado. Aqui fala sempre o site.
import { still } from './motion';
import './tip.css';

let said: HTMLElement | undefined, field: Element | undefined;
/** O que falta, dito pelo site: o balão do navegador mudava de aspeto de aparelho para aparelho. */
function whatsWrong(el: HTMLInputElement) {
  const v = el.validity, n = el.value.length;
  if (v.valueMissing) return el.type === 'checkbox' ? 'Falta marcares isto.' : 'Falta preencheres isto.';
  if (v.tooShort) return `Escreve pelo menos ${el.minLength} letras. Já tens ${n}.`;
  if (v.rangeUnderflow) return `O mínimo é ${el.min}.`; if (v.rangeOverflow) return `O máximo é ${el.max}.`;
  if (v.typeMismatch) return el.type === 'email' ? 'Este email não parece certo.' : 'Esta ligação não parece certa.';
  return el.title || 'Isto não parece certo.';
}
function say(el: HTMLInputElement) {
  hush(); const at = el.closest<HTMLElement>('label, [data-campo]') ?? el; at.scrollIntoView({ block: 'center', behavior: 'instant' }); el.focus({ preventScroll: true });
  said = document.createElement('div'); said.className = 'aviso'; said.setAttribute('role', 'alert'); said.setAttribute('popover', 'manual'); said.textContent = whatsWrong(el); (el.form ?? document.body).append(said); said.showPopover?.();
  field = at.querySelector('.flut') ?? at; follow(); brota(said);
}
/** Pinga do campo a que falta qualquer coisa. */
function brota(el: HTMLElement) { if (!still()) void import('./bloom').then(({ bloom }) => { if (said !== el) return; const r = el.getBoundingClientRect(); if (r.width) bloom(el, { x: r.left + 16, y: r.top - 8, w: 16, h: 12 }, true); }, () => {}); }
function follow() { if (!said || !field) return; const r = field.getBoundingClientRect(); said.style.left = `${Math.max(8, r.left)}px`; said.style.top = `${r.bottom + 8}px`; }
function hush() { said?.remove(); said = undefined; }
let first = true;
/** O campo em falta diz que não com um abanão curto, para se ver logo qual é. */
function abana(el: HTMLElement) { if (still()) return; (el.closest<HTMLElement>('.flut') ?? el).animate?.([0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, easing: 'cubic-bezier(.3,.3,.1,1)' }); }
function invalid(e: Event) { const el = e.target as HTMLInputElement; if (!el.matches('input, textarea')) return; e.preventDefault(); if (first) { first = false; setTimeout(() => { first = true; }); say(el); abana(el); } }
/** Ao manter o dedo numa ligação, numa imagem ou num botão não aparece o menu do sistema. O texto continua a poder ser escolhido e copiado; com rato, o botão direito fica como está. */
function held(e: MouseEvent) { const at = e.target as Element; if (matchMedia('(hover: none), (pointer: coarse)').matches && at.closest?.('a, button, img, video, canvas, svg, [role=img]') && !at.closest('[contenteditable=true]')) e.preventDefault(); }
export function startOwn() {
  addEventListener('contextmenu', held, true); addEventListener('invalid', invalid, true); addEventListener('input', hush, true);
  addEventListener('pointerdown', hush, { passive: true, capture: true }); addEventListener('scroll', follow, { passive: true, capture: true }); addEventListener('popstate', hush);
}
