// Movimento partilhado. Nada disto corre com "Menos movimento" ligado, no site ou no sistema.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { getPrefs } from '../lib/prefs';

let where = '', since = 0;
/** A página acabou de abrir e ainda lhe estão a chegar partes. O que chega nesse bocado acende-se no sítio: arrumar tudo à vista a cada resposta parecia uma página a tremer. */
export const arriving = () => { const now = performance.now(); if (location.pathname !== where) { where = location.pathname; since = now; } return now - since < 1200; };
export const still = () => getPrefs().calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));

const marks = new Map<string, number>();
/** Diz a toda a página que uma peça está à vista, com um atributo no `<html>`. É isto em vez de `html:has(…)`: com essa regra, tudo o que entra ou sai da página obriga a refazer os estilos de todos os elementos. */
export function useMark(name: string, on = true) {
  useLayoutEffect(() => { if (!on) return; const root = document.documentElement, n = (k: number) => { const now = (marks.get(name) ?? 0) + k; marks.set(name, now); root.toggleAttribute(name, now > 0); }; n(1); return () => n(-1); }, [name, on]);
}

/** Botão magnético: segue o rato até 5 px e o rótulo vai mais longe do que ele. Voltam ao lugar quando o rato sai. */
export const magnet = {
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || still()) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = clamp((e.clientX - r.left - r.width / 2) * 0.16, 5), y = clamp((e.clientY - r.top - r.height / 2) * 0.22, 4), word = el.querySelector<HTMLElement>('[data-rotulo-solto]');
    el.style.translate = `${x}px ${y}px`; if (word) word.style.translate = `${x * 0.8}px ${y * 0.8}px`;
  },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.translate = ''; const word = e.currentTarget.querySelector<HTMLElement>('[data-rotulo-solto]'); if (word) word.style.translate = ''; },
};

type Box = readonly [x: number, y: number, w: number, h: number];
/** O caminho de uma gota entre duas caixas, em passos: cada ponta anda ao seu ritmo e o que ganha em comprido perde em grosso. */
export function pour(from: Box, to: Box): Keyframe[] {
  const side = Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]), i = side ? 0 : 1, on = to[i] >= from[i], a0 = from[i], b0 = a0 + from[i + 2]!, a1 = to[i], b1 = a1 + to[i + 2]!, lead = (k: number) => 1 - (1 - k) ** 4, tail = (k: number) => k * k * (3 - 2 * k);
  return Array.from({ length: 13 }, (_, n) => { const k = n / 12; if (k === 1) return { transform: 'none' };
    const a = a0 + (a1 - a0) * (on ? tail : lead)(k), b = b0 + (b1 - b0) * (on ? lead : tail)(k), size = from[i + 2]! + (to[i + 2]! - from[i + 2]!) * k, long = Math.max(1, (b - a) / size), thin = Math.max(.62, long ** -.45) + Math.sin(Math.max(0, k - .7) / .3 * Math.PI) * .07, o = 1 - i, c = from[o]! + from[o + 2]! / 2 + (to[o]! + to[o + 2]! / 2 - from[o]! - from[o + 2]! / 2) * lead(k), t = (from[o + 2]! + (to[o + 2]! - from[o + 2]!) * k) * thin;
    const [x, y, w, h] = side ? [a, c - t / 2, b - a, t] : [c - t / 2, a, t, b - a]; return { transform: `translate(${(x - to[0]).toFixed(1)}px, ${(y - to[1]).toFixed(1)}px) scale(${(w / to[2]).toFixed(3)}, ${(h / to[3]).toFixed(3)})` }; });
}

