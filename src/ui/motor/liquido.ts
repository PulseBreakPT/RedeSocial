// Uma só matéria para tudo o que se toca: a luz entra no botão como uma gota pelo lado do rato e sai por onde ele sai, o botão treme como gelatina ao largar, e a linha das ligações corre atrás do rato.
// Nada disto mexe no que os componentes desenham: são atributos e variáveis, e meia dúzia de regras em liquido.css.
import { still } from '../motion';
import { rich } from './spring';
import { cabe, carrega, larga, paira, pinga, segue, solta } from './tona';

type Kind = 'agua' | 'fio' | '';
const known = new WeakMap<Element, Kind>();
const deAgua = new WeakMap<Element, boolean>();
/** Se este botão é de água, como a barra de baixo. Só se pergunta uma vez a cada um. */
const tona = (el: HTMLElement) => { let k = deAgua.get(el); if (k === undefined) deAgua.set(el, k = cabe(el)); return k && !still() && rich(); };
/** O que esta peça aguenta: uma gota, se for um botão com forma e sem outro desenho por cima; uma linha, se for uma ligação sublinhada. */
export function kindOf(el: HTMLElement): Kind {
  const look = getComputedStyle(el), r = el.getBoundingClientRect();
  if (el.matches('a') && look.textDecorationLine.includes('underline')) return look.backgroundImage === 'none' ? 'fio' : '';
  if (!r.width || r.width > 520 || r.height > 72 || look.position === 'static' || !parseFloat(look.borderTopLeftRadius) || el.closest('[data-abas], .lm')) return '';
  return getComputedStyle(el, '::after').content === 'none' ? 'agua' : '';
}
/** Onde a gota entra ou sai, e até onde tem de crescer para encher a peça. */
export const reach = (r: { left: number; top: number; width: number; height: number }, x: number, y: number) => { const ax = Math.max(0, Math.min(r.width, x - r.left)), ay = Math.max(0, Math.min(r.height, y - r.top)); return { x: ax, y: ay, far: Math.hypot(Math.max(ax, r.width - ax), Math.max(ay, r.height - ay)) + 2 }; };
/** Ao largar, a peça alarga e estreita à vez, sempre com a mesma matéria. Mede-se em pontos: um botão largo não treme mais do que um pequeno. */
export const jelly = (w: number, h: number): Keyframe[] => { const x = Math.min(.1, 5 / w), y = Math.min(.1, 4 / h); return [0, 1, -.55, .25, 0].map((k, i) => (i ? { scale: `${(1 + x * k).toFixed(3)} ${(1 - y * k).toFixed(3)}` } : { scale: '.97' })); };

const target = (e: Event) => (e.target as Element).closest?.<HTMLElement>('button, a[href], [role=menuitem], [role=option]');
let wet: HTMLElement | undefined;
const place = (el: HTMLElement, e: PointerEvent) => { const p = reach(el.getBoundingClientRect(), e.clientX, e.clientY); el.style.setProperty('--ax', `${p.x.toFixed(1)}px`); el.style.setProperty('--ay', `${p.y.toFixed(1)}px`); el.style.setProperty('--ar', `${p.far.toFixed(1)}px`); return p; };
function dry(e: PointerEvent) { const el = wet; wet = undefined; if (!el) return; larga(el); const r = el.getBoundingClientRect(); if (el.dataset.agua !== undefined) { place(el, e); el.dataset.agua = ''; } else el.style.setProperty('--fl', e.clientX > r.left + r.width / 2 ? '100%' : '0%'); }
function over(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return; const el = target(e); if (el === wet) return; dry(e); if (!el || (el as HTMLButtonElement).disabled || still() || !rich()) return;
  let kind = known.get(el); if (kind === undefined) { kind = kindOf(el); known.set(el, kind); } const sobe = tona(el); if (!kind && !sobe) return; wet = el; if (sobe) paira(el, e.clientX); if (!kind) return;
  if (kind === 'fio') { const r = el.getBoundingClientRect(); el.style.setProperty('--fl', e.clientX > r.left + r.width / 2 ? '100%' : '0%'); el.dataset.fio = ''; return; }
  // Primeiro a gota fica do lado por onde o rato entrou; só depois cresce.
  if (!el.dataset.agua) { el.style.setProperty('--ab', `-${getComputedStyle(el).borderTopWidth}`); el.dataset.agua = ''; place(el, e); void getComputedStyle(el, '::after').clipPath; } el.dataset.agua = 'cheia';
}
function up(e: PointerEvent) {
  const el = target(e); if (!el || still() || (el as HTMLButtonElement).disabled || !el.animate || el.closest('[data-abas], .lm') || el.matches('[role=switch]')) return; if (el.dataset.tona !== undefined) return; const r = el.getBoundingClientRect(); if (!r.width || r.width > 420 || r.height > 72 || !parseFloat(getComputedStyle(el).borderTopLeftRadius)) return;
  el.animate(jelly(r.width, r.height), { duration: 460, easing: 'ease-out' });
}
const down = (e: PointerEvent) => { const el = e.isPrimary && e.button === 0 ? target(e) : undefined; if (el && !(el as HTMLButtonElement).disabled && tona(el)) carrega(el, e.clientX); };
const move = (e: PointerEvent) => { if (!e.isPrimary) return; segue(e.clientX); if (wet && e.pointerType === 'mouse' && wet.dataset.tona !== undefined) paira(wet, e.clientX); };
/** Um clique sem ponteiro veio do teclado ou de um leitor de ecrã. */
const key = (e: MouseEvent) => { if (e.detail || !e.isTrusted) return; const el = target(e); if (el && !(el as HTMLButtonElement).disabled && tona(el)) pinga(el); };
export function startLiquid() {
  const quiet = { passive: true, capture: true } as const; addEventListener('pointerdown', down, quiet); addEventListener('pointermove', move, quiet); addEventListener('pointerup', (e) => { up(e); solta(); }, quiet); addEventListener('pointercancel', () => solta(false), quiet); addEventListener('click', key, quiet); if (!matchMedia('(any-hover: hover)').matches) return;
  addEventListener('pointerover', over, quiet); document.documentElement.addEventListener('pointerleave', dry, { passive: true });
}
