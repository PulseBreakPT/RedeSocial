import { describe, expect, it } from 'vitest';
import { exposes, givesKey, holiday, morning, smallHours, tender, waiting, whenIn } from './sinais';
import { trick } from './ligacoes';

const at = (y: number, m: number, d: number, h = 0, n = 0) => new Date(y, m - 1, d, h, n).getTime();
describe('dados pessoais à vista', () => {
  it.each([['Liga-me para o 912 345 678', 'telefone'], ['+351 212345678', 'telefone'], ['escreve para ana.silva@exemplo.pt', 'email'], ['Moro em 1200-109 Lisboa', 'morada'], ['Rua das Flores, 12, 3.º esq', 'morada'], ['O meu NIF é 123 456 789', 'nif'], ['PT50 0002 0123 1234 5678 9015 4', 'iban'], ['O carro é o AA-12-BB', 'matricula'], ['4111 1111 1111 1111', 'cartao']] as const)('%s', (text, kind) => expect(exposes(text)).toEqual([kind]));
  it.each(['Vamos às 19:30, somos 12', 'Em 2024 foram 123456 pessoas', 'https://exemplo.pt/912345678', 'Fala com a @ines', 'Encontro na Rua Augusta', 'O jogo acabou 3-2', '4111 1111 1111 1112'])('não se engana com «%s»', (text) => expect(exposes(text)).toEqual([]));
});
it('reconhece um código ou uma palavra-passe, e deixa passar o resto', () => {
  for (const k of ['O código é 482913', 'pin: 1234', 'a palavra-passe é Verao2024!', '482913 é o código']) expect(givesKey(k), k).toBe(true);
  for (const k of ['O código postal é 1200', 'Esqueci-me da palavra-passe', 'Às 1930 na porta', 'código da estrada 2024']) expect(givesKey(k), k).toBe(false);
});
describe('ligações que enganam', () => {
  it.each([['https://ctt-entregas.com/x', 'parecida'], ['https://cgd.pt.conta.info/', 'parecida'], ['https://faceb00k.com', 'parecida'], ['http://185.12.4.9/login', 'numeros'], ['https://google.com@mau.info/', 'escondida'], ['https://xn--pypal-4ve.com', 'letras']] as const)('%s', (url, why) => expect(trick(url)?.why).toBe(why));
  it.each(['https://www.ctt.pt/feapl', 'https://pt.wikipedia.org/wiki/Fado', 'https://maps.google.com/x', 'https://largo.pt', 'https://publico.pt/2026', 'nada'])('%s passa', (url) => expect(trick(url)).toBeUndefined());
});
it('percebe o luto e não o confunde com graça', () => {
  for (const k of ['O meu avô faleceu ontem.', 'Morreu a minha avó', 'Perdi o meu cão esta manhã', 'Descansa em paz, tio']) expect(tender(k), k).toBe(true);
  for (const k of ['Morri a rir com isto', 'O telemóvel morreu', 'Perdi as chaves', 'Perdemos na final com um amigo na baliza']) expect(tender(k), k).toBe(false);
});
describe('datas ditas em conversa', () => {
  // Uma quinta-feira, às três da tarde.
  const now = at(2026, 12, 3, 15);
  it.each([['Sábado às 20h?', at(2026, 12, 5, 20)], ['amanhã jantamos', at(2026, 12, 4, 20)], ['Almoço no dia 12', at(2026, 12, 12, 13)], ['hoje às 19:30', at(2026, 12, 3, 19, 30)], ['quinta às 10h', at(2026, 12, 10, 10)], ['jantar amanhã às 8', at(2026, 12, 4, 20)], ['dia 2 de janeiro à noite', at(2027, 1, 2, 21)], ['café depois de amanhã', at(2026, 12, 5, 16)], ['20/12 às 15h', at(2026, 12, 20, 15)]] as const)('%s', (text, want) => expect(whenIn(text, now)?.at).toBe(want));
  it.each(['Tudo bem?', 'sábado', 'às 20h', 'hoje às 9h', 'Amanhã às 20h não posso', 'sábado passado às 20h', 'dia 31 de fevereiro às 10h'])('«%s» não chega para marcar', (text) => expect(whenIn(text, now)).toBeUndefined());
  it('diz o que se combinou', () => expect(whenIn('Vamos jantar no sábado?', now)?.what).toBe('Jantar'));
});
it('sabe os feriados, também os que mudam de dia', () => {
  expect(holiday(at(2026, 4, 25))).toBe('Dia da Liberdade'); expect(holiday(at(2026, 4, 3))).toBe('Sexta-feira Santa'); expect(holiday(at(2026, 6, 4))).toBe('Corpo de Deus'); expect(holiday(at(2022, 5, 1))).toBe('Dia do Trabalhador'); expect(holiday(at(2026, 5, 3))).toBeFalsy(); expect(holiday(at(2026, 4, 24))).toBeFalsy();
});
it('a madrugada, a manhã seguinte e a pergunta por responder', () => {
  expect(smallHours(at(2026, 12, 3, 2))).toBe(true); expect(smallHours(at(2026, 12, 3, 9))).toBe(false); expect(morning(at(2026, 12, 3, 2))).toBe(at(2026, 12, 3, 9)); expect(morning(at(2026, 12, 3, 23))).toBe(at(2026, 12, 4, 9));
  const now = at(2026, 12, 3, 15); expect(waiting('Vens no sábado? 😊', now - 2 * 864e5, now)).toBe(true); expect(waiting('Vens?', now - 36e5, now)).toBe(false); expect(waiting('Está bem', now - 2 * 864e5, now)).toBe(false); expect(waiting('Vens?', now - 30 * 864e5, now)).toBe(false);
});
