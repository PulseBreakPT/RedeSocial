import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { closeAll, ModalHost } from '../ui/modal';
import { importIcs } from './Calendar';

const { rpc, pick, touch } = vi.hoisted(() => ({ rpc: vi.fn(), pick: vi.fn(), touch: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('../api/queries', async real => ({ ...await real<typeof import('../api/queries')>(), touch }));
vi.mock('../lib/media', async real => ({ ...await real<typeof import('../lib/media')>(), pick }));

const source = ['BEGIN:VCALENDAR', 'VERSION:2.0',
  ...['Primeiro encontro', 'Segundo encontro', 'Terceiro encontro'].flatMap((name, i) => ['BEGIN:VEVENT', 'DTSTART:2099010' + (i + 1) + 'T120000Z', 'SUMMARY:' + name, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
const setup = async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  pick.mockResolvedValue([{ size: source.length, text: async () => source }]);
  render(<ModalHost />);
  await act(async () => { await importIcs(); });
  return screen.findByRole('dialog', { name: 'Trazer do calendário' });
};
afterEach(() => { cleanup(); closeAll(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const names = () => rpc.mock.calls.map(([, data]) => data.name);

it('conserva os restantes após falha parcial e não volta a importar o que o servidor confirmou', async () => {
  rpc.mockResolvedValueOnce({ id: 'um' }).mockRejectedValueOnce(new Error('Ligação interrompida.')).mockResolvedValueOnce({ id: 'dois' }).mockResolvedValueOnce({ id: 'tres' });
  const dialog = await setup();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Trazer 3' }));
  await waitFor(() => expect(names()).toEqual(['Primeiro encontro', 'Segundo encontro']));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Ligação interrompida.');
  expect(alert.textContent).toContain('Segundo encontro');
  const first = within(dialog).getByRole<HTMLInputElement>('checkbox', { name: /Primeiro encontro/ });
  expect(first.checked).toBe(true);
  expect(first.matches(':disabled')).toBe(true);
  expect(within(dialog).getByRole('status').textContent).toContain('1 encontro');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Trazer 2' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Trazer do calendário' })).toBeNull());
  expect(names()).toEqual(['Primeiro encontro', 'Segundo encontro', 'Segundo encontro', 'Terceiro encontro']);
  expect(touch).toHaveBeenCalledWith('events');
});

it('não deixa alterar a seleção durante uma operação pendente', async () => {
  let complete!: (result: { id: string }) => void;
  rpc.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; })).mockResolvedValue({ id: 'sintetico' });
  const dialog = await setup();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Trazer 3' }));
  expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'A trazer…' }).disabled).toBe(true);
  expect(within(dialog).getAllByRole('checkbox').every(el => el.matches(':disabled'))).toBe(true);
  expect(within(dialog).getByRole('status').textContent).toContain('A importar');
  expect(names()).toEqual(['Primeiro encontro']);
  complete({ id: 'um' });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Trazer do calendário' })).toBeNull());
  expect(names()).toEqual(['Primeiro encontro', 'Segundo encontro', 'Terceiro encontro']);
});

it('fechar durante o envio não inicia os restantes encontros sem o utilizador ver', async () => {
  let complete!: (result: { id: string }) => void;
  rpc.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; })).mockResolvedValue({ id: 'sintetico' });
  const dialog = await setup();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Trazer 3' }));
  act(() => closeAll());
  await act(async () => { complete({ id: 'um' }); });
  expect(names()).toEqual(['Primeiro encontro']);
  expect(touch).toHaveBeenCalledWith('events');
});
