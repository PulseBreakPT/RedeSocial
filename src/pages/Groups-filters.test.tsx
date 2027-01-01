import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Group } from '../../core/types';
import { q, queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('../layout/Page', async real => ({ ...await real<typeof import('../layout/Page')>(), Page: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../features/people', async real => ({ ...await real<typeof import('../features/people')>(), Aside: () => null }));
vi.mock('../features/Challenges', () => ({ Running: () => null }));
vi.mock('../features/social', async real => ({ ...await real<typeof import('../features/social')>(), FaceRail: () => null }));
const group = (id: string, topic: string): Group => ({ id, name: 'Clube ' + id, about: 'Exemplo fictício', topic, tone: 0, privacy: 'publico', members: 2, joined: false, state: 'fora', rules: [], askJoin: false, askPost: false, roles: [], friends: [], pending: 0, canSee: true });
const groups = [group('A', 'Desporto'), group('B', 'Cultura'), group('C', 'Cultura'), group('D', 'Cultura')];
async function draw() {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  rpc.mockImplementation(async (op) => op === 'getGroups' ? groups : []);
  const { default: Groups } = await import('./Groups');
  render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/grupos?ver=descobrir']}><Groups /></MemoryRouter></QueryClientProvider>);
  await screen.findAllByText('Clube A', {}, { timeout: 10000 });
}
async function pick(label: string, value: string) {
  fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }));
  fireEvent.click(screen.getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: value, hidden: true }, { timeout: 10000 }));
}
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
it('explica a ausência de resultados filtrados e permite limpar apenas os filtros', async () => {
  await draw();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Clube A' } });
  await pick('Privacidade', 'Privadas');
  expect(screen.getByRole('status').textContent).toContain('Não há comunidades com estes filtros');
  expect(screen.queryByText('Já conheces todas')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('Clube A');
  await screen.findAllByText('Clube A', {}, { timeout: 10000 });
  expect(screen.queryAllByText('Clube B').length).toBe(0);
}, 45000);
it('mantém o filtro de assunto visível e recuperável mesmo após encolher a lista', async () => {
  await draw();
  const topic = () => screen.getByRole('button', { name: /^Desporto/ });
  fireEvent.click(topic());
  expect(screen.queryAllByText('Clube B').length).toBe(0);
  await act(async () => { queryClient.setQueryData(q('getGroups').queryKey, [groups[1]]); });
  await waitFor(() => expect(screen.queryAllByText('Clube A').length).toBe(0));
  expect(topic().getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('status').textContent).toContain('Não há comunidades com estes filtros');
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  await screen.findAllByText('Clube B');
}, 45000);
it('não altera a mensagem normal quando a lista sem filtros está vazia', async () => {
  await draw();
  await act(async () => { queryClient.setQueryData(q('getGroups').queryKey, []); });
  await screen.findByText('Já conheces todas');
  expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull();
}, 45000);
it('em Descobrir, cada sugestão aparece debaixo da razão que a trouxe, e nenhuma se perde', async () => {
  await draw();
  await act(async () => { queryClient.setQueryData(q('getGroups').queryKey, [{ ...groups[0]!, why: 'amigos' }, { ...groups[1]!, why: 'cidade' }, { ...groups[2]!, why: 'novo' }, groups[3]!]); });
  const part = async (name: string) => (await screen.findByRole('heading', { name })).closest('section')!.textContent;
  expect(await part('Onde tens amigos')).toContain('Clube A'); expect(await part('Perto de ti')).toContain('Clube B');
  expect(await part('Para descobrires')).toMatch(/Clube C[\s\S]*Clube D/); expect(screen.queryByRole('heading', { name: 'A teu gosto' })).toBeNull();
}, 45000);
