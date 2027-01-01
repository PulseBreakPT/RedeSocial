// As contas da mancha: cada altura do ecrã tem a sua mola, umas mais pesadas do que outras. É o atraso entre elas que parece água.
export type Lado = 'esq' | 'dir';
/** Duas margens (a esquerda e a direita da mancha) em partes da largura. Ao telemóvel só conta a primeira, em partes da altura da onda. */
export interface Molas { a: number[]; b: number[]; va: number[]; vb: number[] }
const N = 9, FORA = .12;
/** A altura da onda por cima da folha, ao telemóvel. */
export const ALTO = 40;
/** Quanto a margem entra ou sai, em cada altura: cheia em cima, recolhida em baixo. */
const curva = (i: number) => Math.sin((i / (N - 1)) * Math.PI * 1.45 + .25) * .024;
/** Parte do ecrã ocupada pela mancha quando está parada: a mesma das colunas da página. */
const PARTE = 1.15 / 2.15;
export function repouso(lado: Lado, wide: boolean): Pick<Molas, 'a' | 'b'> {
  const l = Array.from({ length: N }, (_, i) => i);
  if (!wide) return { a: l.map((i) => .34 + Math.sin((i / (N - 1)) * Math.PI * 1.5 + (lado === 'esq' ? 0 : Math.PI / 2)) * .22), b: l.map(() => 0) };
  return lado === 'esq' ? { a: l.map(() => -FORA), b: l.map((i) => PARTE - .016 + curva(i)) } : { a: l.map((i) => 1 - PARTE + .016 - curva(i)), b: l.map(() => 1 + FORA) };
}
export const molas = ({ a, b }: Pick<Molas, 'a' | 'b'>): Molas => ({ a: [...a], b: [...b], va: a.map(() => 0), vb: b.map(() => 0) });
/** Uma mola por altura: as do meio vão à frente, as das pontas atrasam-se. */
const forca = (i: number) => 150 + 130 * Math.sin((i / (N - 1)) * Math.PI * .8 + .5);
/** Avança um instante. A margem da frente chega primeiro ao outro lado; só depois a de trás larga. Devolve `true` com o ecrã todo tapado. */
export function passo(m: Molas, goal: Pick<Molas, 'a' | 'b'>, dt: number, t: number, lado: Lado, wide: boolean): boolean {
  const full = { a: goal.a.map(() => -FORA), b: goal.b.map(() => 1 + FORA) }, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n, front = lado === 'dir' ? m.b : m.a, tapado = wide && (lado === 'dir' ? front.every((x) => x >= 1) : front.every((x) => x <= 0));
  const pull = (x: number[], v: number[], to: number[], damp: number) => { for (let i = 0; i < N; i++) { const k = forca(i); for (let s = 0; s < n; s++) { v[i]! += ((to[i]! - x[i]!) * k - v[i]! * 2 * damp * Math.sqrt(k)) * h; x[i]! += v[i]! * h; } } };
  if (!wide) { pull(m.a, m.va, goal.a, .32); return true; }
  const solta = tapado || t > .5;
  if (lado === 'dir') { pull(m.b, m.vb, goal.b, 1); pull(m.a, m.va, solta ? goal.a : full.a, .72); } else { pull(m.a, m.va, goal.a, 1); pull(m.b, m.vb, solta ? goal.b : full.b, .72); }
  return tapado;
}
/** Ao telemóvel, o toque empurra a borda do lado em que se carregou; o resto vai atrás. */
export function bump(m: Molas, lado: Lado) { for (let i = 0; i < N; i++) { const far = lado === 'dir' ? i / (N - 1) : 1 - i / (N - 1); m.va[i] = 9 * Math.exp(-far * 2.6) - 3 * far; } }
export const feito = (m: Molas, goal: Pick<Molas, 'a' | 'b'>) => m.a.every((x, i) => Math.abs(x - goal.a[i]!) < .0008 && Math.abs(m.va[i]!) < .004) && m.b.every((x, i) => Math.abs(x - goal.b[i]!) < .0008 && Math.abs(m.vb[i]!) < .004);
type P = readonly [number, number];
/** Uma linha macia por todos os pontos. */
const macia = (p: P[]) => p.slice(1).map((q, i) => { const o = p[i - 1] ?? p[i]!, s = p[i]!, e = p[i + 2] ?? q; return `C${[s[0] + (q[0] - o[0]) / 6, s[1] + (q[1] - o[1]) / 6, q[0] - (e[0] - s[0]) / 6, q[1] - (e[1] - s[1]) / 6, q[0], q[1]].map((n) => n.toFixed(1)).join(' ')}`; }).join('');
const at = (x: P) => `${x[0].toFixed(1)} ${x[1].toFixed(1)}`;
export function traco(m: Molas, w: number, h: number, wide: boolean): string {
  if (!wide) { const p = m.a.map((y, i) => [(i / (N - 1)) * w, Math.max(0, Math.min(1, y)) * h] as const); return `M0 -2L${at(p[0]!)}${macia(p)}L${w} -2Z`; }
  const row = (x: number[]) => x.map((k, i) => [k * w, (i / (N - 1)) * h] as const), a = row(m.a), b = row(m.b).reverse();
  return `M${at(a[0]!)}${macia(a)}L${at(b[0]!)}${macia(b)}Z`;
}
