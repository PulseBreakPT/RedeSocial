// O que voa entre duas páginas: a caixa, a fotografia, a cara, o vídeo e a conversa.
// O navegador animava-lhes a largura e a altura, e isso obriga-o a refazer a peça a cada imagem. Aqui ela já parte com o tamanho final: só anda e muda de escala, na placa gráfica, e um recorte acerta-lhe a forma pelo caminho.
import { OUT } from './spring';

/** Por onde se alinham as duas formas: as imagens pelo meio, as caixas pelo topo. */
const HOLD: Record<string, number> = { foto: 0.5, cara: 0.5, ficha: 0, filme: 0, conversa: 0 };
export interface Shape { x: number; y: number; w: number; h: number }
/** Escala, posição e recorte com que uma peça já do tamanho de `to` tapa exatamente `from`. */
export function fit(from: Shape, to: Shape, hold: number) {
  const k = hold ? Math.max(from.w / to.w, from.h / to.h) : from.w / to.w, x = hold * (to.w - from.w / k), y = hold * (to.h - from.h / k);
  return { k, x: from.x - x * k, y: from.y - y * k, cut: [y, x, to.h - from.h / k - y, x] as const };
}
const px = (v: unknown) => parseFloat(String(v)) || 0, shape = (f: ComputedKeyframe): Shape => { const m = new DOMMatrix(String(f.transform)); return { x: m.e, y: m.f, w: px(f.width), h: px(f.height) }; };

export function lift() {
  const root = document.documentElement;
  for (const { effect: e } of document.getAnimations()) {
    if (!(e instanceof KeyframeEffect) || e.target !== root) continue; const part = /^::view-transition-group\(([a-z]+)\)$/.exec(e.pseudoElement ?? '')?.[1], hold = HOLD[part ?? '']; if (hold === undefined) continue;
    const keys = e.getKeyframes(), a = keys[0], z = keys.at(-1); if (!a?.width || !z?.width || !a.transform || !z.transform) continue; const from = shape(a), to = shape(z); if (!from.w || !from.h || !to.w || !to.h) continue;
    const { k, x, y, cut } = fit(from, to, hold), round = part === 'cara' ? '50%' : `${part === 'foto' ? 12 : 16}px`;
    e.setKeyframes([{ transform: `translate(${x}px, ${y}px) scale(${k})`, easing: OUT }, { transform: `translate(${to.x}px, ${to.y}px) scale(1)` }]);
    if (part !== 'cara') root.animate([{ clipPath: `inset(${cut.map((n) => `${n}px`).join(' ')} round ${round})` }, { clipPath: `inset(0px 0px 0px 0px round ${round})` }], { duration: e.getComputedTiming().duration!, easing: OUT, pseudoElement: e.pseudoElement! });
  }
}
