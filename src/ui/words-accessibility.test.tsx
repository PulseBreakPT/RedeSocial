// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Words } from './WordsField';

afterEach(cleanup);
const LABEL = 'Palavras escondidas';
const HINT = 'Uma de cada vez. Carrega em Enter para juntar.';
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: LABEL });

function Fixture({ initial = [], max = 100 }: { initial?: string[]; max?: number }) {
  const [value, setValue] = useState(initial);
  return <Words label={LABEL} hint={HINT} value={value} max={max} onChange={setValue} />;
}

describe('palavras escondidas: entrada e navegação acessíveis', () => {
  it('associa as instruções visíveis ao campo por uma descrição acessível', () => {
    render(<Fixture />);
    expect(screen.getByRole('textbox', { name: LABEL, description: HINT })).toBe(field());
  });
  it('não perde texto colado numa só alteração terminada por vírgula', () => {
    const change = vi.fn();
    render(<Words label={LABEL} value={[]} onChange={change} />);
    fireEvent.change(field(), { target: { value: 'tema fictício,' } });
    expect(change).toHaveBeenCalledExactlyOnceWith(['tema fictício']);
    expect(field().value).toBe('');
  });
  it('não usa Enter para adicionar enquanto está a compor texto', () => {
    const change = vi.fn();
    render(<Words label={LABEL} value={[]} onChange={change} />);
    fireEvent.compositionStart(field());
    fireEvent.change(field(), { target: { value: 'tema' } });
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
    expect(change).not.toHaveBeenCalled();
    fireEvent.compositionEnd(field());
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(change).toHaveBeenCalledExactlyOnceWith(['tema']);
  });
  it('mantém o texto e explica a duplicação ou o limite sem alterar a lista', () => {
    const change = vi.fn();
    render(<Words label={LABEL} value={['tema']} max={1} onChange={change} />);
    fireEvent.change(field(), { target: { value: 'tema' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(screen.getByRole('status').textContent).toContain('já está na lista');
    expect(field().value).toBe('tema');
    fireEvent.change(field(), { target: { value: 'outro' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(screen.getByRole('status').textContent).toContain('Limite');
    expect(field().value).toBe('outro');
    expect(change).not.toHaveBeenCalled();
  });
  it('devolve o foco ao campo quando o botão de juntar ou retirar desaparece', () => {
    render(<Fixture initial={['primeira']} />);
    fireEvent.change(field(), { target: { value: 'segunda' } });
    const add = screen.getByRole('button', { name: 'Juntar' });
    add.focus();
    fireEvent.click(add);
    expect(screen.getByRole('button', { name: 'Tirar segunda' })).toBeTruthy();
    expect(document.activeElement).toBe(field());
    const remove = screen.getByRole('button', { name: 'Tirar segunda' });
    remove.focus();
    fireEvent.click(remove);
    expect(screen.queryByRole('button', { name: 'Tirar segunda' })).toBeNull();
    expect(document.activeElement).toBe(field());
  });
});
