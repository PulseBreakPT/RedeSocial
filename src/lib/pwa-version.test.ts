import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('../api/backend', () => ({ DEMO: false }));
vi.mock('../api/queries', () => ({ authQuery: {}, queryClient: {} }));
vi.mock('./storyDrafts', () => ({ pruneStoryDrafts: vi.fn() }));
import { check, newer } from './pwa';

const current = 'assets/index-current.js';
let script: HTMLScriptElement;
beforeEach(() => {
  vi.useFakeTimers(); newer.set(false);
  script = document.createElement('script'); script.type = 'module'; script.src = `/${current}`;
  document.head.append(script);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => {
  script.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers();
});
const response = (list: string[]) => ({ ok: true, json: async () => list });

it('não acumula pedidos de manifesto quando vários imports falham e liberta o prazo após sucesso', async () => {
  let finish!: (value: ReturnType<typeof response>) => void;
  const fetch = vi.fn(() => new Promise<ReturnType<typeof response>>(resolve => { finish = resolve; }));
  vi.stubGlobal('fetch', fetch);
  const first = check(), second = check(), third = check();
  expect(fetch).toHaveBeenCalledOnce();
  finish(response([current])); await Promise.all([first, second, third]);
  expect(newer.get()).toBe(false); expect(vi.getTimerCount()).toBe(0);
});
it('cancela uma leitura de manifesto que não termina e permite nova verificação', async () => {
  const fetch = vi.fn((_url: string, options?: RequestInit) => new Promise((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }));
  vi.stubGlobal('fetch', fetch);
  const first = check();
  await vi.advanceTimersByTimeAsync(8000);
  expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await first; expect(newer.get()).toBe(false); expect(vi.getTimerCount()).toBe(0);
  fetch.mockResolvedValueOnce(response(['assets/index-latest.js']));
  await check(); expect(newer.get()).toBe(true); expect(fetch).toHaveBeenCalledTimes(2);
});
it('cancela também o corpo do manifesto atrasado sem sinalizar atualização falsa', async () => {
  const fetch = vi.fn(async (_url: string, options?: RequestInit) => ({ ok: true, json: () => new Promise((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }) }));
  vi.stubGlobal('fetch', fetch);
  const first = check(); await vi.advanceTimersByTimeAsync(8000);
  expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await first; expect(newer.get()).toBe(false); expect(vi.getTimerCount()).toBe(0);
});
it('mantém o comportamento offline e sinaliza uma versão nova apenas com resposta válida', async () => {
  const fetch = vi.fn(async () => response(['assets/index-new.js'])); vi.stubGlobal('fetch', fetch);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false); await check(); expect(fetch).not.toHaveBeenCalled();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  await check(); expect(newer.get()).toBe(true); await check(); expect(fetch).toHaveBeenCalledOnce();
});
