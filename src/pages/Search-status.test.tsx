import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc, DEMO: false }));
vi.mock('../features/people', async real => ({ ...await real<typeof import('../features/people')>(), Aside: () => null }));
vi.mock('../features/Near', () => ({ Near: () => null }));
vi.mock('../features/Subjects', () => ({ Subjects: () => null }));
const empty = { people: [], groups: [], posts: [], total: 0, photos: 0, videos: 0, tags: [], events: [] };
const slow = { timeout: 10000 };
function later<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; }
async function draw() {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('scrollTo', () => {});
  const { default: Search } = await import('./Search');
  render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/pesquisa']}><Search /></MemoryRouter></QueryClientProvider>);
  return screen.getByRole<HTMLInputElement>('searchbox', { name: 'Pesquisar ou perguntar' });
}
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
it('anuncia a pesquisa enquanto espera pelas conversas, depois o resultado sem tirar o foco', async () => {
  const chat = later<unknown[]>();
  rpc.mockImplementation(async op => op === 'search' ? empty : op === 'searchMessages' ? chat.promise : []);
  const input = await draw(); input.focus();
  const status = screen.getByRole('status'); expect(status.textContent).toBe('');
  fireEvent.change(input, { target: { value: 'nenhum teste' } });
  await waitFor(() => expect(status.textContent).toBe('A pesquisar…'), slow);
  await waitFor(() => expect(rpc.mock.calls.some(([op]) => op === 'searchMessages')).toBe(true), slow);
  expect(status.textContent).toBe('A pesquisar…');
  expect(screen.queryByText('Não encontrámos nada para “nenhum teste”')).toBeNull();
  await act(async () => chat.resolve([]));
  await waitFor(() => expect(status.textContent).toBe('Nenhum resultado encontrado.'), slow);
  expect(document.activeElement).toBe(input);
  expect(screen.getByRole('status')).toBe(status);
}, 30000);
it('anuncia resultados e separadores e não reutiliza resultados durante o debounce', async () => {
  const next = later<typeof empty>();
  rpc.mockImplementation(async (op, input) => op === 'search' ? (input.q === 'tags' ? { ...empty, tags: ['azul', 'praia'] } : next.promise) : []);
  const input = await draw(); input.focus(); const status = screen.getByRole('status');
  fireEvent.change(input, { target: { value: 'tags' } });
  await waitFor(() => expect(status.textContent).toBe('2 resultados disponíveis.'), slow);
  fireEvent.click(screen.getByRole('button', { name: /Pessoas/ }));
  expect(status.textContent).toBe('Nenhum resultado neste separador.');
  fireEvent.change(input, { target: { value: 'novo termo' } });
  expect(status.textContent).toBe('A pesquisar…');
  await act(async () => next.resolve(empty));
  await waitFor(() => expect(status.textContent).toBe('Nenhum resultado neste separador.'), slow);
  fireEvent.change(input, { target: { value: '' } });
  expect(status.textContent).toBe('');
}, 30000);
it('não confunde falha de pesquisa nas conversas com ausência de resultados', async () => {
  let fail = true;
  rpc.mockImplementation(async op => { if (op === 'searchMessages' && fail) throw new Error('Falha sintética'); return op === 'search' ? empty : []; });
  const input = await draw(); const status = screen.getByRole('status');
  fireEvent.change(input, { target: { value: 'falha teste' } });
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Falha sintética'), slow);
  expect(status.textContent).toBe('');
  expect(screen.queryByText('Não encontrámos nada para “falha teste”')).toBeNull();
  fail = false; fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await waitFor(() => expect(status.textContent).toBe('Nenhum resultado encontrado.'), slow);
  expect(screen.queryByRole('alert')).toBeNull();
}, 30000);
it('não anuncia ausência de resultados se a pesquisa principal falhar', async () => {
  let fail = true;
  rpc.mockImplementation(async op => { if (op === 'search' && fail) throw new Error('Pesquisa indisponível'); return op === 'search' ? empty : []; });
  const input = await draw(); const status = screen.getByRole('status');
  fireEvent.change(input, { target: { value: 'falha principal' } });
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Pesquisa indisponível'), slow);
  expect(status.textContent).toBe('');
  expect(screen.queryByText('Não encontrámos nada para “falha principal”')).toBeNull();
  fail = false; fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
  await waitFor(() => expect(status.textContent).toBe('Nenhum resultado encontrado.'), slow);
}, 30000);
