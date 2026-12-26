import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it } from 'vitest';
import { Banner, Steps } from './society';

afterEach(cleanup);
const list: [string, string][] = [['/definicoes/conta', 'Conta'], ['/definicoes/privacidade', 'Privacidade'], ['/definicoes/dados', 'Dados']];
const steps = (at: string) => { render(<MemoryRouter><Steps list={list} at={at} /></MemoryRouter>); return screen.getAllByRole('link').map((a) => a.getAttribute('href')); };
it('leva à definição anterior e à seguinte, e nas pontas só a uma', () => {
  expect(steps('/definicoes/privacidade')).toEqual(['/definicoes/conta', '/definicoes/dados']); cleanup();
  expect(steps('/definicoes/conta')).toEqual(['/definicoes/privacidade']); cleanup();
  expect(steps('/definicoes/dados')).toEqual(['/definicoes/privacidade']);
});
it('o cartão de cor diz uma coisa só, e a frase é opcional', () => {
  const { container } = render(<Banner tone={1} title="Está tudo tratado" />); expect(container.textContent).toBe('Está tudo tratado'); expect(container.querySelector('small, span, i')).toBeNull();
});
