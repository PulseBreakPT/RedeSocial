import { expect, test } from 'vitest';
import { greeting, light, sun } from './largo';

const at = (month: number, day: number, h: number, m = 0) => new Date(2026, month - 1, day, h, m);
test('cumprimenta conforme a hora', () => {
  expect([at(3, 3, 5), at(3, 3, 6), at(3, 3, 11, 59), at(3, 3, 12), at(3, 3, 19), at(3, 3, 20)].map(greeting)).toEqual(['Boa noite', 'Bom dia', 'Bom dia', 'Boa tarde', 'Boa tarde', 'Boa noite']);
});
test('nos dias de festa cumprimenta de outra maneira, a qualquer hora', () => {
  expect([at(12, 24, 9), at(12, 24, 23), at(6, 24, 15), at(11, 11, 8), at(12, 26, 9)].map(greeting)).toEqual(['Boa Consoada', 'Boa Consoada', 'Bom São João', 'Bom São Martinho', 'Bom dia']);
});
test('a luz acompanha o sol: às 18h30 é noite em dezembro e dia em junho', () => {
  expect([light(at(12, 24, 18, 30)), light(at(6, 24, 18, 30))]).toEqual(['noite', 'dia']);
  expect([light(at(12, 24, 17)), light(at(6, 24, 20)), light(at(12, 24, 8)), light(at(6, 24, 6)), light(at(6, 24, 2)), light(at(12, 24, 13))]).toEqual(['poente', 'poente', 'aurora', 'aurora', 'noite', 'dia']);
});
test('o sol nasce e põe-se perto da hora de Lisboa, com e sem hora de verão', () => {
  const summer = (d: Date) => (new Date(2026, 0, 1).getTimezoneOffset() - d.getTimezoneOffset()) / 60;
  // Valores do almanaque, na hora de inverno.
  for (const [month, day, rise, set] of [[3, 4, 7.03, 18.5], [6, 21, 5.2, 20.08], [10, 7, 6.57, 18.18], [12, 24, 7.87, 17.33]] as const) { const d = at(month, day, 12), [r, s] = sun(d); expect(Math.abs(r - summer(d) - rise)).toBeLessThan(0.15); expect(Math.abs(s - summer(d) - set)).toBeLessThan(0.15); }
});
