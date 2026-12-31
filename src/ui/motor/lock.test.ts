import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { notifyManager } from '@tanstack/react-query';
import { hold, watchTurns } from './lock';

let done: () => void; const turn = () => ({ finished: new Promise<undefined>((r) => { done = () => r(undefined); }) });
const news = vi.fn(), arrive = () => notifyManager.schedule(news);
beforeEach(() => { vi.useFakeTimers(); news.mockClear(); document.startViewTransition ??= (() => turn()) as never; watchTurns(); });
afterEach(() => { vi.runAllTimers(); vi.useRealTimers(); });

it('sem mudança de página, a resposta do servidor entra logo', () => { arrive(); vi.advanceTimersByTime(1); expect(news).toHaveBeenCalledTimes(1); });
it('com a página a andar, a resposta espera que ela chegue', async () => {
  hold(turn()); arrive(); vi.advanceTimersByTime(200); expect(news).not.toHaveBeenCalled();
  done(); await vi.advanceTimersByTimeAsync(1); expect(news).toHaveBeenCalledTimes(1);
});
it('nunca espera mais do que a paciência, mesmo que a mudança não acabe', () => { hold(turn()); arrive(); vi.advanceTimersByTime(299); expect(news).not.toHaveBeenCalled(); vi.advanceTimersByTime(2); expect(news).toHaveBeenCalledTimes(1); });
it('uma resposta que já vinha a caminho também espera', () => { arrive(); hold(turn()); vi.advanceTimersByTime(200); expect(news).not.toHaveBeenCalled(); vi.advanceTimersByTime(101); expect(news).toHaveBeenCalledTimes(1); });
it('duas mudanças seguidas não deixam nada para trás', () => { hold(turn()); arrive(); vi.advanceTimersByTime(150); hold(turn()); arrive(); vi.advanceTimersByTime(200); expect(news).toHaveBeenCalledTimes(2); });
