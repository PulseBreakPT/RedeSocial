// O triângulo seguro: a caminho de um cartão ou de um submenu, o rato pode passar por cima do que está no meio sem o fechar.
type Dot = readonly [x: number, y: number]; interface Box { left: number; top: number; right: number; bottom: number }
const side = (a: Dot, b: Dot, p: Dot) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const inside = (p: Dot, a: Dot, b: Dot, c: Dot) => { const x = side(a, b, p), y = side(b, c, p), z = side(c, a, p); return !((x < 0 || y < 0 || z < 0) && (x > 0 || y > 0 || z > 0)); };
/** `from` é onde o rato saiu do botão, `now` onde está. Verdade se ainda vai na direção da caixa. */
export function aiming(from: Dot, now: Dot, r: Box): boolean {
  const c: Dot[] = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
  return c.some((a, i) => inside(now, from, a, c[(i + 1) % 4]!));
}
