// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Data } from './Settings';
import { rpc } from '../api/backend';
import { download } from '../lib/util';

vi.mock('../api/backend', async (original) => ({ ...await original<typeof import('../api/backend')>(), rpc: vi.fn() }));
vi.mock('../lib/util', async (original) => ({ ...await original<typeof import('../lib/util')>(), download: vi.fn() }));
vi.mock('../ui/toast', () => ({ toast: vi.fn() }));
const selected = ['perfil', 'publicacoes', 'pessoas', 'atividade'];
const messages = () => screen.getByRole<HTMLInputElement>('checkbox', { name: /Mensagens Só as que tu escreveste/ });
const format = () => screen.getByRole('button', { name: 'Ficheiro completo' });
const exportButton = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Exportar/ });
function open() {
  render(<Data />);
  fireEvent.click(messages());
  fireEvent.click(format());
}
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
describe('exportação: seleção coerente durante a preparação', () => {
  it('mantém categorias e formato fixos até preparar o ficheiro escolhido', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }) as never);
    open();
    fireEvent.click(exportButton());
    expect(rpc).toHaveBeenCalledWith('exportData', { parts: selected });
    expect(screen.getAllByRole('checkbox').every(box => box.matches(':disabled'))).toBe(true);
    expect(format().matches(':disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Página para ler' }).matches(':disabled')).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('A preparar');
    expect(download).not.toHaveBeenCalled();
    await act(async () => finish({ teste: 'sintético' }));
    await waitFor(() => expect(download).toHaveBeenCalledExactlyOnceWith('lusorae-dados.json', expect.any(Blob)));
    expect(messages().checked).toBe(false);
    expect(format().getAttribute('aria-pressed')).toBe('true');
    expect(format().matches(':disabled')).toBe(false);
  });
  it('uma falha mantém a seleção, não descarrega e permite repetir', async () => {
    vi.mocked(rpc).mockRejectedValueOnce(new Error('Rede indisponível.'));
    vi.mocked(rpc).mockResolvedValueOnce({ teste: 'sintético' } as never);
    open();
    fireEvent.click(exportButton());
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível preparar');
    expect(download).not.toHaveBeenCalled();
    expect(messages().checked).toBe(false);
    expect(format().getAttribute('aria-pressed')).toBe('true');
    expect(exportButton().disabled).toBe(false);
    fireEvent.click(exportButton());
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(rpc).toHaveBeenLastCalledWith('exportData', { parts: selected });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
