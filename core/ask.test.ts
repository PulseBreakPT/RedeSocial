import { expect, test } from 'vitest';
import { askOf } from './ask';

test('a pergunta do dia acompanha as festas, também as que mudam de data', () => {
  const on = (d: string) => askOf(Date.parse(`${d}T12:00:00Z`)).text;
  expect([on('2027-02-09'), on('2027-03-26'), on('2027-03-28'), on('2027-05-06'), on('2027-05-02')].map((x) => x.split(' ').slice(-2).join(' '))).toEqual(['de Carnaval?', 'Sexta-feira Santa?', 'de carne?', 'da porta?', 'ainda segues?']);
  expect(on('2026-12-24')).toBe('O que não pode faltar na tua mesa de Consoada?');
  // Nos outros dias do Carnaval só muda o cumprimento: a pergunta não se repete.
  expect(on('2027-02-08')).not.toBe(on('2027-02-09'));
});
