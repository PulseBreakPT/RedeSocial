// As contas da roda: onde começa e acaba cada fatia, como engordam ao pé do dedo e como se arruma um menu para lá caber.
import { Ellipsis, SmilePlus } from 'lucide-react';
import { t } from '../lib/i18n';
import type { Item, Items, Quick } from './Menu';

export const VOLTA = Math.PI * 2, MEIO = 200, BURACO = 58, DENTRO = [62, 138] as const, FORA = [144, 188] as const, MAX = 8;
/** O ângulo mais curto entre dois, de -π a π. */
export const curto = (a: number) => { const x = ((a % VOLTA) + VOLTA) % VOLTA; return x > Math.PI ? x - VOLTA : x; };
/** O meio da fatia `i` com todas do mesmo tamanho. A primeira fica em cima. */
export const meio = (i: number, n: number) => -Math.PI / 2 + (i * VOLTA) / n;
/** Lente em redor de `p`: o que está perto cresce, o que está longe encolhe, e a soma continua a ser uma volta. */
const lente = (x: number, p: number, d: number) => { const s = curto(x - p) / Math.PI, k = Math.abs(s); return p + Math.sign(s || 1) * (((d + 1) * k) / (d * k + 1)) * Math.PI; };
export function fatias(n: number, p: number, d: number): [number, number][] {
  if (n === 1) return [[-Math.PI / 2, Math.PI * 1.5]];
  const step = VOLTA / n; return Array.from({ length: n }, (_, i) => { const a = lente(meio(i, n) - step / 2, p, d); let b = lente(meio(i, n) + step / 2, p, d); while (b <= a) b += VOLTA; while (b - a > VOLTA) b -= VOLTA; return [a, b]; });
}
/** Em que fatia cai um ângulo; -1 se em nenhuma. */
export const qual = (a: number, l: [number, number][]) => l.findIndex(([x, y]) => { const k = ((a - x) % VOLTA + VOLTA) % VOLTA; return k <= y - x; });
/** O desenho de uma fatia com cantos redondos e a mesma folga por dentro e por fora. */
export function fatia(r0: number, r1: number, a0: number, a1: number, folga = 5, canto = 12): string {
  const g0 = folga / 2 / r0, g1 = folga / 2 / r1, w0 = Math.max(.001, a1 - a0 - 2 * g0), w1 = Math.max(.001, a1 - a0 - 2 * g1), c1 = Math.max(0, Math.min(canto, (r1 - r0) / 2, (w1 * r1) / 2)), c0 = Math.max(0, Math.min(canto, (r1 - r0) / 2, (w0 * r0) / 2));
  const at = (r: number, a: number) => `${(MEIO + Math.cos(a) * r).toFixed(1)} ${(MEIO + Math.sin(a) * r).toFixed(1)}`, x0 = a0 + g0, x1 = a0 + g1, y0 = a1 - g0, y1 = a1 - g1, big = (w: number) => (w > Math.PI ? 1 : 0), [e1, e0] = [c1 / r1, c0 / r0];
  return `M${at(r0 + c0, x0)}L${at(r1 - c1, x1)}Q${at(r1, x1)} ${at(r1, x1 + e1)}A${r1} ${r1} 0 ${big(w1 - 2 * e1)} 1 ${at(r1, y1 - e1)}Q${at(r1, y1)} ${at(r1 - c1, y1)}L${at(r0 + c0, y0)}Q${at(r0, y0)} ${at(r0, y0 - e0)}A${r0} ${r0} 0 ${big(w0 - 2 * e0)} 0 ${at(r0, x0 + e0)}Q${at(r0, x0)} ${at(r0 + c0, x0)}Z`;
}
const some = (l: Items) => l.filter((i): i is Item => !!i);
/** Nunca mais de oito fatias: o resto vai para o arco de fora de «Mais». O que apaga ou bloqueia fica sempre para o fim. */
export function arrumar(items: Items, quick?: Quick): Item[] {
  const faces: Item[] = (quick || []).map((q) => ({ label: q.label, icon: q.icon, on: q.on, run: q.run, cara: true })), all = some(items); if (!all.length) return faces;
  const l = [...(faces.length ? [{ label: t('Reagir'), icon: SmilePlus, more: faces }] : []), ...all.filter((i) => i.tile), ...all.filter((i) => !i.tile && !i.danger), ...all.filter((i) => !i.tile && i.danger)]; if (l.length <= MAX) return l;
  const mais = l.find((i) => i.more && /^Mais/.test(i.label)), rest = l.filter((i) => i !== mais), fica = rest.slice(0, MAX - 1), vai = rest.slice(MAX - 1);
  return [...fica, { label: mais?.label ?? t('Mais'), icon: mais?.icon ?? Ellipsis, more: [...vai.filter((i) => !i.danger), ...some(mais?.more ?? []), ...vai.filter((i) => i.danger)] }];
}
let caneta: CanvasRenderingContext2D | null | undefined;
/** A largura real de um nome na letra do site; sem tela onde medir, por alto. */
export const largo = (s: string, px = 13) => { if (caneta === undefined) caneta = typeof CanvasRenderingContext2D === 'undefined' ? null : document.createElement('canvas').getContext('2d'); if (!caneta) return s.length * px * .54; caneta.font = `600 ${px}px "DM Sans", system-ui, sans-serif`; return caneta.measureText(s).width + 1; };
/** As fatias do arco de fora, à volta do meio da fatia-mãe. `undefined` se não couberem: aí abrem na própria roda. */
export function arco(l: Item[], c: number): [number, number][] | undefined {
  const r = (FORA[0] + FORA[1]) / 2, w = l.map((i) => Math.max(.42, i.cara ? 0 : (largo(i.label) + 28) / r)), all = w.reduce((a, b) => a + b, 0); if (all > VOLTA * .94) return undefined;
  let a = c - all / 2; return w.map((k) => { const x: [number, number] = [a, a + k]; a += k; return x; });
}
export interface Lugar { /** Largura para o nome. */ w: number; /** Desvio em relação ao meio da fatia. */ x: number; y: number }
const sitios = new Map<string, Lugar[]>();
/** Os sítios da fatia onde cabe um ícone com `linhas` de nome por baixo, do mais centrado para o mais desviado. */
function onde(i: number, n: number, linhas: number): Lugar[] {
  const key = `${i}/${n}/${linhas}`, old = sitios.get(key); if (old) return old;
  const a = meio(i, n), m = (DENTRO[0] + DENTRO[1]) / 2, dentro = (x: number, y: number) => { const d = Math.hypot(x, y); return d > DENTRO[0] + 2 && d < DENTRO[1] - 2 && (n < 2 || Math.abs(curto(Math.atan2(y, x) - a)) < VOLTA / n / 2 - 4 / d); };
  // Ícone de 22, folga de 4 e linhas de 14, com o conjunto centrado em `y`.
  const de = 13 - linhas * 7, ate = de + linhas * 14; const all: (Lugar & { off: number })[] = [];
  for (let r = 78; r <= 120; r += 2) {
    const x = Math.cos(a) * r, y = Math.sin(a) * r; let left = 70, right = 70; if (!dentro(x, y + de - 24)) continue;
    for (let q = de; q <= ate; q += 3.5) { let k = 0; while (k < left && dentro(x - k, y + q)) k++; left = k; k = 0; while (k < right && dentro(x + k, y + q)) k++; right = k; }
    const go = (right - left) / 2, w = left && right ? left + right : 0, off = Math.abs(r - m); if (Math.abs(go) > 14 || !dentro(x + go - 11, y + de - 14) || !dentro(x + go + 11, y + de - 14)) continue;
    all.push({ w, x: x + go - Math.cos(a) * m, y: y - Math.sin(a) * m, off: off + Math.abs(go) });
  }
  all.sort((p, q) => p.off - q.off); sitios.set(key, all); return all;
}
/** Onde se escreve o nome por baixo do ícone, em poucas linhas. Sem resposta se não couber: fica só o ícone, e o nome lê-se no centro. */
export function lugar(label: string, i: number, n: number): Lugar | undefined {
  const words = label.split(' ').map((w) => largo(w, 12));
  for (const linhas of n < 7 ? [1, 2, 3] : [1, 2]) for (const k of onde(i, n, linhas)) { let used = 1, now = 0; if (words.some((w) => w > k.w)) continue; for (const w of words) { if (now && now + w + 4 > k.w) { used++; now = w; } else now += w + (now ? 4 : 0); } if (used <= linhas) return k; }
  return undefined;
}
/** Uma lista de onde se escolhe só vai para a roda se todos os nomes se lerem de uma vez. */
export const cabeNaRoda = (l: Item[]) => l.length > 1 && l.length <= MAX && l.every((i, k) => lugar(i.label, k, l.length));
