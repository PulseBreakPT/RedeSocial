import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Out } from '../api/backend';
import { queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
const e = { id: 'encontro-ficticio', end: Date.now() + 86400000, cancelled: false, bring: [{ id: 'objeto-ficticio', what: 'Água', mine: false, taken: false, canDrop: false }] } as Out<'getEvent'>;
const calls = () => rpc.mock.calls.filter(([op]) => op === 'bring');
async function draw() {
  const { Bring } = await import('./Meet');
  render(<QueryClientProvider client={queryClient}><MemoryRouter><Bring e={e} inside /></MemoryRouter></QueryClientProvider>);
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Juntar à lista' });
}
const type = (input: HTMLInputElement, value: string) => fireEvent.change(input, { target: { value } });
const pending = () => { let resolve!: (value: undefined) => void; let reject!: (error: Error) => void; const promise = new Promise<undefined>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); });
it('uma resposta tardia não apaga o próximo objeto que a pessoa já escreveu', async () => {
  const request = pending();
  rpc.mockReturnValueOnce(request.promise);
  const input = await draw();
  type(input, 'Pão');
  fireEvent.submit(input.form!);
  await waitFor(() => expect(calls()).toEqual([['bring', { id: e.id, what: 'Pão' }]]));
  type(input, 'Fruta');
  await act(async () => { request.resolve(undefined); await request.promise; });
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Juntar' }).disabled).toBe(false));
  expect(input.value).toBe('Fruta');
}, 45000);
it('repetir a submissão enquanto está a enviar não dispara uma segunda escrita', async () => {
  const request = pending();
  rpc.mockReturnValue(request.promise);
  const input = await draw();
  type(input, 'Pão');
  fireEvent.submit(input.form!);
  fireEvent.submit(input.form!);
  await waitFor(() => expect(calls()).toHaveLength(1));
  await act(async () => { request.resolve(undefined); await request.promise; });
  await waitFor(() => expect(input.value).toBe(''));
  expect(calls()).toEqual([['bring', { id: e.id, what: 'Pão' }]]);
}, 45000);
it('uma ação num objeto existente não substitui a confirmação da adição em curso', async () => {
  const request = pending();
  rpc.mockReturnValueOnce(request.promise).mockResolvedValueOnce(undefined);
  const input = await draw();
  type(input, 'Pão');
  fireEvent.submit(input.form!);
  await waitFor(() => expect(calls()).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Levo eu' }));
  await waitFor(() => expect(calls()).toHaveLength(2));
  await act(async () => { request.resolve(undefined); await request.promise; });
  await waitFor(() => expect(input.value).toBe(''));
  expect(calls()).toEqual([['bring', { id: e.id, what: 'Pão' }], ['bring', { id: e.id, item: 'objeto-ficticio', on: true }]]);
}, 45000);
it('uma falha mantém o texto e permite uma nova tentativa explícita', async () => {
  const request = pending();
  rpc.mockReturnValueOnce(request.promise).mockResolvedValueOnce(undefined);
  const input = await draw();
  type(input, 'Pão');
  fireEvent.submit(input.form!);
  await waitFor(() => expect(calls()).toHaveLength(1));
  await act(async () => { request.reject(new Error('Rede interrompida.')); await request.promise.catch(() => {}); });
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Juntar' }).disabled).toBe(false));
  expect(input.value).toBe('Pão');
  fireEvent.submit(input.form!);
  await waitFor(() => expect(input.value).toBe(''));
  expect(calls()).toEqual([['bring', { id: e.id, what: 'Pão' }], ['bring', { id: e.id, what: 'Pão' }]]);
}, 45000);
