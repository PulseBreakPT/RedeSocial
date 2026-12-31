// Alinhar ao arrastar: o centro, as margens que o visor não tapa e as peças que já lá estão. Só contas, sem ecrã.

/** Centro e medida de uma peça, em partes da tela. Sem medida, só conta o centro. */
export interface Box { x: number; y: number; w?: number; h?: number }
/** Para lá disto fica o nome de quem publica, por cima, e a beira do ecrã. */
export const SAFE = { left: 0.05, right: 0.95, top: 0.11, bottom: 0.96 };
/** A que distância o íman puxa, em partes da largura e da altura: são perto de 6 píxeis num telemóvel. */
const REACH = { x: 0.016, y: 0.0095 };

/** Cada sítio onde encosta: para onde vai o centro da peça e onde se desenha a linha. */
type Stop = [goal: number, line: number];
const nearest = (v: number, reach: number, stops: Stop[]) => { let best: Stop | undefined, far = reach; for (const s of stops) { const d = Math.abs(v - s[0]); if (d < far) { far = d; best = s; } } return best; };
const stops = (size: number | undefined, from: number, to: number, others: number[]): Stop[] => [[0.5, 0.5], ...(size && size < to - from ? [[from + size / 2, from], [to - size / 2, to]] as Stop[] : []), ...others.map((o): Stop => [o, o])];

/** Onde a peça fica e as linhas a mostrar: `v` ao alto, `h` deitada. */
export function align(k: Box, others: { x: number; y: number }[] = []): { x: number; y: number; v?: number; h?: number } {
  const v = nearest(k.x, REACH.x, stops(k.w, SAFE.left, SAFE.right, others.map((o) => o.x))), h = nearest(k.y, REACH.y, stops(k.h, SAFE.top, SAFE.bottom, others.map((o) => o.y)));
  return { x: v ? v[0] : k.x, y: h ? h[0] : k.y, ...(v && { v: v[1] }), ...(h && { h: h[1] }) };
}
/** A peça entra no sítio onde o visor mostra o nome? */
export const covered = (k: Box) => k.y - (k.h ?? 0) / 2 < SAFE.top - 0.02;
