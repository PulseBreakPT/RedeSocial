import { expect, test } from 'vitest';
import { greeting, light, sun } from './largo';

const at = (month: number, day: number, h: number, m = 0) => new Date(2026, month - 1, day, h, m);
test('cumprimenta conforme a hora', () => {
  expect([at(3, 3, 5), at(3, 3, 6), at(3, 3, 11, 59), at(3, 3, 12), at(3, 3, 19), at(3, 3, 20)].map(greeting)).toEqual(['Boa noite', 'Bom dia', 'Bom dia', 'Boa tarde', 'Boa tarde', 'Boa noite']);
});
test('nos dias de festa cumprimenta de outra maneira, a qualquer hora', () => {
  expect([at(12, 24, 9), at(12, 24, 23), at(6, 24, 15), at(11, 11, 8), at(12, 26, 9)].map(greeting)).toEqual(['Boa Consoada', 'Boa Consoada', 'Bom São João', 'Bom São Martinho', 'Bom dia']);
});
test('o Carnaval, a Páscoa, a Espiga e o Dia da Mãe acertam com o calendário de cada ano', () => {
  const say = (y: number, m: number, d: number, h = 10) => greeting(new Date(y, m - 1, d, h));
  // Terça-feira de Carnaval, domingo de Páscoa, Quinta-feira da Espiga, Corpo de Deus e primeiro domingo de maio.
  type Dm = [number, number];
  for (const [y, c, p, e, k, mae] of [[2024, [2, 13], [3, 31], [5, 9], [5, 30], 5], [2025, [3, 4], [4, 20], [5, 29], [6, 19], 4], [2026, [2, 17], [4, 5], [5, 14], [6, 4], 3], [2027, [2, 9], [3, 28], [5, 6], [5, 27], 2]] as [number, Dm, Dm, Dm, Dm, number][])
    expect([say(y, ...c), say(y, ...p), say(y, ...e), say(y, ...k), say(y, 5, mae)]).toEqual(['Bom Carnaval', 'Feliz Páscoa', 'Bom Dia da Espiga', 'Bom feriado', 'Hoje é Dia da Mãe']);
  expect([say(2027, 2, 5), say(2027, 2, 6), say(2027, 2, 10), say(2027, 3, 25), say(2027, 3, 26), say(2027, 3, 29), say(2027, 3, 30), say(2027, 5, 9)]).toEqual(['Bom dia', 'Bom Carnaval', 'Bom dia', 'Bom dia', 'Boa Páscoa', 'Boa Páscoa', 'Bom dia', 'Bom dia']);
});
test('quando duas festas calham no mesmo dia, ganha a maior', () => {
  const say = (y: number, m: number, d: number, h = 10) => greeting(new Date(y, m - 1, d, h));
  // Sábado gordo no São Valentim, Páscoa no 25 de Abril, segunda-feira de Páscoa no 25 de Abril, Dia da Mãe no 1.º de Maio, Corpo de Deus no 10 de Junho.
  expect([say(2026, 2, 14), say(2038, 4, 25), say(2011, 4, 25), say(2033, 5, 1), say(2004, 6, 10)]).toEqual(['Bom São Valentim', 'Feliz Páscoa', 'Bom 25 de Abril', 'Hoje é Dia da Mãe', 'Bom Dia de Portugal']);
});
test('os santos populares começam na véspera à noite', () => {
  expect([at(6, 12, 17), at(6, 12, 21), at(6, 23, 18), at(6, 24, 1), at(6, 28, 22), at(6, 30, 1)].map(greeting)).toEqual(['Boa tarde', 'Bom Santo António', 'Bom São João', 'Bom São João', 'Bom São Pedro', 'Boa noite']);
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
