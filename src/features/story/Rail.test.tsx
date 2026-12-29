import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Person } from '../../../core/types';

const { chat, create } = vi.hoisted(() => ({ chat: vi.fn(), create: vi.fn() }));
vi.mock('../../api/queries', () => ({ useMe: () => ({ id: 'eu' }), useGet: () => ({ data: [] }) }));
vi.mock('../people', () => ({ useOpenChat: () => chat }));
vi.mock('../Stories', () => ({ openStoryMaker: create }));
vi.mock('../Weather', () => ({ WeatherNow: () => null }));
vi.mock('./Cover', () => ({ Window: () => null }));
vi.mock('../../ui/gesture', () => ({ tiltRail: () => undefined }));
vi.mock('../../ui/controls', () => ({ Avatar: () => null, Icon: () => null, IconButton: () => null }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('só abre uma conversa ao escolher o amigo e volta às histórias quando sai o último contacto', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const { Stories } = await import('./Rail');
  const here = [{ id: 'amiga', name: 'Rita Silva', online: true }] as Person[];
  const { rerender } = render(<Stories here={here} />);
  const button = (name: string) => screen.getByRole('button', { name });
  expect(button('Histórias').getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(button('Online 1'));
  expect(chat).not.toHaveBeenCalled();
  fireEvent.click(button('Falar com Rita Silva'));
  expect(chat.mock.calls).toEqual([['amiga']]);
  fireEvent.click(button('Histórias'));
  fireEvent.click(button('Criar história'));
  expect(create).toHaveBeenCalledOnce();
  fireEvent.click(button('Online 1'));
  rerender(<Stories here={[]} />);
  expect(screen.queryByRole('button', { name: /Online|Falar com/ })).toBeNull();
  expect(button('Criar história')).toBeTruthy();
  rerender(<Stories here={here} />);
  expect(button('Histórias').getAttribute('aria-pressed')).toBe('true');
});
