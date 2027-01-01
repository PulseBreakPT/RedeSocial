import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Group, Person } from '../../core/types';
import type { Out } from '../api/backend';
import { queryClient } from '../api/queries';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
// Only isolate the feed below the challenge; the controls and query are the real ones.
vi.mock('./PostList', async real => ({ ...await real<typeof import('./PostList')>(), Posts: ({ input }: { input: { group: string; challenge: string } }) => <p>{input.group}/{input.challenge}</p> }));
const g = { id: 'grupo-ficticio', name: 'Grupo fictício', joined: true, askPost: false } as Group;
const person: Person = { id: 'pessoa-ficticia', handle: 'pessoa-ficticia', name: 'Pessoa fictícia', tone: 1, online: false, verified: false, bio: '', friendship: 'nenhum', following: false, followsMe: false, close: false };
const challenge = (id: string, title: string) => ({ id, title, about: 'Exemplo fictício', kind: 'fotografia', at: Date.now(), until: Date.now() + 86400000 * 3, over: false, group: { id: g.id, name: g.name }, by: person, n: 1, who: [person], mine: false, joined: true, canEnd: true }) as Out<'getChallenges'>[number];
const list = [challenge('primeiro', 'Primeiro desafio'), challenge('segundo', 'Segundo desafio')];
async function draw(running = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  rpc.mockImplementation(async (op) => op === 'getChallenges' ? list : []);
  const { Challenges, Running } = await import('./Challenges');
  render(<QueryClientProvider client={queryClient}><MemoryRouter>{running ? <Running /> : <Challenges g={g} />}</MemoryRouter></QueryClientProvider>);
  await screen.findByText('Segundo desafio');
}
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const open = () => { const button = screen.getAllByRole('button', { name: 'Ver participações' })[1]!; button.focus(); fireEvent.click(button); };
it('abre as participações exatas sem manter o botão redundante e conserva ações úteis', async () => {
  await draw();
  open();
  expect(screen.getByText('grupo-ficticio/segundo')).toBeTruthy();
  expect(screen.queryByText('Primeiro desafio')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ver participações' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Participar' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Terminar' })).toBeTruthy();
}, 45000);
it('ao abrir e voltar à lista recupera o foco lógico no desafio escolhido', async () => {
  await draw();
  open();
  const back = screen.getByRole('button', { name: 'Todos os desafios' });
  expect(document.activeElement).toBe(back);
  fireEvent.click(back);
  expect(screen.queryByText('grupo-ficticio/segundo')).toBeNull();
  const buttons = screen.getAllByRole('button', { name: 'Ver participações' });
  expect(buttons).toHaveLength(2);
  expect(document.activeElement).toBe(buttons[1]);
}, 45000);
it('a secção de desafios a decorrer continua a direcionar para a comunidade', async () => {
  await draw(true);
  const links = screen.getAllByRole('link', { name: 'Ver em Grupo fictício' });
  expect(links).toHaveLength(2);
  expect(links[0]!.getAttribute('href')).toBe('/grupos/grupo-ficticio?ver=desafios&desafio=primeiro');
  expect(screen.queryByRole('button', { name: 'Ver participações' })).toBeNull();
}, 45000);
