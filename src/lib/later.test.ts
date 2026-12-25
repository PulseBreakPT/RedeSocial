import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { queryClient } from '../api/queries';
import { hidePost, later } from './later';

const post = (id: string) => ({ id, commentCount: 0, counts: {} }), list = () => (queryClient.getQueryData(['posts', 'getFeed']) as { id: string }[]).map((p) => p.id);
beforeEach(() => vi.useFakeTimers()); afterEach(() => { vi.useRealTimers(); queryClient.clear(); });
it('só se faz a sério ao fim de seis segundos, uma vez, e já ao sair da página', () => {
  const a = vi.fn(), b = vi.fn(); later('Um', a, () => {}); vi.advanceTimersByTime(5900); expect(a).not.toHaveBeenCalled(); vi.advanceTimersByTime(200); expect(a).toHaveBeenCalledTimes(1);
  later('Dois', b, () => {}); dispatchEvent(new Event('pagehide')); vi.advanceTimersByTime(9000); expect(b).toHaveBeenCalledTimes(1); expect(a).toHaveBeenCalledTimes(1);
});
it('a publicação sai das listas, não volta com uma atualização, e voltar atrás põe-na no mesmo sítio', async () => {
  queryClient.setQueryData(['posts', 'getFeed'], ['a', 'b', 'c'].map(post)); const back = hidePost('b'); expect(list()).toEqual(['a', 'c']);
  await queryClient.fetchQuery({ queryKey: ['posts', 'getFeed'], queryFn: () => Promise.resolve(['d', 'a', 'b', 'c'].map(post)), staleTime: 0 }); await Promise.resolve(); expect(list()).toEqual(['d', 'a', 'c']);
  back(); expect(list()).toEqual(['a', 'b', 'c']);
});
