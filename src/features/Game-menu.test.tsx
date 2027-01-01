import { expect, it, vi } from 'vitest';
import { fire } from '../api/queries';
import type { Item } from '../ui/Menu';
import { gameItems } from './Game';
import { lookItems } from './people-extras';

vi.mock('../api/queries', async (original) => ({ ...(await original<object>()), fire: vi.fn() }));
it('os jogos são linhas do menu: escolher começa logo, e a forca pede primeiro a palavra', () => {
  const list = gameItems('conversa') as Item[]; expect(list.length).toBeGreaterThan(2); expect(list.every((k) => k.icon && k.note)).toBe(true);
  list.forEach((k) => k.run!()); expect(fire).toHaveBeenCalledTimes(list.length - 1); expect(vi.mocked(fire).mock.calls.every(([op, i]) => op === 'startGame' && (i as { kind: string }).kind !== 'forca')).toBe(true);
});
it('ver o perfil como quem não te conhece é uma linha do menu', () => { const go = vi.fn(); (lookItems(go)[0] as Item).run!(); expect(go).toHaveBeenCalledWith('publico'); });
