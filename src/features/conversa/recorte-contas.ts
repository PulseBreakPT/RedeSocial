// As contas do recorte de um autocolante, à parte do desenho.
export type Ponto = [number, number];
/** O lado da tela e do autocolante, em pontos. */
export const LADO = 512;
const aperta = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
/** A fotografia cobre sempre a tela toda; `pos` é o que se arrastou a partir do meio. */
export function encaixe(f: { width: number; height: number }, zoom: number, pos: Ponto) { const k = (LADO / Math.min(f.width, f.height)) * zoom, w = f.width * k, h = f.height * k; return { x: (LADO - w) / 2 + pos[0], y: (LADO - h) / 2 + pos[1], w, h }; }
/** Até onde se arrasta sem deixar um bocado vazio. */
export function limita(f: { width: number; height: number }, zoom: number, [x, y]: Ponto): Ponto { const r = encaixe(f, zoom, [0, 0]), a = (r.w - LADO) / 2, b = (r.h - LADO) / 2; return [aperta(x, -a, a), aperta(y, -b, b)]; }
/** O traço à mão, sem tremer: cada ponto é a média dos vizinhos, a dar a volta, e nada sai da tela. */
export function contorno(l: Ponto[]): Ponto[] {
  const dentro = l.map(([x, y]): Ponto => [aperta(x, 0, LADO), aperta(y, 0, LADO)]), n = dentro.length; if (n < 8) return dentro;
  return dentro.map((_, i): Ponto => { let x = 0, y = 0; for (let d = -2; d <= 2; d++) { const p = dentro[(i + d + n) % n]!; x += p[0]; y += p[1]; } return [x / 5, y / 5]; });
}
/** O retângulo que o traço ocupa. Um toque ou um risco não chegam para recortar. */
export function caixa(mao: Ponto[]) {
  const l = contorno(mao); if (l.length < 8) return undefined; const xs = l.map((p) => p[0]), ys = l.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  return w < 24 || h < 24 ? undefined : { x, y, w, h };
}
