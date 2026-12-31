import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { queryClient } from '../../api/queries';
import { Caso, Decide, medidas, prazo, travao, type Case } from './Caso';
const { rpc, me } = vi.hoisted(() => ({ rpc: vi.fn(), me: { id: 'equipa', role: 'moderador' } }));
vi.mock('../../api/backend', async real => ({ ...await real<typeof import('../../api/backend')>(), rpc }));
vi.mock('../../api/queries', async real => ({ ...await real<typeof import('../../api/queries')>(), useMe: () => me }));
const who = (id: string) => ({ id, name: 'Fictícia ' + id, handle: id, tone: 0 }) as unknown as Case['owner'];
const c = (over: Partial<Case> = {}) => ({ id: 'caso-1', what: 'publicacao', reason: 'spam', owner: who('autora'), by: who('denunciante'), note: 'Repete isto todos os dias.', proof: 'Texto denunciado', at: Date.now(), due: Date.now() + 36e5, weight: 10, history: 0, related: [], log: [], phase: 'triagem', state: 'aberta', ...over }) as unknown as Case;
const draw = (x: React.ReactNode) => render(<QueryClientProvider client={queryClient}><MemoryRouter>{x}</MemoryRouter></QueryClientProvider>);
beforeEach(() => { rpc.mockResolvedValue(undefined); me.role = 'moderador'; HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; });
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); });
it('a decisão só sai com explicação, e quem decide lê antes o que a pessoa vai ler', async () => {
  draw(<Decide r={c()} start="remover" onClose={() => {}} />);
  const yes = screen.getByRole<HTMLButtonElement>('button', { name: 'Confirmar', hidden: true }); expect(yes.disabled).toBe(true);
  expect(screen.getByText('O que Fictícia autora vai ler, e de que pode recorrer')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Parece uma burla/, hidden: true })); expect(yes.disabled).toBe(false);
  // Outra medida leva a frase pronta que já não lhe serve; o que foi escrito à mão fica.
  fireEvent.click(screen.getByRole('radio', { name: /^Avisar/, hidden: true })); expect(yes.disabled).toBe(true);
  fireEvent.change(screen.getByRole('textbox', { hidden: true }), { target: { value: 'Explicação escrita à mão' } }); fireEvent.click(screen.getByRole('radio', { name: /^Suspender 7/, hidden: true })); fireEvent.click(yes);
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('decide', { id: 'caso-1', do: 'suspender7', why: 'Explicação escrita à mão' }));
});
it('cada caso só mostra as medidas que lhe servem', () => {
  const names = (what: Case['what'], admin = false) => medidas(what, admin).map(([k]) => k);
  expect(names('pessoa')).toEqual(['nada', 'avisar', 'suspender7', 'suspender30']); expect(names('mensagem')).not.toContain('sensivel');
  expect(names('publicacao')).toContain('sensivel'); expect(names('publicacao', true)).toContain('encerrar'); expect(names('publicacao')).not.toContain('encerrar');
});
it('quem não pode decidir vê porquê, em vez de um botão apagado', () => {
  expect(travao(c({ owner: who('equipa') }), { ...me, role: 'admin' })).toContain('Fazes parte'); expect(travao(c({ by: who('equipa') }), me)).toContain('Fazes parte');
  expect(travao(c({ up: true }), me)).toBe('Está com a administração.'); expect(travao(c({ up: true }), { ...me, role: 'admin' })).toBe('');
  expect(travao(c({ on: who('colega') }), me)).toBe('Está com Fictícia colega.'); expect(travao(c({ on: who('equipa') }), me)).toBe('');
  draw(<Caso r={c({ on: who('colega') })} open menu={null} />); expect(screen.queryByRole('button', { name: 'Decidir' })).toBeNull(); expect(screen.getByText('Está com Fictícia colega.')).toBeTruthy();
});
it('o prazo diz-se em tempo, não em data', () => {
  const now = Date.now(); expect(prazo(now + 90 * 6e4, now)).toBe('Faltam 1 h 30 min'); expect(prazo(now - 3 * 864e5, now)).toBe('Prazo passou há 3 dias');
});
