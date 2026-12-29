// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '../../core/types';
import { EditProfile } from './profile-form';
import { rpc } from '../api/backend';
import { sureToShow } from './cuidado';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('./cuidado', () => ({ sureToShow: vi.fn() }));
vi.mock('./FloorPicker', () => ({ Mold: () => null }));
vi.mock('./people-extras', () => ({ HooksEditor: () => null }));
vi.mock('./CityField', () => ({ CityField: () => null }));
vi.mock('./FaceCrop', () => ({ pickFace: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));

const person = { name: 'Pessoa de teste', handle: 'pessoa.teste', bio: '', links: [], hooks: [], tone: 0, floor: 0 } as unknown as Me;
const bio = () => screen.getByLabelText<HTMLTextAreaElement>('Sobre ti');
const save = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Guardar' });
const form = () => bio().closest('form')!;
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });
function open() {
  const close = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><EditProfile me={person} onClose={close} /></QueryClientProvider>);
  fireEvent.change(bio(), { target: { value: 'Gosto de passear.' } });
  return close;
}
describe('editar perfil: guardar apenas uma versão do formulário', () => {
  it('não repete a confirmação nem o pedido enquanto o primeiro envio está pendente', async () => {
    let confirm!: (value: boolean) => void, finish!: (value: unknown) => void;
    vi.mocked(sureToShow).mockImplementation(() => new Promise(resolve => { confirm = resolve; }));
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    const close = open();
    fireEvent.submit(form());
    fireEvent.submit(form());
    expect(sureToShow).toHaveBeenCalledTimes(1);
    expect(save().disabled).toBe(true);
    expect(bio().matches(':disabled')).toBe(true);
    expect(rpc).not.toHaveBeenCalled();
    await act(async () => confirm(true));
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1));
    expect(bio().matches(':disabled')).toBe(true);
    fireEvent.submit(form());
    expect(rpc).toHaveBeenCalledTimes(1);
    await act(async () => finish(person));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  });
  it('cancelar a confirmação conserva o formulário e permite nova tentativa', async () => {
    vi.mocked(sureToShow).mockResolvedValueOnce(false);
    const close = open();
    await act(async () => fireEvent.submit(form()));
    expect(rpc).not.toHaveBeenCalled();
    expect(bio().value).toBe('Gosto de passear.');
    expect(save().disabled).toBe(false);
    expect(bio().matches(':disabled')).toBe(false);
    expect(close).not.toHaveBeenCalled();
  });
  it('falhar a gravação conserva o texto e permite corrigir e repetir', async () => {
    vi.mocked(sureToShow).mockResolvedValueOnce(true);
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Sem ligação.'));
    const close = open();
    await act(async () => fireEvent.submit(form()));
    await screen.findByRole('alert');
    expect(screen.getByRole('alert').textContent).toBe('Sem ligação.');
    expect(bio().value).toBe('Gosto de passear.');
    expect(bio().matches(':disabled')).toBe(false);
    expect(save().disabled).toBe(false);
    expect(close).not.toHaveBeenCalled();
  });
});
