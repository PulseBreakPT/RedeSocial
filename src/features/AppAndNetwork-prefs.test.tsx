// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getPrefs, setPrefs, START } from '../lib/prefs';
import { rpc, auth } from '../api/backend';
import { AppAndNetwork } from './care-extras';

vi.mock('../api/backend', async original => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn(), auth: vi.fn() }));
vi.mock('../api/queries', async original => ({ ...await original<typeof import('../api/queries')>(), useMe: () => ({ id: 'conta-ficticia' }) }));
const KEY = 'largo:preferencias';
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '{}');
const choose = (group: string, option: string) => fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name: option }));
const open = () => render(<MemoryRouter><AppAndNetwork /></MemoryRouter>);
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([]);
  localStorage.clear(); setPrefs(START);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); });

it('avisa se poupar dados e fotografias leves se aplicarem só nesta visita e recupera a gravação', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Cheio', 'QuotaExceededError'); });
  open();
  expect(screen.queryByRole('button',{name:'Sair da revisão'})).toBeNull();
  choose('Poupar dados', 'Sempre');
  choose('Fotografias que envias', 'Mais leves');
  expect(getPrefs()).toMatchObject({ saver: 'sim', send: 'leve' });
  expect(stored()).toMatchObject({ saver: 'auto', send: 'alta' });
  expect(screen.getByRole('alert').textContent).toContain('nesta visita');
  fireEvent.click(screen.getByRole('button', { name: 'Tentar guardar novamente' }));
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(stored()).toMatchObject({ saver: 'auto', send: 'alta' });
  write.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar guardar novamente' }));
  expect(stored()).toMatchObject({ saver: 'sim', send: 'leve' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(rpc).not.toHaveBeenCalled(); expect(auth).not.toHaveBeenCalled();
});
it('não pede repetir a gravação quando as duas escolhas persistem normalmente', () => {
  open();
  expect(screen.queryByRole('button',{name:'Sair da revisão'})).toBeNull();
  choose('Poupar dados', 'Sempre'); choose('Fotografias que envias', 'Mais leves');
  expect(stored()).toMatchObject({ saver: 'sim', send: 'leve' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Tentar guardar novamente' })).toBeNull();
  expect(rpc).not.toHaveBeenCalled(); expect(auth).not.toHaveBeenCalled();
});
