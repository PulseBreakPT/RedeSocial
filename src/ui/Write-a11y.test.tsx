import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { q, queryClient } from '../api/queries';
import { Write } from './Write';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
const tags = (list: string[]) => ({ people: [], tags: list });
const slow = { timeout: 10000 };
const suggestKey = q('suggest', {kind:'etiqueta',q:'a'}).queryKey;
function draw(onSend = vi.fn()) {
  const Form = () => { const [value,setValue] = useState(''); return <><Write label="Escreve" value={value} onChange={setValue} onSend={onSend} /><button>Seguinte</button></>; };
  rpc.mockResolvedValue(tags(['azul','areia','árvore']));
  render(<QueryClientProvider client={queryClient}><Form /></QueryClientProvider>);
  const input = screen.getByLabelText<HTMLTextAreaElement>('Escreve'); input.focus();
  fireEvent.change(input, {target:{value:'#a',selectionStart:2,selectionEnd:2}});
  return input;
}
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); });
const current = (input: HTMLTextAreaElement) => document.getElementById(input.getAttribute('aria-activedescendant') ?? '');
it('mantém a escrita multiline nativa e anuncia a opção percorrida pelo teclado sem mover o foco', async () => {
  const input = draw();
  const options = await screen.findAllByRole('option', {}, slow);
  expect(screen.getByRole('textbox',{name:'Escreve'})).toBe(input);
  expect(document.getElementById(input.getAttribute('aria-controls')!)).toBe(screen.getByRole('listbox'));
  expect(current(input)).toBe(options[0]); expect(options[0]!.getAttribute('aria-selected')).toBe('true');
  fireEvent.keyDown(input,{key:'ArrowDown'});
  expect(current(input)).toBe(options[1]); expect(options[1]!.getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(input);
  fireEvent.keyDown(input,{key:'Enter'});
  expect(input.value).toBe('#areia '); expect(input.selectionStart).toBe(7);
  expect(input.hasAttribute('aria-activedescendant')).toBe(false); expect(input.hasAttribute('aria-controls')).toBe(false);
  expect(document.activeElement).toBe(input);
});
it('não perde a opção ativa nem lança erro quando as sugestões encolhem durante a escrita', async () => {
  const input = draw(); await screen.findAllByRole('option', {}, slow);
  fireEvent.keyDown(input,{key:'ArrowDown'}); fireEvent.keyDown(input,{key:'ArrowDown'});
  await act(async () => queryClient.setQueryData(suggestKey,tags(['areia'])));
  const options = await waitFor(() => { const list = screen.getAllByRole('option'); expect(list).toHaveLength(1); return list; }, slow);
  expect(options[0]!.getAttribute('aria-selected')).toBe('true'); expect(current(input)).toBe(options[0]);
  fireEvent.keyDown(input,{key:'Tab'}); expect(input.value).toBe('#areia ');
});
it('não confirma uma sugestão nem envia uma mensagem durante composição IME', async () => {
  const send = vi.fn(); const input = draw(send); await screen.findAllByRole('option', {}, slow);
  expect(fireEvent.keyDown(input,{key:'Enter',isComposing:true})).toBe(true);
  expect(input.value).toBe('#a'); expect(send).not.toHaveBeenCalled();
  // Alguns motores IME usam keyCode 229 no último evento sem isComposing.
  expect(fireEvent.keyDown(input,{key:'Enter',keyCode:229})).toBe(true);
  expect(input.value).toBe('#a'); expect(send).not.toHaveBeenCalled();
  fireEvent.keyDown(input,{key:'Escape'}); expect(screen.queryByRole('listbox')).toBeNull();
  fireEvent.keyDown(input,{key:'Enter'}); expect(send).toHaveBeenCalledTimes(1);
});
it('continua a aceitar sugestões por toque sem perder a posição do cursor', async () => {
  const input = draw(); const options = await screen.findAllByRole('option', {}, slow);
  fireEvent.pointerDown(options[1]!); expect(input.value).toBe('#areia ');
  expect(input.selectionStart).toBe(7); expect(document.activeElement).toBe(input);
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
});
it('não intercepta teclas de seleção, linha nova ou navegação inversa enquanto sugere', async () => {
  const send = vi.fn(), input = draw(send); const opts = await screen.findAllByRole('option', {}, slow);
  expect(fireEvent.keyDown(input,{key:'ArrowDown',shiftKey:true})).toBe(true);
  expect(current(input)).toBe(opts[0]); expect(input.value).toBe('#a');
  expect(fireEvent.keyDown(input,{key:'Enter',shiftKey:true})).toBe(true);
  expect(fireEvent.keyDown(input,{key:'Enter',ctrlKey:true})).toBe(true);
  expect(fireEvent.keyDown(input,{key:'Tab',shiftKey:true})).toBe(true);
  expect(input.value).toBe('#a'); expect(send).not.toHaveBeenCalled();
  fireEvent.keyDown(input,{key:'ArrowDown'}); expect(current(input)).toBe(opts[1]);
});
