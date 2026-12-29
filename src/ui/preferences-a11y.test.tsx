// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Select, Switch } from './kit';

afterEach(cleanup);
const options: [string, string][] = [['off', 'Desligado'], ['on', 'Ligado']];

describe('preferências: nomes e descrições dos controlos', () => {
  it('associa a explicação ao interruptor sem alterar o seu nome acessível', () => {
    const change = vi.fn();
    render(<Switch label="Avisar quando chamam @todos" hint="Mesmo nas conversas silenciadas." checked={false} onChange={change} />);
    const control = screen.getByRole('switch', { name: 'Avisar quando chamam @todos', description: 'Mesmo nas conversas silenciadas.' });
    expect((control as HTMLInputElement).checked).toBe(false);
    fireEvent.click(control);
    expect(change).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('expõe a instrução de privacidade da lista de escolha aos leitores de ecrã', () => {
    render(<Select label="Ver o dia em que fazes anos" hint="Só o dia e o mês. A idade fica contigo." value="off" options={options} onChange={vi.fn()} />);
    const control = screen.getByRole('combobox', { name: 'Ver o dia em que fazes anos', description: 'Só o dia e o mês. A idade fica contigo.' });
    expect(control.textContent).toContain('Desligado');
  });

  it('atribui descrições independentes mesmo quando os rótulos coincidem', () => {
    render(<><Switch label="Avisos" hint="Neste aparelho." checked={false} onChange={vi.fn()} /><Switch label="Avisos" hint="Neste horário." checked disabled onChange={vi.fn()} /></>);
    const first = screen.getByRole('switch', { name: 'Avisos', description: 'Neste aparelho.' });
    const second = screen.getByRole('switch', { name: 'Avisos', description: 'Neste horário.' });
    expect(first.getAttribute('aria-describedby')).not.toBe(second.getAttribute('aria-describedby'));
    expect((second as HTMLInputElement).disabled).toBe(true);
    expect((second as HTMLInputElement).checked).toBe(true);
  });

  it('mantém o nome e não anuncia uma descrição inexistente no modo compacto', () => {
    render(<><Switch label="Sons" checked onChange={vi.fn()} /><Select compact label="Ordem" hint="Só na versão com instruções." value="on" options={options} onChange={vi.fn()} /></>);
    expect(screen.getByRole('switch', { name: 'Sons' }).hasAttribute('aria-describedby')).toBe(false);
    expect(screen.getByRole('combobox', { name: 'Ordem' }).hasAttribute('aria-describedby')).toBe(false);
  });
});
