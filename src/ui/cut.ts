import type { CSSProperties } from 'react';

/** Um selo encostado a uma cara: o centro cai em cima da borda, na diagonal, e a cara abre-se à volta dele sempre à mesma distância. */
export interface Seal { /** Lado da cara. */ size: number; /** Diâmetro do selo. */ px: number; gap?: number; /** A cara é um quadrado de cantos redondos. */ square?: boolean | undefined; /** Em cima, em vez de em baixo. */ up?: boolean | undefined }
const SQUARE = 0.28;

const middle = ({ size, square }: Seal) => size - (square ? size * SQUARE : size / 2) * (1 - Math.SQRT1_2);
/** Onde se põe o selo. */
export const spot = (o: Seal): CSSProperties => { const c = middle(o), h = o.px / 2; return { position: 'absolute', left: c - h, top: (o.up ? o.size - c : c) - h, width: o.px, height: o.px }; };

const made = new Map<string, string>();
/** O recorte da cara. Onde a curva do selo encontra a borda, o bico é arredondado. */
export function bite(o: Seal) {
  const { size, px, gap = 3, square, up } = o, key = `${size} ${px} ${gap} ${square ? 1 : 0}${up ? 1 : 0}`, had = made.get(key); if (had) return had;
  const r = size / 2, b = middle(o), R = px / 2 + gap, f = Math.min(6, R * 0.3), side = up ? 0 : 1, n = (x: number) => +x.toFixed(2);
  const at = (x: number, y: number) => `${n(x)} ${n(up ? size - y : y)}`, arc = (k: number, turn: number, x: number, y: number, long = 0) => `A${n(k)} ${n(k)} 0 ${long} ${turn ? side : 1 - side} ${at(x, y)}`;
  // O centro da curva pequena toca por dentro na borda e por fora no círculo do selo; do outro lado da diagonal é igual, com x e y trocados.
  let edge: [number, number], small: [number, number];
  if (square) { const x = size - f, y = b - Math.sqrt((R + f) ** 2 - (x - b) ** 2); small = [x, y]; edge = [size, y]; }
  else { const d = (b - r) * Math.SQRT2, turn = Math.PI / 4 - Math.acos(((r - f) ** 2 + d * d - (R + f) ** 2) / (2 * d * (r - f))); small = [r + (r - f) * Math.cos(turn), r + (r - f) * Math.sin(turn)]; edge = [r + r * Math.cos(turn), r + r * Math.sin(turn)]; }
  const k = R / (R + f), inner: [number, number] = [b + (small[0] - b) * k, b + (small[1] - b) * k], [ex, ey] = edge, [ix, iy] = inner, q = size * SQUARE;
  const notch = `${arc(f, 1, ix, iy)}${arc(R, 0, iy, ix)}${arc(f, 1, ey, ex)}`;
  const path = square
    ? `M${at(q, 0)}L${at(size - q, 0)}${arc(q, 1, size, q)}L${at(ex, ey)}${notch}L${at(q, size)}${arc(q, 1, 0, size - q)}L${at(0, q)}${arc(q, 1, q, 0)}Z`
    : `M${at(ey, ex)}${arc(r, 1, ex, ey, 1)}${notch}Z`;
  const out = `path("${path}")`; made.set(key, out); return out;
}
