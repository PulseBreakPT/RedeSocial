import { describe, expect, it } from 'vitest';
import { ageOn, apart, clashes, closest, running } from './sense';

const H = 36e5, e = (id: string, at: number, x: object = {}) => ({ id, at, cancelled: false, mine: 'vou', ...x });
describe('contas pequenas', () => {
  it('sugere a página mais parecida, e só se for parecida', () => {
    const known = ['amigos', 'eventos', 'mensagens', 'definicoes', 'videos'];
    expect(apart('amigos', 'amigas')).toBe(1); expect(closest('/amigo', known)).toBe('amigos'); expect(closest('/Definições/conta', known)).toBe('definicoes'); expect(closest('/mensages', known)).toBe('mensagens');
    expect(closest('/xpto', known)).toBeUndefined(); expect(closest('/', known)).toBeUndefined(); expect(closest('/%E0%A4%A', known)).toBeUndefined();
  });
  it('dá pelos encontros à mesma hora', () => {
    const jantar = e('a', 10 * H, { mine: 'nada' }), others = [e('a', 10 * H), e('b', 11 * H), e('c', 12 * H), e('d', 11 * H, { mine: 'nao' }), e('e', 11 * H, { cancelled: true }), e('f', 6 * H, { until: 10.5 * H }), e('g', 11 * H, { days: [] })];
    expect(clashes(jantar, others).map((x) => x.id)).toEqual(['b', 'f']); expect(clashes({ ...jantar, days: [] }, others)).toEqual([]); expect(running(jantar, 11 * H)).toBe(true); expect(running(jantar, 12 * H)).toBe(false); expect(running(jantar, 9 * H)).toBe(false);
  });
  it('conta os anos ao dia', () => { const now = new Date(2026, 11, 25); expect(ageOn('2013-12-25', now)).toBe(13); expect(ageOn('2013-12-26', now)).toBe(12); expect(ageOn('', now)).toBeUndefined(); });
});
