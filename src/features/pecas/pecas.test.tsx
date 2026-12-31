import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { lupa } from '../../ui/lupa';
import { Rola } from '../../ui/Rola';
import Casas from './Casas';
import { Comparar } from './Comparar';
import { Deslizar } from './Deslizar';
import { Quadro } from './Quadro';
import { Quantos } from './Quantos';

beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('só rodam os algarismos que mudaram, e o texto lê-se inteiro', () => {
  const { container, rerender } = render(<Rola n={128} text="128" />), fresh = () => [...container.querySelectorAll('[data-novo]')].map((k) => k.textContent);
  expect(fresh()).toEqual([]); rerender(<Rola n={129} text="129" />); expect(container.textContent).toBe('129'); expect(fresh()).toEqual(['9']);
  rerender(<Rola n={99} text="99" />); expect(container.textContent).toBe('99'); expect(container.querySelector('[data-desce]')).not.toBeNull();
});
it('a lupa cresce por baixo do dedo e volta ao lugar', () => {
  const box = document.createElement('div'); box.append(...[0, 1, 2, 3, 4, 5].map((i) => { const b = document.createElement('button'); b.getBoundingClientRect = () => ({ left: i * 40, width: 40 }) as DOMRect; return b; }));
  lupa(box, 60); const of = (i: number) => Number((box.children[i] as HTMLElement).style.scale || 1); expect(of(1)).toBeCloseTo(1.4); expect(of(2)).toBeGreaterThan(1); expect(of(2)).toBeLessThan(of(1)); expect(of(5)).toBe(1);
  lupa(box); expect([...box.children].every((k) => !(k as HTMLElement).style.scale)).toBe(true);
});
it('o código colado enche as casas e, sozinho no formulário, segue com o valor certo', async () => {
  const sent = vi.fn(); function Form() { const [v, set] = useState(''); return <form onSubmit={(e) => { e.preventDefault(); sent(v); }}><Casas label="Código" value={v} onChange={set} send /></form>; }
  render(<Form />); const first = screen.getByLabelText<HTMLInputElement>('Código', { selector: 'input' }); fireEvent.paste(first, { clipboardData: { getData: () => '123 456' } });
  await waitFor(() => expect(sent).toHaveBeenCalled()); expect(sent).toHaveBeenLastCalledWith('123456'); expect(screen.getByLabelText<HTMLInputElement>('Algarismo 6 de 6').value).toBe('6');
});
it('a quantidade sobe, desce, respeita o mínimo e pode ficar sem limite', () => {
  const said: string[] = []; function One() { const [v, set] = useState('2'); return <Quantos label="Lugares" hint="Quantos cabem" none="Sem limite" min={1} max={50} of={[10]} value={v} onChange={(k) => { said.push(k); set(k); }} />; }
  render(<One />); fireEvent.click(screen.getByRole('button', { name: 'Mais' })); expect(said.at(-1)).toBe('3');
  fireEvent.click(screen.getByRole('button', { name: '10' })); expect(screen.getByLabelText<HTMLInputElement>('Lugares').value).toBe('10');
  fireEvent.click(screen.getByRole('button', { name: 'Sem limite' })); expect(said.at(-1)).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Mais' })); expect(said.at(-1)).toBe('1');
});
it('um toque não confirma; deslizar até ao fim ou carregar com o teclado confirma uma vez', () => {
  const done = vi.fn(), { container } = render(<Deslizar onDone={done}>Desliza para começar</Deslizar>), b = screen.getByRole('button'); Object.defineProperty(container.firstElementChild!, 'clientWidth', { value: 356 });
  fireEvent.click(b, { detail: 1 }); expect(done).not.toHaveBeenCalled();
  fireEvent.pointerDown(b, { clientX: 0, pointerId: 1 }); fireEvent.pointerMove(b, { clientX: 150 }); fireEvent.pointerUp(b); expect(done).not.toHaveBeenCalled();
  fireEvent.pointerDown(b, { clientX: 0, pointerId: 1 }); fireEvent.pointerMove(b, { clientX: 295 }); fireEvent.pointerUp(b); fireEvent.click(b, { detail: 0 }); expect(done).toHaveBeenCalledTimes(1);
  cleanup(); const keys = vi.fn(); render(<Deslizar onDone={keys}>Começar</Deslizar>); fireEvent.click(screen.getByRole('button'), { detail: 0 }); expect(keys).toHaveBeenCalledTimes(1);
});
it('a divisória do antes e depois mexe-se com o teclado e diz onde está', () => {
  const { container } = render(<Comparar before={<p>a</p>} after={<p>b</p>} />), r = screen.getByRole('slider', { name: 'Comparar antes e depois' }); fireEvent.change(r, { target: { value: '80' } });
  expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--x')).toBe('80%'); expect(r.getAttribute('aria-valuetext')).toBe('80% do original à vista');
});
it('no quadro, o cartão muda logo de coluna, volta se falhar e só anda quem pode', async () => {
  const phases = [['a', 'Triagem'], ['b', 'Revisão']] as const, rows = [{ id: 'um', at: 'a' }, { id: 'dois', at: 'a' }]; let fail!: () => void;
  const move = vi.fn(() => new Promise<void>((_, no) => { fail = () => no(new Error('não')); }));
  render(<Quadro label="Casos" rows={rows} phases={phases} phaseOf={(r) => r.at} name={(r) => r.id} may={(r) => r.id === 'um'} move={move} draw={(r) => r.id} />);
  const card = screen.getByText('um').closest('li')!, blocked = screen.getByText('dois').closest('li')!; expect(card.draggable).toBe(true); expect(blocked.draggable).toBe(false); expect(screen.queryByRole('button', { name: /dois/ })).toBeNull();
  const dataTransfer = { setData() {}, effectAllowed: '' }; fireEvent.dragStart(card, { dataTransfer }); fireEvent.dragOver(screen.getByRole('region', { name: 'Revisão: 0' }), { dataTransfer }); fireEvent.drop(screen.getByRole('region', { name: 'Revisão: 0' }), { dataTransfer });
  expect(move).toHaveBeenCalledExactlyOnceWith(rows[0], 'b'); screen.getByRole('region', { name: 'Revisão: 1' }); await act(async () => { fail(); }); screen.getByRole('region', { name: 'Triagem: 2' });
});
