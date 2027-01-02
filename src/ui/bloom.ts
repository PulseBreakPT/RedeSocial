// Tudo o que se abre a partir de um botão é a mesma matéria do menu: sai dele como uma gota, enche até ao sítio, assenta com balanço e volta a entrar nele. Serve janelas, calendários, avisos e conversas.
import { forma, type Sitio } from './liquido-contas';
import { still } from './motion';
import { between, ocupa, rich, tick } from './motor/spring';

export interface From { x: number; y: number; w: number; h: number }
interface Gota { l: number; r: number; t: number; b: number; vl: number; vr: number; vt: number; vb: number; /* o balanço da superfície */ o: number; vo: number; q: number; vq: number; to: From; x: number; y: number; sobe: boolean; sai: boolean; raf: number; then: (() => void) | undefined }
const vivas = new WeakMap<HTMLElement, Gota>(), caixa = (r: DOMRect): From => ({ x: r.left, y: r.top, w: r.width, h: r.height });

let ultimo: { el?: HTMLElement; box: From; at: number } | undefined;
/** O botão em que se carregou por último: é dele que nasce o que se abrir a seguir. Dentro de um menu conta o botão do menu. */
export const pressed = (e: Event) => { const el = (e.target as Element).closest?.<HTMLElement>('button, a'); if (el && !el.closest('.lm')) ultimo = { el, box: caixa(el.getBoundingClientRect()), at: performance.now() }; };
export const origem = () => (ultimo && performance.now() - ultimo.at < 2500 ? ultimo : undefined);
/** O menu onde se acabou de escolher, enquanto se recolhe: se dali sair uma janela, é ele que se estica até ela. */
export const passagem: { menu?: { box(): From; end(): void } | undefined } = {};
export function escolheu(seat: From, menu: { box(): From; end(): void }) { ultimo = { box: seat.w ? seat : { x: seat.x - 22, y: seat.y - 22, w: 44, h: 44 }, at: performance.now() }; passagem.menu = menu; }

/** Onde vai a forma neste instante. */
export const quadro = (el: HTMLElement): From | undefined => { const k = vivas.get(el); return k && { x: k.l, y: k.t, w: k.r - k.l, h: k.b - k.t }; };
function pinta(el: HTMLElement, k: Gota) {
  const a = k.l - k.x, b = k.r - k.x, h = Math.max(0, k.b - k.t), s = { lado: k.sobe ? 'cima' : 'baixo', linha: (k.sobe ? k.b : k.t) - k.y, tipo: 'solto' } as Sitio;
  el.style.clipPath = `path('${forma(s, a, b, h, false, { l: -k.o * .45 - k.q, r: k.q - k.o * .45, t: k.o, u: (a + b) / 2 + k.q * 6, v: h * .55 })}')`;
}
/** Pára onde está e deixa a peça inteira. */
export function assenta(el: HTMLElement) { const k = vivas.get(el); if (!k) return; cancelAnimationFrame(k.raf); vivas.delete(el); if (!k.sai) { el.style.clipPath = ''; el.style.removeProperty('--agua'); delete el.dataset.liquida; } k.then?.(); }
/** Leva a forma de `de` até `to`. Chamada a meio, parte de onde vai e com a velocidade que leva. */
export function derrama(el: HTMLElement, de: From, to: From, sai = false, then?: () => void, abano = 0): boolean {
  if (still() || !el.animate || !to.w) { then?.(); return false; } const r = el.getBoundingClientRect(), old = vivas.get(el); if (!r.width) { then?.(); return false; }
  const k: Gota = old ?? { l: de.x, r: de.x + de.w, t: de.y, b: de.y + de.h, vl: 0, vr: 0, vt: 0, vb: 0, o: 0, vo: 0, q: 0, vq: 0, to, x: 0, y: 0, sobe: false, sai, raf: 0, then };
  k.sobe = to.h > k.b - k.t ? to.y + to.h / 2 < (k.t + k.b) / 2 : k.sobe; k.to = to; k.sai = sai; k.then = then; k.x = r.left; k.y = r.top; k.vo += abano; vivas.set(el, k);
  // A cor da peça prolonga-se para fora da caixa: é o que enche as barrigas da superfície.
  el.style.setProperty('--agua', getComputedStyle(el).backgroundColor); el.dataset.liquida = ''; pinta(el, k); if (sai) setTimeout(() => { if (vivas.get(el) === k && k.sai) assenta(el); }, 260); if (k.raf) return true;
  let last = 0; const agua = rich(), passo = (now: number) => {
    const dt = last ? Math.min(.05, Math.max(0, now - last) / 1000) : 1 / 60, g = k.to; last = now; ocupa(); if (!el.isConnected) { k.raf = 0; vivas.delete(el); return; }
    /* As mesmas molas do menu: passa-se de um para o outro sem mudar de andamento. */ const lados = k.sai ? { stiff: 620, damp: 50 } : { stiff: 270, damp: 28 }, longe = k.sai ? { stiff: 740, damp: 54 } : { stiff: 330, damp: 31 }, perto = k.sai ? lados : { stiff: 300, damp: 31 };
    [k.l, k.vl] = tick(k.l, k.vl, g.x, dt, lados); [k.r, k.vr] = tick(k.r, k.vr, g.x + g.w, dt, lados); [k.t, k.vt] = tick(k.t, k.vt, g.y, dt, k.sobe ? longe : perto); [k.b, k.vb] = tick(k.b, k.vb, g.y + g.h, dt, k.sobe ? perto : longe);
    if (agua && k.sai) k.o = k.q = k.vo = k.vq = 0; else if (agua) { const bal = { stiff: 200, damp: 17 }; [k.o, k.vo] = tick(k.o, k.vo, between((k.vb - k.vt) * .005, -16, 16), dt, bal); [k.q, k.vq] = tick(k.q, k.vq, between((k.vl + k.vr) * .003, -8, 8), dt, bal); }
    if (Math.abs(g.x - k.l) + Math.abs(g.x + g.w - k.r) + Math.abs(g.y - k.t) + Math.abs(g.y + g.h - k.b) + Math.abs(k.o) + Math.abs(k.q) < .8 && Math.abs(k.vl) + Math.abs(k.vr) + Math.abs(k.vt) + Math.abs(k.vb) + Math.abs(k.vo) + Math.abs(k.vq) < 16) { k.raf = 0; return assenta(el); }
    pinta(el, k); k.raf = requestAnimationFrame(passo);
  }; k.raf = requestAnimationFrame(passo); return true;
}
/** O que desbotou ao fechar. A mesma caixa volta a abrir, e tem de voltar inteira. */
const veus = new WeakMap<HTMLElement, Animation[]>();
/** Abre ou fecha `el` a partir de `at`. Devolve `false` se não houver nada para mexer: aí é como se já tivesse acabado. */
export function bloom(el: HTMLElement, at: From, open: boolean, then?: () => void): boolean {
  const t = caixa(el.getBoundingClientRect()); if (still() || !el.animate || !t.w) { then?.(); return false; }
  for (const v of veus.get(el) ?? []) v?.cancel(); const novos: Animation[] = []; veus.set(el, novos);
  const some = open ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }]; for (const k of el.children) novos.push(k.animate(some, open ? { duration: 240, delay: 80, easing: 'ease-out', fill: 'backwards' } : { duration: 140, easing: 'ease-out', fill: 'forwards' }));
  if (!open) novos.push(el.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 260, fill: 'forwards' })); return derrama(el, open ? at : t, open ? t : at, !open, then);
}
