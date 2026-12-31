import { expect, it } from 'vitest';
import type { Message, Reaction } from '../../../core/types';
import { podeProcurar } from './estado';
import { comVontade, trechos } from './texto';

const onde = (texto: string, q: string) => trechos(texto, q).map(([a, b]) => texto.slice(a, b));
it('encontra as palavras sem ligar a acentos nem a maiúsculas, nas posições do texto original', () => {
  expect(onde('Amanhã há PÃO e pao', 'pão')).toEqual(['PÃO', 'pao']);
  expect(onde('Isso não e não', 'nao')).toEqual(['não', 'não']);
  // O mesmo «ã» escrito em dois sinais: o til vai com a letra.
  expect(onde('a\u0303 b', 'a')).toEqual(['a\u0303']);
  expect(onde('🙂 olá 🙂 olá', 'ola')).toEqual(['olá', 'olá']);
  expect(trechos('nada disto', '   ')).toEqual([]); expect(trechos('nada disto', 'xis')).toEqual([]);
});
it('mostra a reação logo, com uma só por pessoa', () => {
  const [a, b] = ['gosto', 'riso'] as unknown as [Reaction, Reaction], l = [{ kind: a, n: 2, mine: true }, { kind: b, n: 1, mine: false }] as Message['reactions'];
  expect(comVontade(l, b)).toEqual([{ kind: a, n: 1, mine: false }, { kind: b, n: 2, mine: true }]);
  expect(comVontade(l, undefined)).toEqual([{ kind: a, n: 1, mine: false }, { kind: b, n: 1, mine: false }]);
  expect(comVontade(l, a)).toEqual(l); expect(comVontade([{ kind: a, n: 1, mine: true }] as Message['reactions'], undefined)).toEqual([]);
  expect(comVontade([], b)).toEqual([{ kind: b, n: 1, mine: true }]);
});
it('nunca procura numa conversa secreta', () => { expect(podeProcurar({ secret: true })).toBe(false); expect(podeProcurar({ secret: false })).toBe(true); });
