import { describe, expect, it } from 'vitest';
import { dobrar } from './Mesa';
describe('a fila do dominó', () => {
  const line = [[6, 6], [6, 3], [3, 3], [3, 1], [1, 0]].map((t) => ({ t }));
  it('dobra sem partir peças nem perder a ordem', () => { const rows = dobrar(line, 4); expect(rows.map((r) => r.length)).toEqual([3, 2]); expect(rows.flat()).toEqual(line); });
  it('uma mesa vazia tem uma linha vazia', () => expect(dobrar([], 10)).toEqual([[]]));
});