/** A caixa da gota a um dado ponto do caminho: as mesmas pontas de `pour`, sem a espessura. */
function meio(from: Box, to: Box, k: number) {
  const i = Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]) ? 0 : 1, o = 1 - i, on = to[i] >= from[i], lead = 1 - (1 - k) ** 4, tail = k * k * (3 - 2 * k), mix = (a: number, b: number, n: number) => a + (b - a) * n;
  const a = mix(from[i], to[i], on ? tail : lead), b = mix(from[i] + from[i + 2]!, to[i] + to[i + 2]!, on ? lead : tail), t = mix(from[o + 2]!, to[o + 2]!, k), c = mix(from[o]! + from[o + 2]! / 2, to[o]! + to[o + 2]! / 2, lead); return { i, on, a, b, c, t, size: mix(from[i + 2]!, to[i + 2]!, k) };
}
/** O desenho da gota dentro da caixa `u`: uma cabeça à frente, uma cauda mais pequena atrás e um pescoço que as liga. Parada, é a marca de sempre, com os cantos `r`. */
export function gota(from: Box, to: Box, k: number, r: number, u: Box): string {
  const { i, on, a, b, c, t, size } = meio(from, to, k), s = Math.max(0, Math.min(1, (b - a) / size - 1)), head = t * (1 - .1 * s) * (1 - .06 * Math.sin(Math.max(0, k - .7) / .3 * Math.PI)), foot = t * (1 - .42 * s), ha = (on ? foot : head) / 2, hb = (on ? head : foot) / 2, waist = Math.min(ha, hb) * (1 - .42 * s);
  const ra = Math.min(ha, (b - a) / 2, r + (ha - r) * s), rb = Math.min(hb, (b - a) / 2, r + (hb - r) * s), m = (a + ra + b - rb) / 2, l = b - rb - a - ra, q = .4477, P = (p: number, v: number) => (i ? [v - u[0], p - u[1]] : [p - u[0], v - u[1]]).map((n) => n.toFixed(1)).join(' ');
  const side = (g: 1 | -1) => [P(a, c + g * (ha - ra * q)), P(a + ra * q, c + g * ha), P(a + ra, c + g * ha), P(a + ra + l * .25, c + g * ha), P(m - l * .2, c + g * waist), P(m, c + g * waist), P(m + l * .2, c + g * waist), P(b - rb - l * .25, c + g * hb), P(b - rb, c + g * hb), P(b - rb * q, c + g * hb), P(b, c + g * (hb - rb * q)), P(b, c + g * (hb - rb))];
  const up = side(-1), down = [P(a, c + ha - ra), ...side(1)].reverse(), curves = (p: string[]) => { let d = ''; for (let n = 0; n < p.length; n += 3) d += `C${p[n]} ${p[n + 1]} ${p[n + 2]}`; return d; };
  return `path('M${P(a, c - ha + ra)}${curves(up)}L${down[0]}${curves(down.slice(1))}Z')`;
}
const gotas = new WeakMap<HTMLElement, { from: Box; to: Box; ms?: number; run?: Animation | undefined }>();
/** Leva a marca `p` até à caixa `to`. Se ainda vinha a caminho, parte de onde está. `snap` põe-na logo no sítio. */
export function verte(p: HTMLElement, to: Box, snap = false, ms = 460) {
  const old = gotas.get(p), run = old?.run, k = run ? Math.min(1, Number(run.currentTime ?? 0) / (old.ms ?? 460)) : 1, g = old && meio(old.from, old.to, k), from: Box | undefined = old && g && (k < 1 ? g.i ? [g.c - g.t / 2, g.a, g.t, g.b - g.a] : [g.a, g.c - g.t / 2, g.b - g.a, g.t] : old.to);
  const put = (b: Box) => Object.assign(p.style, { width: `${b[2]}px`, height: `${b[3]}px`, translate: `${b[0]}px ${b[1]}px`, transformOrigin: '0 0' }), now: { from: Box; to: Box; ms: number; run?: Animation | undefined } = { from: from ?? to, to, ms }; gotas.set(p, now); run?.cancel(); put(to);
  if (snap || !from || !p.animate || still() || !to[2] || !to[3]) return;
  // Num aparelho sem folga só se desloca e escala: corre fora da linha onde a página se refaz.
  if (document.documentElement.dataset.leve !== undefined) { const a = p.animate(pour(from, to), ms); now.run = a; a.onfinish = () => { now.run = undefined; }; return; }
  const x = Math.min(from[0], to[0]), y = Math.min(from[1], to[1]), u: Box = [x, y, Math.max(from[0] + from[2], to[0] + to[2]) - x, Math.max(from[1] + from[3], to[1] + to[3]) - y], look = getComputedStyle(p), r = Math.min(parseFloat(look.borderTopLeftRadius) || parseFloat(getComputedStyle(p, '::after').borderTopLeftRadius) || 0, to[3] / 2, to[2] / 2);
  put(u); const a = p.animate(Array.from({ length: 21 }, (_, n) => ({ clipPath: gota(from, to, n / 20, r, u) })), ms); now.run = a; a.onfinish = () => { if (gotas.get(p) !== now) return; now.run = undefined; put(to); };
}
export const aCaminho = (p: HTMLElement) => !!gotas.get(p)?.run;

