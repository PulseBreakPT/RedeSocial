import { beforeEach, describe, expect, it, vi } from 'vitest';
import { past } from './past';

const box = new Map<string, string>();
beforeEach(() => { box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) }); });
describe('pesquisas recentes', () => {
  it('a última vem primeiro, sem repetir, e só ficam oito', () => {
    for (let n = 0; n < 10; n++) past.add(`procura ${n}`); past.add('procura 5');
    expect(past.read()).toHaveLength(8); expect(past.read()[0]).toBe('procura 5'); expect(past.read().filter((x) => x === 'procura 5')).toHaveLength(1);
  });
  it('duas letras não contam, e um registo estragado não parte nada', () => { past.add('ab'); expect(past.read()).toEqual([]); box.set('largo:pesquisas', '{'); expect(past.read()).toEqual([]); });
});
