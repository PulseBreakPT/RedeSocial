// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const fecha = vi.hoisted(() => ({ f: undefined as undefined | (() => void), vezes: 0 }));
vi.mock('./MenuBox', () => ({ MenuBox: ({ onClose }: { onClose: () => void }) => { fecha.f = onClose; fecha.vezes++; return <div popover="auto" role="menu" data-testid="caixa" />; } }));
const { Menu } = await import('./Menu');
let aberto = true;
beforeEach(() => { aberto = true; const real = Element.prototype.matches; vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, s: string) { return s === ':popover-open' ? aberto : real.call(this, s); }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const botao = () => screen.getByRole('button', { name: 'Reagir' }), toca = () => { fireEvent.pointerDown(botao()); fireEvent.click(botao()); };

it('com o menu aberto, o mesmo botão fecha-o em vez de abrir outro', async () => {
  render(<Menu label="Reagir" items={[]} />); toca(); const caixa = await screen.findByTestId('caixa'); toca(); expect(screen.getByTestId('caixa')).toBe(caixa);
});
it('carregar enquanto o menu se vai embora abre logo outro', async () => {
  render(<Menu label="Reagir" items={[]} />); toca(); const caixa = await screen.findByTestId('caixa'), antigo = fecha.f!;
  aberto = false; toca(); const nova = screen.getByTestId('caixa'); expect(nova).not.toBe(caixa);
  antigo(); expect(screen.getByTestId('caixa')).toBe(nova);
});