/** Indicador que desliza até à opção marcada com `selector`. A caixa tem de ter position: relative. `antes`, se existir, ganha. `fit` acerta-o ao sítio onde ficou. */
export function useGlide<T extends HTMLElement>(selector: string, antes?: string) {
  const box = useRef<T>(null), pill = useRef<HTMLSpanElement>(null);
  const place = useCallback((snap: boolean) => {
    const p = pill.current, on = antes && box.current?.querySelector<HTMLElement>(antes) || box.current?.querySelector<HTMLElement>(selector); if (!p) return;
    if (!on) { p.style.opacity = '0'; return; }
    const shown = p.style.opacity === '1', jump = !shown || snap && !aCaminho(p), /* Quando o que está escolhido sobe, a marca cresce com ele: nada sai de dentro dela. */ up = parseFloat(getComputedStyle(p).getPropertyValue('--sobe')) || 0, x = on.offsetLeft, y = on.offsetTop - up, w = on.offsetWidth, h = on.offsetHeight + up, goal = `${x} ${y} ${w} ${h}`; if (shown && p.dataset.em === goal) return;
    // A marca é uma gota: a frente chega primeiro, a traseira apanha-a, e entre as duas fica um pescoço. Ao chegar, bate e assenta.
    p.dataset.em = goal; p.style.transition = 'none'; p.style.opacity = '1'; verte(p, [x, y, w, h], jump);
  }, [selector, antes]);
  useLayoutEffect(() => place(false));
  // Ao mudar de tamanho acompanha logo, sem deslizar; mas a escolha também muda o tamanho da fila, e isso não pode cortar a gota a meio do caminho. A primeira chamada do observador é só o tamanho inicial.
  useEffect(() => { let first = true; const eye = new ResizeObserver(() => { if (!first) place(true); first = false; }); eye.observe(box.current!); void document.fonts?.ready.then(() => place(true)); return () => eye.disconnect(); }, [place]);
  return { box, pill, place };
}

/** Quando o esqueleto sai, fica uma cópia dele a desvanecer por cima enquanto o conteúdo entra. */
export function useHandoff(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current!;
    return () => {
      const host = el.parentElement; if (!host || !el.animate || still()) return;
      const r = el.getBoundingClientRect(); if (r.width < 40 || r.height < 8) return; const before = new Set(host.children), ghost = el.cloneNode(true) as HTMLElement;
      queueMicrotask(() => {
        if (el.isConnected || !host.isConnected) return;
        const fresh = [...host.children].filter((x) => !before.has(x)).flatMap((x) => (getComputedStyle(x).display === 'contents' ? [...x.children] : [x])); if (!fresh.length) return;
        ghost.removeAttribute('aria-label'); ghost.removeAttribute('aria-busy'); ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '4', pointerEvents: 'none' });
        // O conteúdo já lá está inteiro por baixo: só o esqueleto se esbate, numa camada à parte. Com máscaras, cada passo voltava a pintar as publicações todas.
        document.body.append(ghost); ghost.getAnimations({ subtree: true }).forEach((k) => k.cancel()); const bye = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }); bye.onfinish = bye.oncancel = () => ghost.remove();
      });
    };
  }, [ref]);
}

/** Para `ref` no que o React tira logo da página: fica uma cópia no mesmo sítio, já sem se lhe poder tocar, a esbater-se. `dy` é para onde sai. */
export const parting = (dy = 8) => (el: HTMLElement | null) => () => {
  if (!el?.animate || !el.isConnected || document.hidden || still()) return; const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || Number(getComputedStyle(el).opacity) < 0.5) return;
  const ghost = el.cloneNode(true) as HTMLElement; for (const k of ['popover', 'id', 'role', 'aria-label']) ghost.removeAttribute(k); ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { position: 'fixed', inset: 'auto', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '80', pointerEvents: 'none', animationName: 'none', translate: '', transform: 'none' }); document.body.append(ghost);
  const a = ghost.animate([{ opacity: 1 }, { opacity: 0, translate: `0 ${dy}px`, scale: '.96' }], { duration: 240, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => ghost.remove();
};

const vistas = new Set<string>();
/** Para uma lista que se abre de vez em quando: da primeira vez nesta visita, as linhas chegam em fila. Devolve o atributo a pôr na lista. */
export function useChegam(list: string, here: boolean) {
  const [first] = useState(() => !vistas.has(list)); useEffect(() => { if (here) vistas.add(list); }, [list, here]);
  return first ? { 'data-chegam': '' } : {};
}
