// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HelpRequests } from './HelpRequests';
import { rpc } from '../api/backend';
import { toast } from '../ui/toast';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../api/queries', async (original) => ({
  ...await original<typeof import('../api/queries')>(),
  useGet: (op: string) => ({ data: op === 'getMyHelpRequests' ? [] : undefined }),
}));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));

const original = { kind: 'support', category: 'conta', title: 'Assunto inicial', body: 'Descrição inicial' };
const subject = () => screen.getByLabelText<HTMLInputElement>('Assunto');
const description = () => screen.getByLabelText<HTMLTextAreaElement>('Descrição');
const submit = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Enviar pedido' });
function open() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><HelpRequests /></MemoryRouter></QueryClientProvider>);
  fireEvent.change(subject(), { target: { value: original.title } });
  fireEvent.change(description(), { target: { value: original.body } });
  fireEvent.click(submit());
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('pedidos de apoio: rascunho durante o envio', () => {
  it('não apaga um novo rascunho ao confirmar o pedido anterior', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }) as never);
    open();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('openHelpRequest', original));
    expect(submit().disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('As alterações que fizeres agora ficam no formulário');
    fireEvent.change(description(), { target: { value: 'Descrição seguinte ainda não enviada' } });
    await act(async () => finish({ id: 'pedido-sintetico' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Pedido enviado.'));
    expect(subject().value).toBe(original.title);
    expect(description().value).toBe('Descrição seguinte ainda não enviada');
    expect(submit().disabled).toBe(false);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toBe('');
  });
  it('limpa apenas o rascunho que acabou de ser enviado sem alterações', async () => {
    vi.mocked(rpc).mockResolvedValueOnce({ id: 'pedido-sintetico' } as never);
    open();
    await waitFor(() => expect(subject().value).toBe(''));
    expect(description().value).toBe('');
    expect(submit().disabled).toBe(true);
  });
  it('quando a rede falha conserva todo o texto e permite repetir', async () => {
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Sem ligação.'));
    open();
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Sem ligação.'));
    expect(subject().value).toBe(original.title);
    expect(description().value).toBe(original.body);
    expect(submit().disabled).toBe(false);
  });
});
