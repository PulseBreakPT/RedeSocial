import { expect, it } from 'vitest';
import type { Chat } from '../../../core/types';
import { arrumar, aVista } from './canais';
const ch = (id: string, x: Partial<Chat> = {}) => ({ id, kind: 'canal', unread: 0, mentioned: false, muted: false, ...x }) as Chat;
it('arruma por categorias, com as soltas à frente, a voz solta no fim e as favoritas primeiro', () => {
  const l = [ch('v', { kind: 'voz' }), ch('xadrez', { section: 'Jogos' }), ch('geral'), ch('mesa', { section: 'Jogos', kind: 'voz' }), ch('fado', { section: 'Música' }), ch('avisos')];
  expect(arrumar(l, (k) => k === 'avisos' || k === 'mesa').map((p) => [p.name ?? p.id, p.list.map((k) => k.id)])).toEqual([['conversas', ['avisos', 'geral']], ['Jogos', ['mesa', 'xadrez']], ['Música', ['fado']], ['voz', ['v']]]);
});
it('uma categoria fechada não esconde o que tem novidades nem onde há gente', () => {
  expect([ch('a'), ch('b', { unread: 1 }), ch('c', { unread: 1, muted: true }), ch('d', { mentioned: true }), ch('e', { inRoom: [{} as never] }), ch('f')].filter((k) => aVista(k, 'f')).map((k) => k.id)).toEqual(['b', 'd', 'e', 'f']);
});
