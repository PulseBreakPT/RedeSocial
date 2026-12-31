/** Mais largo ou mais alto do que isto, uma cara fica perdida no meio do fundo. */
const WIDE = 1.9, TALL = 0.6;
export interface Fit { cols: number; w: number; h: number }
/** Quantas colunas deixam as caras maiores no espaço que há. Tudo em píxeis; a última linha, se não encher, fica ao meio. */
export function arrange(n: number, width: number, height: number, gap = 8): Fit {
  let best: Fit = { cols: 1, w: 0, h: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), room = (width - gap * (cols - 1)) / cols, tall = (height - gap * (rows - 1)) / rows; if (room <= 0 || tall <= 0) continue;
    const w = Math.floor(Math.min(room, tall * WIDE)), h = Math.floor(Math.min(tall, room / TALL)); if (w * h > best.w * best.h) best = { cols, w, h };
  }
  return best;
}
