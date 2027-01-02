// As contas da entrada líquida: a gota que corre entre «Conta nova» e «Já tenho conta», e a água que enche o botão. Sem página, para se poder testar.
import { between } from '../ui/motor/spring';

const f = (n: number) => n.toFixed(2);
/** A gota entre `l` e `r`. Com o tamanho normal é uma pílula; esticada, a água é a mesma e por isso estreita a meio, como mel a passar de um lado para o outro. `onda` inclina-a para onde vai. */
export function gota(l: number, r: number, h: number, parada: number, onda = 0): string {
  const w = Math.max(h, r - l), k = Math.max(0, w / parada - 1), fina = h * between(k * .78, 0, .36), R = h / 2, c = (l + r) / 2, b = l + w, o = between(onda, -h * .16, h * .16);
  // Os ombros ficam onde a cabeça e a cauda acabam; o meio desce até ao pescoço.
  const s = Math.min(w / 2, R + (w / 2 - R) * .3), K = R * .5523, a = l + R, d = b - R;
  return `M${f(a)} 0C${f(l + s)} 0 ${f(c - s * .7)} ${f(fina + o)} ${f(c)} ${f(fina)}C${f(c + s * .7)} ${f(fina - o)} ${f(b - s)} 0 ${f(d)} 0C${f(d + K)} 0 ${f(b)} ${f(R - K)} ${f(b)} ${f(R)}C${f(b)} ${f(R + K)} ${f(d + K)} ${f(h)} ${f(d)} ${f(h)}C${f(b - s)} ${f(h)} ${f(c + s * .7)} ${f(h - fina - o)} ${f(c)} ${f(h - fina)}C${f(c - s * .7)} ${f(h - fina + o)} ${f(l + s)} ${f(h)} ${f(a)} ${f(h)}C${f(a - K)} ${f(h)} ${f(l)} ${f(R + K)} ${f(l)} ${f(R)}C${f(l)} ${f(R - K)} ${f(a - K)} 0 ${f(a)} 0Z`;
}
/** A água de um copo: enche até `nivel` (0 a 1) e a superfície mexe com `h`, uma altura por coluna. */
export function copo(w: number, alto: number, nivel: number, h: readonly number[], force = 1, fase = 0): string {
  /* Mesmo parada, a superfície tem o desenho de uma onda; só cheia ou vazia é que é direita. */ const n = h.length - 1, repouso = Math.min(3.5, nivel * alto * .3, (1 - nivel) * alto * .5), y = (i: number) => between(alto * (1 - nivel) - h[i]! * force - Math.sin((i / n) * Math.PI * 3.2 + fase) * repouso, -2, alto), x = (i: number) => (i / n) * w; let d = `M0 ${f(alto)}L0 ${f(y(0))}`;
  for (let i = 1; i < n; i++) d += `Q${f(x(i))} ${f(y(i))} ${f((x(i) + x(i + 1)) / 2)} ${f((y(i) + y(i + 1)) / 2)}`;
  return `${d}L${f(w)} ${f(y(n))}L${f(w)} ${f(alto)}Z`;
}
/** Quanto do formulário já está certo. Vazio, o botão tem um fundo de água, para se ver que é dela que se enche. */
export const cheio = (certos: number, todos: number) => (todos ? .16 + .84 * (certos / todos) : 1);
/** Largada a gota em `x`, com a velocidade `v`, para que lado fica. */
export const ladoDe = (x: number, v: number, w: number): 0 | 1 => (x + v * .12 > w / 2 ? 1 : 0);
