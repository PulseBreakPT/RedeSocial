import { expect, it } from 'vitest';
import { choices, perceive } from './percebe';

const NOW = +new Date(2026, 5, 10, 12);
it('uma escolha com «ou» dá as opções da sondagem', () => {
  expect(choices('Praia ou campo?')).toEqual(['Praia', 'Campo']);
  expect(choices('Este verão vamos à praia ou ao campo?')).toEqual(['À praia', 'Ao campo']);
  expect(choices('Jantamos no Porto ou em Braga?')).toEqual(['No Porto', 'Em Braga']);
  expect(choices('O que levo: bolo, tarte ou gelado?')).toEqual(['Bolo', 'Tarte', 'Gelado']);
  expect(choices('Vale a pena ou não?')).toEqual(['Sim', 'Não']);
  for (const k of ['Praia ou campo', 'Está mais ou menos?', 'Onde é a festa?', 'Gostas ou gostas?']) expect(choices(k)).toBeUndefined();
});
it('um dia e uma hora só dão um encontro quando se chama gente', () => {
  expect(perceive('Bora jantar no sábado às 20h', NOW)).toEqual({ kind: 'encontro', at: +new Date(2026, 5, 13, 20), name: 'Jantar' });
  expect(perceive('Amanhã tenho exame às 9h', NOW)).toBeUndefined(); expect(perceive('Vamos ver', NOW)).toBeUndefined();
});
it('uma dúvida é uma pergunta, e num texto de luto não se propõe nada', () => {
  expect(perceive('Alguém conhece um bom dentista em Faro?', NOW)).toEqual({ kind: 'pergunta' }); expect(perceive('Que dia lindo, não é?', NOW)).toBeUndefined();
  expect(perceive('O funeral do meu avô é amanhã às 15h, venham', NOW)).toBeUndefined();
});
