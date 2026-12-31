import { expect, it } from 'vitest';
import type { Chat, Message, Reaction } from '../../../core/types';
import { quando, tipoDe } from '../chat-lib';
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
it('diz as horas de relance: minutos, hora de hoje, ontem, dia da semana e data', () => {
  const agora = new Date(2026, 5, 17, 15, 0).getTime(), h = 36e5;
  expect(quando(agora - 12 * 6e4, agora)).toBe('há 12 min'); expect(quando(agora - 3 * h, agora)).toBe('12:00');
  expect(quando(agora - 20 * h, agora)).toBe('Ontem'); expect(quando(agora - 72 * h, agora)).toMatch(/^dom/); expect(quando(agora - 30 * 24 * h, agora)).toMatch(/18/);
});
it('não desenha o que está numa mensagem cifrada, apagada ou do sistema', () => {
  const de = (x: object) => tipoDe({ last: { kind: 'texto', media: [], ...x } } as unknown as Chat), foto = [{ id: 'f', kind: 'foto' }];
  expect(de({ media: foto })).toBe('foto'); expect(de({ kind: 'voz', media: [{ id: 'v', kind: 'audio' }] })).toBe('voz'); expect(de({ once: true, media: foto })).toBe('uma');
  for (const x of [{ kind: 'cifrada' }, { deleted: true }, { kind: 'sistema' }]) expect(de({ media: foto, ...x })).toBeUndefined();
  expect(de({})).toBeUndefined();
});
it('nunca procura numa conversa secreta', () => { expect(podeProcurar({ secret: true })).toBe(false); expect(podeProcurar({ secret: false })).toBe(true); });
