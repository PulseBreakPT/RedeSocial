import { describe, expect, it } from 'vitest';
import { comEtiqueta, etiqueta, forma, lugar } from './liquido-contas';

const TEL = { w: 390, h: 844 }, PC = { w: 1366, h: 820 }, numeros = (d: string) => d.match(/-?[\d.]+/g)!.map(Number);
describe('o sítio do menu líquido', () => {
  it('nasce do botão e nunca sai do ecrã', () => {
    for (const e of [{ w: 320, h: 568 }, TEL, PC]) for (const x of [0, 8, 40, e.w / 2, e.w - 60, e.w - 44]) for (const y of [0, 80, e.h / 2, e.h - 44]) { const s = lugar({ x, y, w: 44, h: 44 }, e, 264, 400); expect(s.a).toBeGreaterThanOrEqual(0); expect(s.b).toBeLessThanOrEqual(e.w); expect(s.a).toBeLessThanOrEqual(x); expect(s.b).toBeGreaterThanOrEqual(x + 44); expect(s.linha).toBe(s.lado === 'baixo' ? y + 44 : y); expect(s.max).toBeGreaterThan(200); }
  });
  it('ou fica à face do botão, ou deixa lugar para o ombro', () => { for (let x = 0; x < 346; x += 3) { const s = lugar({ x, y: 100, w: 44, h: 44 }, TEL, 264, 300); for (const g of [s.b0 - s.a, s.b - s.b1]) expect(g < .01 || g >= 16 || s.a === 8 || s.b === 382 || s.a === 0 || s.b === 390).toBe(true); } });
  it('abre para cima quando em baixo não cabe', () => { expect(lugar({ x: 200, y: 700, w: 44, h: 44 }, TEL, 264, 400).lado).toBe('cima'); expect(lugar({ x: 200, y: 100, w: 44, h: 44 }, TEL, 264, 400).lado).toBe('baixo'); });
  it('na barra de baixo fica dentro das pontas dela, encostado ou com o ombro inteiro', () => {
    for (const w of [320, 360, 390, 430, 640]) for (let i = 0; i < 5; i++) { const b = { x: 8, y: 760, w: w - 16, h: 64, lado: 'cima' as const }, s = lugar({ x: 8 + i * (b.w / 5), y: 760, w: b.w / 5, h: 64 }, { w, h: 844 }, 304, 420, b); expect(s.tipo).toBe('barra'); expect(s.linha).toBe(760); for (const g of [s.a - s.b0, s.b1 - s.b]) expect(g === 0 || g >= s.rb + 16).toBe(true); }
  });
  it('na tira do computador sai para o lado e cabe em altura', () => { const s = lugar({ x: 8, y: 760, w: 64, h: 44 }, PC, 304, 2000, { x: 0, y: 0, w: 80, h: 820, lado: 'direita' }); expect(s.lado).toBe('direita'); expect(s.linha).toBe(80); expect(s.a).toBeGreaterThanOrEqual(24); expect(s.b).toBeLessThanOrEqual(796); });
});
describe('o desenho', () => {
  const sitios = [lugar({ x: 338, y: 100, w: 44, h: 44 }, TEL, 264, 300), lugar({ x: 20, y: 700, w: 120, h: 44 }, TEL, 264, 300), lugar({ x: 200, y: 300, w: 0, h: 60 }, TEL, 304, 300), lugar({ x: 8, y: 760, w: 74, h: 64 }, TEL, 304, 420, { x: 8, y: 760, w: 374, h: 64, lado: 'cima' }), lugar({ x: 8, y: 400, w: 64, h: 44 }, PC, 304, 300, { x: 0, y: 0, w: 80, h: 820, lado: 'direita' })];
  it('é sempre uma só forma fechada, sem números partidos, em qualquer ponto do caminho', () => {
    for (const s of sitios) for (let k = -.1; k <= 1.1; k += .05) { const d = forma(s, s.s0 + (s.a - s.s0) * k, s.s1 + (s.b - s.s1) * k, 300 * k); expect(d).not.toMatch(/NaN|Infinity|e-/); expect(d.match(/M/g)).toHaveLength(1); expect(d.endsWith('Z')).toBe(true); expect(Math.max(...numeros(d).map(Math.abs))).toBeLessThan(1500); }
  });
  it('o fio de luz não risca a aresta que já é da barra', () => { expect(forma(sitios[3]!, 50, 300, 200, true).endsWith('Z')).toBe(false); });
});
describe('a etiqueta que sai do topo', () => {
  it('fica por cima do que se aponta e, junto às pontas, à face do painel', () => { expect(etiqueta(8, 328, 30, 60)).toEqual([8, 68]); expect(etiqueta(8, 328, 168, 60)).toEqual([138, 198]); expect(etiqueta(8, 328, 310, 90)).toEqual([238, 328]); });
  it('com ou sem ela, a forma continua a ser uma só e sem números partidos', () => { for (const y of [90, 600]) { const s = lugar({ x: 200, y, w: 0, h: 60 }, TEL, 320, 300, undefined, 28); for (let t = -3; t <= 30; t += 1.5) for (const c of [30, 190, 360]) { const d = comEtiqueta(s, s.a, s.b, 300, ...etiqueta(s.a, s.b, c, 70), t); expect(d).not.toMatch(/NaN|Infinity|e-/); expect(d.match(/M/g)).toHaveLength(1); } } });
  it('há sempre lugar para ela dentro do ecrã', () => { for (let y = 0; y < 800; y += 20) { const s = lugar({ x: 200, y, w: 0, h: 60 }, TEL, 320, 460, undefined, 28), topo = s.lado === 'baixo' ? s.linha : s.linha - Math.min(460, s.max); expect(topo).toBeGreaterThanOrEqual(28); } });
});
it('puxada para onde for, a película continua inteira, e sem nada a puxar fica a forma de sempre', () => {
  for (const s of [lugar({ x: 338, y: 100, w: 44, h: 44 }, TEL, 264, 300), lugar({ x: 200, y: 300, w: 0, h: 60 }, TEL, 320, 300), lugar({ x: 300, y: 760, w: 74, h: 64 }, TEL, 320, 420, { x: 8, y: 760, w: 374, h: 64, lado: 'cima' }), lugar({ x: 8, y: 400, w: 64, h: 44 }, PC, 320, 300, { x: 0, y: 0, w: 80, h: 820, lado: 'direita' })]) {
    expect(forma(s, s.a, s.b, 300, false, { l: 0, r: 0, t: 0, u: 90, v: 90 })).toBe(forma(s, s.a, s.b, 300));
    for (const o of [-16, 9, 30]) for (const at of [-500, 0, 150, 2000]) for (const h of [0, 20, 300]) { const d = forma(s, s.a, s.b, h, false, { l: o, r: -o, t: o, u: at, v: at }); expect(d).not.toMatch(/NaN|Infinity|e-/); expect(d.match(/M/g)).toHaveLength(1); expect(d.endsWith('Z')).toBe(true); }
  }
});
