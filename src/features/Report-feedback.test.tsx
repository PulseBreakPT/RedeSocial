import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { queryClient } from '../api/queries';
import { closeAll, ModalHost } from '../ui/modal';
import { openReport } from './Report';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));

afterEach(() => { cleanup(); closeAll(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const setup = async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  render(<QueryClientProvider client={queryClient}><MemoryRouter><button onClick={() => openReport('publicacao', 'sintetica')}>Denunciar publicação</button><ModalHost /></MemoryRouter></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Denunciar publicação' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Bullying ou assédio' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'O que aconteceu (opcional)' }), { target: { value: 'Relato fictício de teste' } });
};
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Enviar denúncia' }));

it('anuncia o envio e protege o motivo e o relato até à aceitação pelo servidor', async () => {
  let complete!: () => void;
  rpc.mockImplementation(() => new Promise<void>(resolve => { complete = resolve; }));
  await setup(); send();
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('report', { what: 'publicacao', target: 'sintetica', reason: 'assedio', note: 'Relato fictício de teste' }));
  const dialog = screen.getByRole('dialog', { name: 'Bullying ou assédio' });
  expect(within(dialog).getByRole('status').textContent).toContain('A enviar');
  expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Outro motivo' }).disabled).toBe(true);
  expect(within(dialog).getByRole<HTMLTextAreaElement>('textbox').disabled).toBe(true);
  expect(screen.queryByRole('dialog', { name: 'Denúncia recebida' })).toBeNull();
  complete();
  const result = await screen.findByRole('dialog', { name: 'Denúncia recebida' });
  expect(within(result).getByRole('status').textContent).toContain('Uma pessoa vai analisar');
  expect(within(result).getByRole('button', { name: 'Com quem falar' })).toBeTruthy();
  expect(rpc.mock.calls.filter(([name]) => name === 'report')).toHaveLength(1);
});

it('mostra o erro dentro do formulário, conserva o relato e permite repetir apenas após a falha', async () => {
  rpc.mockRejectedValueOnce(new Error('Falha de ligação no teste. Tenta novamente.')).mockResolvedValueOnce(undefined);
  await setup(); send();
  const dialog = await screen.findByRole('dialog', { name: 'Bullying ou assédio' });
  const error = await within(dialog).findByRole('alert');
  expect(error.textContent).toContain('Falha de ligação no teste');
  expect(within(dialog).getByRole<HTMLTextAreaElement>('textbox').value).toBe('Relato fictício de teste');
  expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Outro motivo' }).disabled).toBe(false);
  expect(screen.queryByRole('dialog', { name: 'Denúncia recebida' })).toBeNull();
  send();
  await screen.findByRole('dialog', { name: 'Denúncia recebida' });
  expect(rpc.mock.calls.filter(([name]) => name === 'report')).toHaveLength(2);
});
