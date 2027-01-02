// A conta da barra líquida: uma superfície de água em colunas ligadas por molas, e o contorno que se recorta com ela. Sem estado e sem página, para se poder testar.
import { between } from './spring';

/** Quanto a água pode subir acima da barra. O recorte tem este espaço a mais. */
export const TOPO = 14;
export const COLUNAS = 48;
export interface Agua { h: number[]; v: number[] }
export const calma = (): Agua => ({ h: Array<number>(COLUNAS).fill(0), v: Array<number>(COLUNAS).fill(0) });
/** Um passo: cada coluna puxa as do lado, volta ao nível e perde força. `dt` em segundos. */
export function ondula({ h, v }: Agua, dt: number): Agua {
  // Corre em cada imagem: duas cópias e mais nada, para não deixar lixo por apanhar a meio do movimento.
  const H = h.slice(), V = v.slice(), n = Math.max(1, Math.ceil(Math.min(dt, .05) * 240)), s = Math.min(dt, .05) / n, perde = Math.exp(-4.2 * s), fim = H.length - 1;
  for (let k = 0; k < n; k++) { for (let i = 0; i <= fim; i++) { const a = H[i]!; V[i] = (V[i]! + ((H[i ? i - 1 : 0]! + H[i < fim ? i + 1 : fim]! - 2 * a) * 5200 - a * 90) * s) * perde; } for (let i = 0; i <= fim; i++) H[i]! += V[i]! * s; }
  return { h: H, v: V };
}
/** Uma pancada na água em `x` (de 0 a 1): afunda ali e levanta à volta, sem tirar nem pôr água. */
export function bate({ h, v }: Agua, x: number, force: number): Agua {
  const at = x * (COLUNAS - 1), push = v.map((_, i) => { const d = (i - at) / 2.4; return (d * d - 1) * Math.exp(-d * d / 2) * force; }), mean = push.reduce((a, b) => a + b, 0) / COLUNAS; return { h, v: v.map((u, i) => u + push[i]! - mean) };
}
/** Assentou: o que falta já não se vê, e escusa de se voltar a desenhar. */
export const lisa = ({ h, v }: Agua) => h.every((a, i) => Math.abs(a) < .12 && Math.abs(v[i]!) < 4);
export const energia = ({ h, v }: Agua) => h.reduce((t, a, i) => t + a * a + v[i]! * v[i]! * .002, 0);
/** O alto por cima de onde estás. Em andamento espalma-se e alarga, como uma gota: a água é sempre a mesma. */
export const alto = (x: number, at: number, amp: number, speed: number, wide = 32) => { const s = 1 + Math.min(.9, Math.abs(speed) / 1400), d = (x - at) / (wide * s); return (amp / s) * Math.exp(-d * d); };
/** Quanto a água pode mexer em `x`: nada nos cantos redondos, para a barra nunca perder a forma. */
const solto = (x: number, w: number, r: number) => { const k = between(Math.min(x, w - x) / r, 0, 1); return k * k * (3 - 2 * k); };
/** O espaço de uma peça: quanto a água sobe e desce, e o raio dos cantos. */
export interface Feitio { topo: number; fundo: number; raio: number }
/** O contorno da barra (largura `w`, altura `h`) com a superfície `sobe(x)` em pontos para cima. Começa `TOPO` abaixo do recorte. Os botões usam a mesma conta, com menos espaço e os cantos deles. */
export function contorno(w: number, h: number, sobe: (x: number) => number, { topo, fundo, raio }: Feitio = { topo: TOPO, fundo: 5, raio: h / 2 }): string {
  const r = Math.min(raio, h / 2, w / 2), pts: [number, number][] = [], put = (x: number, y: number) => pts.push([x, topo + y - between(sobe(x) * solto(x, w, Math.max(6, r * .9)), -fundo, topo - 2)]);
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; put(r - r * Math.cos(a), r - r * Math.sin(a)); }
  const n = Math.max(1, Math.round((w - 2 * r) / 7)); for (let i = 1; i < n; i++) put(r + ((w - 2 * r) * i) / n, 0);
  for (let i = 8; i >= 0; i--) { const a = (i / 8) * Math.PI / 2; put(w - r + r * Math.cos(a), r - r * Math.sin(a)); }
  const f = (k: number) => k.toFixed(2); let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`;
  // Pelo meio de cada dois pontos passa uma curva: a água não faz bicos.
  for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i]!, [x2, y2] = pts[i + 1]!, last = i === pts.length - 2; d += `Q${f(x)} ${f(y)} ${f(last ? x2 : (x + x2) / 2)} ${f(last ? y2 : (y + y2) / 2)}`; }
  return `${d}${h - r > r ? `L${f(w)} ${f(topo + h - r)}` : ''}A${f(r)} ${f(r)} 0 0 1 ${f(w - r)} ${f(topo + h)}L${f(r)} ${f(topo + h)}A${f(r)} ${f(r)} 0 0 1 0 ${f(topo + h - r)}Z`;
}
