// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UserRound } from 'lucide-react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { Linha, Linhas } from './Linhas';
afterEach(cleanup);
const arrows = (el: HTMLElement) => el.querySelectorAll('.lucide-chevron-right').length;
it('só há seta quando se abre outra coisa', () => {
  const run = vi.fn();
  render(<MemoryRouter><Linhas title="Conta"><Linha icon={UserRound} label="Perfil" value="@rita" to="/perfil" /><Linha label="Alcunha" run={run} opens /><Linha label="Terminar sessão" run={run} /><Linha label="Sons" on run={run} /><Linha label="Apagar a conta" danger run={run} /></Linhas></MemoryRouter>);
  expect(arrows(screen.getByRole('link', { name: /Perfil/ }))).toBe(1); expect(screen.getByRole('link', { name: /Perfil/ }).textContent).toContain('@rita');
  expect(arrows(screen.getByRole('button', { name: 'Alcunha' }))).toBe(1); expect(arrows(screen.getByRole('button', { name: 'Terminar sessão' }))).toBe(0);
  expect(arrows(screen.getByRole('switch', { name: 'Sons' }))).toBe(0); expect(arrows(screen.getByRole('button', { name: 'Apagar a conta' }))).toBe(0);
  fireEvent.click(screen.getByRole('switch', { name: 'Sons' })); expect(run).toHaveBeenLastCalledWith(false);
  expect(screen.getByRole('region', { name: 'Conta' })).toBeTruthy();
});
