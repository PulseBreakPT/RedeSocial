import { beforeEach, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('./backend', async (real) => ({ ...(await real<object>()), rpc }));
import { q, queryClient } from './queries';

const fail = (code: string) => Object.assign(new Error('x'), { code });
beforeEach(() => { queryClient.clear(); rpc.mockReset(); });
it.each(['nada', 'proibido'])('uma publicação fechada sai da memória do aparelho (%s)', async (code) => {
  const of = q('getPost', { id: 'p' }); rpc.mockResolvedValueOnce({ id: 'p', text: 'segredo' }); await queryClient.fetchQuery(of); expect(queryClient.getQueryData(of.queryKey)).toBeTruthy();
  rpc.mockRejectedValue(fail(code)); await queryClient.fetchQuery({ ...of, staleTime: 0 }).catch(() => {});
  expect(JSON.stringify(queryClient.getQueryCache().getAll().map((k) => k.state.data ?? null))).not.toContain('segredo'); expect(queryClient.getQueryState(of.queryKey)?.status).toBe('error');
});
it('uma falha de rede não esconde o que se estava a ler', async () => {
  const of = q('getPost', { id: 'p' }); rpc.mockResolvedValueOnce({ id: 'p', text: 'continua' }); await queryClient.fetchQuery(of);
  rpc.mockRejectedValue(fail('invalido')); await queryClient.fetchQuery({ ...of, staleTime: 0 }).catch(() => {}); expect(queryClient.getQueryData(of.queryKey)).toMatchObject({ text: 'continua' });
});
