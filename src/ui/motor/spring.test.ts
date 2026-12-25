import { expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { judge, land, pace, rubber, tick } from './spring';

it('a mola chega ao destino e pára', () => { let x = 0, v = 0; for (let i = 0; i < 90; i++) [x, v] = tick(x, v, 100, 1 / 60); expect(x).toBeCloseTo(100, 0); expect(Math.abs(v)).toBeLessThan(1); });
it('inverter a meio não dá salto', () => {
  let x = 0, v = 0; for (let i = 0; i < 6; i++) [x, v] = tick(x, v, 100, 1 / 60); const was = x, speed = v; expect(speed).toBeGreaterThan(0);
  [x, v] = tick(x, v, 0, 1 / 60); expect(Math.abs(x - was)).toBeLessThan(speed / 50); for (let i = 0; i < 90; i++) [x, v] = tick(x, v, 0, 1 / 60); expect(x).toBeCloseTo(0, 0);
});
it('um intervalo enorme não faz a mola explodir', () => { const [x] = tick(0, 0, 100, 5); expect(Math.abs(x)).toBeLessThan(200); });
it('a velocidade conta só o fim do gesto', () => { const p = pace(); p.add(0, 0); p.add(500, 20); p.add(510, 200); p.add(550, 240); expect(p.speed()).toBeCloseTo(1); expect(p.speed(600)).toBe(0); });
it('um empurrão rápido leva ao sítio seguinte, um lento volta', () => { expect(land(20, 0, [0, 100])).toBe(0); expect(land(20, 0.5, [0, 100])).toBe(100); expect(land(80, -0.5, [0, 100])).toBe(0); });
it('a resistência cresce e tem limite', () => { expect(rubber(20)).toBeLessThan(20); expect(rubber(9999)).toBeLessThan(90); expect(rubber(-50)).toBe(-rubber(50)); });
it('os efeitos aliviam com duas medidas más e voltam com quatro boas', () => {
  const slow = [40, 41, 42], fast = [16, 17, 16]; expect(judge(slow)).toBe(false); expect(judge(slow)).toBe(true); for (let i = 0; i < 3; i++) expect(judge(fast)).toBe(true); expect(judge(fast)).toBe(false);
});
it('todo o site usa as mesmas curvas e o mesmo toque', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes('.test.')), odd = new Set<string>();
  for (const f of files) { const text = readFileSync(`src/${f}`, 'utf8'); for (const k of text.match(/cubic-bezier\([^)]*\)/g) ?? []) if (!['.2,.8,.2,1', '.3,1.25,.45,1'].includes(k.slice(13, -1).replace(/\s/g, ''))) odd.add(`${f}: ${k}`); if (/navigator\.vibrate/.test(text) && f !== 'lib/touch.ts') odd.add(`${f}: vibrate`); }
  expect([...odd]).toEqual([]);
});
