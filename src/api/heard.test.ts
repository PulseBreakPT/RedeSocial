// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { heard, presence, q, queryClient } from './queries';

const ver = (v: 'hidden' | 'visible') => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, pausa = () => new Promise((k) => setTimeout(k, 15));
const velho = (op: 'getPeople' | 'getChats' | 'getBirthdays' | 'suggestPeople' | 'getNotices') => queryClient.getQueryState(q(op).queryKey)?.isInvalidated;
beforeEach(() => { queryClient.clear(); ver('visible'); for (const op of ['getPeople', 'getChats', 'getBirthdays', 'suggestPeople', 'getNotices'] as const) queryClient.setQueryData(q(op).queryKey, [] as never); vi.restoreAllMocks(); });

describe('o que os outros fazem só refresca o que muda', () => {
  it('quem entra ou sai muda a bolinha, e não os aniversários nem as sugestões', async () => { presence(); await pausa(); expect([velho('getPeople'), velho('getChats')]).toEqual([true, true]); expect([velho('getBirthdays'), velho('suggestPeople'), velho('getNotices')]).toEqual([false, false, false]); });
  it('com o site à vista, atualiza logo', async () => { heard('people'); await pausa(); expect(velho('suggestPeople')).toBe(true); });
  it('fora da vista, os avisos e as mensagens chegam logo e o resto quando se volta', async () => {
    ver('hidden'); heard('people', 'notices', 'chats'); await pausa(); expect([velho('getNotices'), velho('getChats'), velho('getPeople')]).toEqual([true, true, false]);
    ver('visible'); await pausa(); expect([velho('getPeople'), velho('getBirthdays')]).toEqual([true, true]);
  });
});
