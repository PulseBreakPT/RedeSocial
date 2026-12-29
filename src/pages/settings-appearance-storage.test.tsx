// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Look } from './Settings';
import { getPrefs, setPrefs, START } from '../lib/prefs';

const KEY = 'largo:preferencias';
const range = () => screen.getByRole<HTMLInputElement>('slider', { name: 'Tamanho do texto' });
const change = (size: number) => fireEvent.change(range(), { target: { value: String(size) } });
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '{}').size;
const retry = () => screen.getByRole('button', { name: 'Tentar guardar novamente' });
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  localStorage.clear();
  setPrefs(START);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe('preferências de aspeto: persistência no aparelho', () => {
  it('mantém a alteração aplicada mas avisa se o armazenamento falhar; permite guardar novamente', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Cheio', 'QuotaExceededError'); });
    render(<Look />);
    change(125);
    expect(getPrefs().size).toBe(125);
    expect(stored()).toBe(100);
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível guardar');
    fireEvent.click(retry());
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível guardar');
    write.mockRestore();
    fireEvent.click(retry());
    expect(stored()).toBe(125);
    expect(getPrefs().size).toBe(125);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('não mostra aviso quando a alteração foi guardada normalmente', () => {
    render(<Look />);
    change(135);
    expect(getPrefs().size).toBe(135);
    expect(stored()).toBe(135);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('mostra o aviso ao abrir as definições se uma alteração anterior não persistiu', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Sem armazenamento', 'SecurityError'); });
    act(() => setPrefs({ size: 115 }));
    render(<Look />);
    expect(range().value).toBe('115');
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível guardar');
    write.mockRestore();
  });
});
