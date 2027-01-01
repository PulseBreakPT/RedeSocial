// As contas do menu líquido. Uma só forma: o botão (ou a barra) e o painel que nasce dele, ligados por ombros curvos. `u` corre ao longo do botão; `v` afasta-se dele.
export interface Caixa { x: number; y: number; w: number; h: number }
/** Para que lado o painel cresce. `0` em `v` é a aresta do botão por onde ele sai. */
export type Lado = 'cima' | 'baixo' | 'direita';
export interface Sitio {
  lado: Lado; /** A aresta do botão, no eixo `v` do ecrã. */ linha: number;
  /** O que está preso ao painel. `aba`: o botão faz parte da forma. `barra`: já está desenhada na página, e a forma só se cola a ela. `solto`: nasce de um ponto. */ tipo: 'aba' | 'barra' | 'solto';
  /** As pontas do botão ou da barra, e o raio dos cantos dela. */ b0: number; b1: number; rb: number; /** A altura do botão. */ t: number;
  /** De onde nasce, e onde fica o painel aberto. */ s0: number; s1: number; a: number; b: number; /** O máximo que pode crescer. */ max: number;
}
export const CANTO = 24, OMBRO = 16;
const MARGEM = 8, K = .5523;
const entre = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Onde o painel se põe. `barra` é a barra de baixo ou a tira do lado, quando o botão está nela; `largo` é a largura pedida, `alto` a altura de que precisa. */
export function lugar(at: Caixa, ecra: { w: number; h: number }, largo: number, alto: number, barra?: Caixa & { lado: 'cima' | 'direita' }, /** Lugar para a etiqueta que sai do topo. */ topo = 0): Sitio {
  if (barra?.lado === 'direita') {
    const c = at.y + at.h / 2, h = Math.min(alto, ecra.h - 2 * (OMBRO + MARGEM)), a = entre(c - h / 2, OMBRO + MARGEM, ecra.h - OMBRO - MARGEM - h);
    return { lado: 'direita', linha: barra.x + barra.w, tipo: 'barra', b0: 0, b1: ecra.h, rb: 0, t: 0, s0: at.y, s1: at.y + at.h, a, b: a + h, max: Math.min(largo, ecra.w - barra.x - barra.w - MARGEM) };
  }
  const c = at.x + at.w / 2;
  if (barra) {
    const b0 = barra.x, b1 = b0 + barra.w, rb = Math.min(barra.h / 2, 32), folga = rb + OMBRO, meia = barra.w - 2 * folga, sobre = Math.abs(c - (b0 + b1) / 2) < barra.w / 8 && meia >= 248, w = sobre ? Math.min(largo, meia) : barra.w - largo < folga ? barra.w : largo;
    // Ou encosta à ponta da barra, ou deixa lugar para o canto dela e para o ombro. A meio caminho, a forma ficava com um dente.
    const quer = entre(c - w / 2, b0, b1 - w), meio = b0 + folga <= b1 - folga - w ? [entre(quer, b0 + folga, b1 - folga - w)] : [], a = [b0, b1 - w, ...meio].reduce((m, k) => (Math.abs(k - quer) < Math.abs(m - quer) ? k : m));
    return { lado: 'cima', linha: barra.y, tipo: 'barra', b0, b1, rb, t: 0, s0: at.x, s1: at.x + at.w, a, b: a + w, max: barra.y - MARGEM };
  }
  const solto = !at.w, w = Math.max(at.w, Math.min(largo, ecra.w - 2 * MARGEM)), baixo = ecra.h - at.y - at.h - MARGEM - topo, cima = at.y - MARGEM - topo, desce = baixo >= Math.min(alto, cima) || baixo >= cima;
  // Sem botão a que se prender, mais vale chegar-se para cima da mensagem do que esconder a última linha.
  const cabe = desce ? baixo : cima, cede = solto ? Math.max(0, Math.min(alto - cabe, at.h)) : 0;
  const b0 = at.x, b1 = at.x + at.w, lo = solto ? MARGEM : Math.min(MARGEM, b0), hi = solto ? ecra.w - MARGEM : Math.max(ecra.w - MARGEM, b1); let a = entre(c - w / 2, lo, hi - w);
  if (!solto) { if (b0 - a < CANTO + 4) a = b0; if (a + w - b1 < CANTO + 4) a = Math.max(lo, b1 - w); }
  return { lado: desce ? 'baixo' : 'cima', linha: desce ? at.y + at.h + topo - cede : at.y + cede, tipo: solto ? 'solto' : 'aba', b0, b1, rb: Math.min(16, at.h / 2), t: at.h, s0: b0, s1: b1, a, b: a + w, max: cabe + cede };
}
/** O que a superfície faz por cima da forma parada, em pontos para fora: os dois lados e o topo, e onde cada barriga tem o bico. */
export interface Onda { l: number; r: number; t: number; /** Ao longo do topo. */ u: number; /** A que distância do botão. */ v: number }
type P = readonly [u: number, v: number];
/** O desenho da forma, com o painel entre `a` e `b` e a altura `h`. `aberto` deixa de fora a aresta que já é da barra, para o fio de luz não a riscar. */
export function forma(s: Sitio, a: number, b: number, h: number, aberto = false, onda?: Onda): string {
  const ponto = ([u, v]: P) => { const [x, y] = s.lado === 'direita' ? [s.linha + v, u] : [u, s.lado === 'cima' ? s.linha - v : s.linha + v]; return `${x.toFixed(1)} ${y.toFixed(1)}`; };
  let d = '', at: P = [0, 0]; const M = (p: P) => { d += `M${ponto(p)}`; at = p; }, L = (p: P) => { d += `L${ponto(p)}`; at = p; }, C = (canto: P, p: P) => { const q = (x: P): P => [x[0] + (canto[0] - x[0]) * K, x[1] + (canto[1] - x[1]) * K]; d += `C${ponto(q(at))} ${ponto(q(p))} ${ponto(p)}`; at = p; };
  const v = Math.max(0, h), r = Math.max(0, Math.min(CANTO, v / 2, (b - a) / 2));
  // Cada aresta é uma película: puxa-se num ponto e o resto vem atrás, sem quinas. Perto do botão não há película para puxar.
  const solta = Math.min(1, v / 80), puxa = (p: P, sai: number, onde: number) => {
    const i = p[0] === at[0] ? 1 : 0, n = p[i]! - at[i]!, o = sai * solta; if (Math.abs(o) < .1 || Math.abs(n) < 24) return L(p); const k = at[i]! + n * Math.max(.2, Math.min(.8, (onde - at[i]!) / n)), x = at[1 - i]! + o, Q = (along: number, across: number) => ponto(i ? [across, along] : [along, across]), y0 = at[i]!, base = at[1 - i]!;
    d += `C${Q(y0 + (k - y0) * .45, base)} ${Q(k - (k - y0) * .45, x)} ${Q(k, x)}C${Q(k + (p[i]! - k) * .45, x)} ${Q(p[i]! - (p[i]! - k) * .45, base)} ${ponto(p)}`; at = p;
  };
  const w = onda ?? { l: 0, r: 0, t: 0, u: 0, v: 0 }, topo = () => { puxa([a, v - r], -w.l, w.v); C([a, v], [a + r, v]); puxa([b - r, v], w.t, w.u); C([b, v], [b, v - r]); }, desce = (p: P) => (p[0] === b ? puxa(p, w.r, w.v) : L(p));
  if (s.tipo === 'solto') { M([a + r, 0]); C([a, 0], [a, r]); topo(); desce([b, r]); C([b, 0], [b - r, 0]); return `${d}Z`; }
  if (s.tipo === 'aba') {
    const e0 = Math.max(0, s.b0 - a), e1 = Math.max(0, b - s.b1), pe = (g: number) => { const k = 1 - (1 - Math.min(1, g / (CANTO + OMBRO))) * Math.min(1, s.t / 12); return [Math.min(CANTO * k, v / 2), Math.min(OMBRO * k, s.t / 2)] as const; }, [c0, f0] = pe(e0), [c1, f1] = pe(e1), q = Math.min(s.rb, s.t / 2, (s.b1 - s.b0) / 2);
    M([s.b0 + q, -s.t]); C([s.b0, -s.t], [s.b0, -s.t + q]); L([s.b0, -f0]); C([s.b0, 0], [s.b0 - f0, 0]); L([Math.min(a, s.b0) + c0, 0]); C([Math.min(a, s.b0), 0], [Math.min(a, s.b0), c0]); topo(); desce([Math.max(b, s.b1), c1]); C([Math.max(b, s.b1), 0], [Math.max(b, s.b1) - c1, 0]); L([s.b1 + f1, 0]); C([s.b1, 0], [s.b1, -f1]); L([s.b1, -s.t + q]); C([s.b1, -s.t], [s.b1 - q, -s.t]); return `${d}Z`;
  }
  // Junto à ponta da barra, o lado do painel desce até à curva dela e segue-a por dentro, um nada sobreposto: assim não se vê a costura.
  const pe = (u: number, sinal: 1 | -1): P[] => {
    const ponta = sinal > 0 ? s.b0 : s.b1, g = Math.max(0, (u - ponta) * sinal); if (g >= s.rb) return []; const l: P[] = [];
    for (let i = 0; i <= 8; i++) { const k = g + (s.rb - g) * (i / 8), y = s.rb - Math.sqrt(Math.max(0, s.rb ** 2 - (s.rb - k) ** 2)); l.push([ponta + sinal * (i ? k + 1.5 : k), i ? -y - 1.5 : -y]); } return l;
  };
  const e = pe(a, 1), f = pe(b, -1), fe = Math.max(0, Math.min(OMBRO, v / 2, a - s.b0 - s.rb)), fd = Math.max(0, Math.min(OMBRO, v / 2, s.b1 - b - s.rb));
  if (e.length) { const l = [...e].reverse(); if (aberto) M(e[0]!); else { M([a + r, -1]); l.forEach(L); } } else { M([a - fe, aberto ? 0 : -1]); L([a - fe, 0]); C([a, 0], [a, fe]); }
  topo();
  if (f.length) { if (aberto) desce(f[0]!); else { desce(f[0]!); f.slice(1).forEach(L); } } else { desce([b, fd]); C([b, 0], [b + fd, 0]); if (!aberto) L([b + fd, -1]); }
  return aberto ? d : `${d}Z`;
}
export const ETIQUETA = 28;
/** O painel com uma etiqueta a sair do topo, por cima do que se aponta: a mesma conta do botão que faz parte da forma. Junto à ponta, a etiqueta fica à face. */
export function comEtiqueta(s: Sitio, a: number, b: number, h: number, l: number, r: number, t: number, onda?: Onda): string {
  if (t < .5) return forma(s, a, b, h, false, onda); return forma({ ...s, lado: 'baixo', linha: s.lado === 'cima' ? s.linha - h : s.linha, tipo: 'aba', b0: Math.max(a, l), b1: Math.min(b, r), rb: 12, t }, a, b, h, false, onda && { ...onda, t: 0, v: s.lado === 'cima' ? h - onda.v : onda.v });
}
/** Onde fica a etiqueta com a largura `w` por cima do ponto `c`. */
export function etiqueta(a: number, b: number, c: number, w: number): [number, number] { const l = c - w / 2; return l - a < CANTO ? [a, a + w] : b - l - w < CANTO ? [b - w, b] : [l, l + w]; }
