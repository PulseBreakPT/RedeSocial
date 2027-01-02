// Cada botão é feito da mesma água que a barra de baixo: levanta-se por baixo do rato ou do dedo, corre atrás dele, afunda onde se carrega e balança ao largar.
// O corpo do botão passa para uma peça por trás do que ele diz, recortada pela superfície. Quando a água assenta, a peça sai e fica o botão de sempre.
import { alto, bate, calma, COLUNAS, contorno, energia, ondula } from './mare-contas';
import { between, ocupado, tick } from './spring';

/** O espaço por cima do botão para onde a água pode subir. */
export const FOLGA = 9;
/** Um botão pequeno tem menos água: sobe menos e a pancada é mais leve. */
export const porte = (w: number, h: number) => between(Math.min(w / 72, h / 44), .55, 1);

interface Corpo { peca: HTMLElement; linha: SVGPathElement | undefined; /** A linha é a moldura do botão e dá a volta toda; sem moldura, é só a luz de cima. */ volta: boolean; w: number; h: number; raio: number; k: number; agua: ReturnType<typeof calma>; x: number; vx: number; to: number; amp: number; va: number; rato: boolean; dedo: boolean; antes: [clip: string, shadow: string, border: string, position: string] }
const LIMPO = /^(transparent|rgba\(.*, 0\))$/;
const corpos = new Map<HTMLElement, Corpo>();
let frame = 0, last = 0;

