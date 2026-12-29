import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ error: null as unknown, renew: vi.fn(() => true) }));
vi.mock('react-router', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-router')>(),
  useRouteError: () => mocks.error,
}));
vi.mock('../lib/renew', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/renew')>(),
  renew: mocks.renew,
}));
import { Crash } from './Splash';

beforeEach(() => {
  vi.stubEnv('DEV', false);
  mocks.renew.mockReset().mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

it('uma rota com import falhado não recarrega automaticamente, nem em StrictMode', () => {
  mocks.error = new Error('Failed to fetch dynamically imported module: synthetic');
  render(<StrictMode><Crash /></StrictMode>);
  expect(mocks.renew).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Recarregar página' })).toBeTruthy();
  expect(screen.getByText(/O que ainda não foi guardado pode perder-se/)).toBeTruthy();
});

it('uma falha genérica mantém a recuperação manual e não promete preservar dados não gravados', () => {
  mocks.error = new Error('synthetic route failure');
  mocks.renew.mockReturnValue(false);
  render(<Crash />);
  expect(mocks.renew).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Tentar outra vez' })).toBeTruthy();
  expect(screen.getByText(/O que ainda não foi guardado pode perder-se/)).toBeTruthy();
});
