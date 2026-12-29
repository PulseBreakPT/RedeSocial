import { afterEach, expect, it, vi } from 'vitest';
import { pollConnection } from './connection-diagnostics';
afterEach(() => vi.useRealTimers());

it('não acumula diagnósticos lentos e apresenta indisponibilidade sem interromper a ligação', async () => {
  vi.useFakeTimers(); const result = vi.fn(); let finish!: (value: string[]) => void;
  const read = vi.fn(() => new Promise<string[]>(resolve => { finish = resolve; }));
  const stop = pollConnection(read, result);
  try {
    await vi.advanceTimersByTimeAsync(6000);
    expect(read).toHaveBeenCalledOnce(); expect(result).toHaveBeenCalledWith(null);
    finish(['antigo']); await vi.advanceTimersByTimeAsync(0);
    expect(result).not.toHaveBeenCalledWith(['antigo']);
    read.mockResolvedValueOnce(['atual']); await vi.advanceTimersByTimeAsync(2000);
    expect(result).toHaveBeenLastCalledWith(['atual']);
  } finally { stop(); }
  expect(vi.getTimerCount()).toBe(0);
});
it('ignora respostas de uma medição que já foi encerrada', async () => {
  vi.useFakeTimers(); const result = vi.fn(); let finish!: (value: string[]) => void;
  const read = vi.fn(() => new Promise<string[]>(resolve => { finish = resolve; }));
  const stop = pollConnection(read, result); stop(); finish(['antecipado']);
  await vi.advanceTimersByTimeAsync(10000);
  expect(result).not.toHaveBeenCalled(); expect(read).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(0);
});
it('mantém medições regulares quando a leitura está disponível', async () => {
  vi.useFakeTimers(); const result = vi.fn(), read = vi.fn(async () => ['atual']);
  const stop = pollConnection(read, result);
  try { await vi.advanceTimersByTimeAsync(4000); expect(read).toHaveBeenCalledTimes(3); expect(result).toHaveBeenLastCalledWith(['atual']); }
  finally { stop(); }
});
it('trata uma rejeição e recupera na medição seguinte', async () => {
  vi.useFakeTimers(); const result = vi.fn(), read = vi.fn(async () => ['atual']);
  read.mockRejectedValueOnce(new Error('stats indisponíveis'));
  const stop = pollConnection(read, result);
  try { await vi.advanceTimersByTimeAsync(0); expect(result).toHaveBeenLastCalledWith(null);
    await vi.advanceTimersByTimeAsync(2000); expect(result).toHaveBeenLastCalledWith(['atual']); }
  finally { stop(); }
  expect(vi.getTimerCount()).toBe(0);
});