/** Se a peça pode ser de água: tem cantos redondos, cor própria, e nada que a água pisasse ou que a cortasse. */
export function cabe(el: HTMLElement): boolean {
  const look = getComputedStyle(el), r = el.getBoundingClientRect();
  if (r.width < 28 || r.width > 520 || r.height < 24 || r.height > 64 || !parseFloat(look.borderTopLeftRadius) || look.overflow !== 'visible' || look.clipPath !== 'none' || look.backdropFilter?.includes('blur')) return false;
  // Nos separadores e no menu do lado já há uma marca que corre por trás: a água por cima dela não batia certo.
  if (el.matches('[role=switch], [data-nav]') || el.closest('[data-abas], .lm')) return false; if (LIMPO.test(look.backgroundColor) && el.parentElement?.querySelector(':scope > span[data-em]')) return false;
  // Molduras grossas ou às riscas têm desenho próprio. O que está pendurado de fora não pode passar a pendurar-se no botão.
  return !(parseFloat(look.borderTopWidth) > 2 || parseFloat(look.borderTopWidth) && look.borderTopStyle !== 'solid') && (look.position !== 'static' || ![...el.querySelectorAll('*')].some((k) => getComputedStyle(k).position === 'absolute'));
}
/** Da sombra do botão fica a que cai cá fora; a luz da aresta passa a acompanhar a água. */
export function sombras(all: string): { fora: string; aresta: string | undefined } {
  const each = all === 'none' ? [] : all.split(/,(?![^(]*\))/).map((k) => k.trim()); return { fora: each.filter((k) => !k.includes('inset')).join(', ') || 'none', aresta: each.find((k) => k.includes('inset') && /\b0px 1px 0px/.test(k))?.match(/^(?:[a-z-]+\(.*?\)|#\w+)/)?.[0] };
}
function nasce(el: HTMLElement, at: number): Corpo {
  const look = getComputedStyle(el), { fora, aresta } = sombras(look.boxShadow), b = parseFloat(look.borderTopWidth) || 0, w = el.offsetWidth, h = el.offsetHeight, peca = document.createElement('i');
  peca.className = 'lq-tona'; peca.setAttribute('aria-hidden', 'true'); peca.style.inset = `${-FOLGA - b}px ${-b}px ${-b}px`; const volta = b > 0 && !LIMPO.test(look.borderTopColor), tinta = volta ? look.borderTopColor : aresta; let linha: SVGPathElement | undefined;
  if (tinta) { const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); linha = document.createElementNS(ns, 'path'); linha.setAttribute('stroke', tinta); linha.setAttribute('stroke-width', String(volta ? b * 2 : 2)); if (volta) svg.dataset.volta = ''; svg.append(linha); peca.append(svg); }
  const c: Corpo = { peca, linha, volta, w, h, raio: parseFloat(look.borderTopLeftRadius) * (look.borderTopLeftRadius.endsWith('%') ? h / 100 : 1), k: porte(w, h), agua: calma(), x: at, vx: 0, to: at, amp: 0, va: 0, rato: false, dedo: false, antes: [el.style.backgroundClip, el.style.boxShadow, el.style.borderColor, el.style.position] };
  corpos.set(el, c); desenha(c); el.append(peca); jaMudo(el, () => { el.style.backgroundClip = 'text'; el.style.boxShadow = fora; if (volta) el.style.borderColor = 'transparent'; }); if (look.position === 'static') el.style.position = 'relative'; el.dataset.tona = ''; return c;
}
/** Mexe no aspeto do botão de uma vez, sem as transições dele. */
const jaMudo = (el: HTMLElement, what: () => void) => { const was = el.style.transition; el.style.transition = 'none'; what(); void el.offsetWidth; el.style.transition = was; };
/** A moldura muda de cor com o rato e com a escolha, e a linha vai atrás. */
function tinge(el: HTMLElement) { const c = corpos.get(el); if (c?.volta) jaMudo(el, () => { el.style.borderColor = c.antes[2]; c.linha?.setAttribute('stroke', getComputedStyle(el).borderTopColor); el.style.borderColor = 'transparent'; }); }
const depois = (el: HTMLElement) => { if (corpos.get(el)?.volta) requestAnimationFrame(() => tinge(el)); };
function seca(el: HTMLElement, c: Corpo) { corpos.delete(el); c.peca.remove(); jaMudo(el, () => { [el.style.backgroundClip, el.style.boxShadow, el.style.borderColor, el.style.position] = c.antes; }); delete el.dataset.tona; }
function desenha(c: Corpo) {
  const { w, h, agua, k } = c, /* Num botão redondo sobe quase todo: estreita, a água fazia um bico. */ largo = between(w * .26, Math.min(20, w * .5), 32), d = contorno(w, h, (x) => { const i = (x / w) * (COLUNAS - 1), a = Math.floor(i), b = Math.min(COLUNAS - 1, a + 1); return agua.h[a]! + (agua.h[b]! - agua.h[a]!) * (i - a) + alto(x, c.x, c.amp, c.vx, largo); }, { topo: FOLGA, fundo: 4 * k, raio: c.raio });
  c.peca.style.clipPath = `path("${d}")`; c.linha?.setAttribute('d', c.volta ? d : d.slice(0, d.search(/[LA]/)));
}
function run(now: number) {
  const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now; let viva = false;
  for (const [el, c] of corpos) {
    if (!el.isConnected || c.peca.parentElement !== el || (el as HTMLButtonElement).disabled) { seca(el, c); continue; }
    const up = (c.dedo ? 5.5 : c.rato ? 4 : 0) * c.k;
    [c.x, c.vx] = tick(c.x, c.vx, c.to, dt, { stiff: 190, damp: 20 }); [c.amp, c.va] = tick(c.amp, c.va, up, dt, { stiff: 210, damp: 15 });
    // Ao correr, deixa esteira, como na barra.
    if (Math.abs(c.vx) > 60) c.agua = bate(c.agua, between(c.x / c.w, 0, 1), -Math.abs(c.vx) * dt * 1.6 * c.k); c.agua = ondula(c.agua, dt);
    const parada = Math.abs(c.to - c.x) < .2 && Math.abs(c.vx) < 2 && Math.abs(up - c.amp) < .05 && Math.abs(c.va) < .5 && energia(c.agua) < .08;
    if (parada && !up) { seca(el, c); continue; } viva ||= !parada; desenha(c);
  }
  // O botão abriu um menu ou uma janela: é essa a água que se vê, e a dele assenta já.
  if (document.hidden || ocupado()) for (const [el, c] of corpos) seca(el, c);
  if (viva && corpos.size) frame = requestAnimationFrame(run); else { frame = 0; last = 0; }
}
const acorda = () => { if (!frame && corpos.size) { last = 0; frame = requestAnimationFrame(run); } };
/** Onde o ponteiro está, ao longo da peça. A água nunca se junta nos cantos, para eles não fazerem bico. */
const dentro = (el: HTMLElement, clientX: number) => { const r = el.getBoundingClientRect(), w = el.offsetWidth, canto = Math.min(w, el.offsetHeight) / 2; return between(((clientX - r.left) / (r.width || 1)) * w, canto, w - canto); };
const de = (el: HTMLElement, at: number) => corpos.get(el) ?? nasce(el, at);

/** O rato chegou, anda ou saiu: a água sobe por baixo dele. */
export function paira(el: HTMLElement, x: number) { const at = dentro(el, x), c = de(el, at); c.rato = true; c.to = at; acorda(); }
export function larga(el: HTMLElement) { const c = corpos.get(el); if (c) { c.rato = false; c.dedo = false; depois(el); acorda(); } }
/** Carregar afunda a água ali e levanta-a à volta; enquanto se carrega, fica agarrada ao dedo. */
export function carrega(el: HTMLElement, x: number) { const at = dentro(el, x), c = de(el, at); c.dedo = true; c.to = at; c.agua = bate(c.agua, at / c.w, 70 * c.k); acorda(); }
export function segue(x: number) { for (const [el, c] of corpos) if (c.dedo) { c.to = dentro(el, x); acorda(); } }
/** Ao largar, a água salta e vai assentando. */
export function solta(feito = true) { for (const [el, c] of corpos) if (c.dedo) { c.dedo = false; setTimeout(depois, 60, el); if (feito) c.agua = bate(c.agua, between(c.x / c.w, 0, 1), -75 * c.k); acorda(); } }
/** O botão foi usado sem dedo nem rato, com o teclado: a água mexe a partir do meio. */
export function pinga(el: HTMLElement) { const at = el.offsetWidth / 2, c = de(el, at); c.agua = bate(c.agua, .5, 85 * c.k); acorda(); }
