import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Cautela } from './Cautela';

const open = vi.hoisted(() => vi.fn()); vi.mock('./Report', () => ({ openReport: open })); afterEach(cleanup);
const chat = (friendship = 'nenhum') => ({ id: 'c', isGroup: false, people: [{ id: 'rui', friendship }] }) as never, said = (...l: [string, boolean?][]) => l.map(([text, mine], k) => ({ id: `m${k}`, text, mine: !!mine, media: [] })) as never;
it('avisa quem recebe, deixa denunciar essa mensagem e fecha', () => {
  render(<Cautela chat={chat('amigo')} list={said(['Olá mãe, perdi o telemóvel, este é o meu número novo'], ['Quem fala?', true])} />); expect(screen.getByRole('note').textContent).toContain('Liga para o número antigo');
  fireEvent.click(screen.getByText('Denunciar')); expect(open).toHaveBeenCalledWith('mensagem', 'm0'); fireEvent.click(screen.getByLabelText('Fechar o aviso')); expect(screen.queryByRole('note')).toBeNull();
});
it('não avisa sobre o que eu escrevi, nem sobre uma zanga entre amigos', () => {
  render(<Cautela chat={chat('amigo')} list={said(['Ganha 500€ por dia', true], ['és um lixo'])} />); expect(screen.queryByRole('note')).toBeNull(); cleanup();
  render(<Cautela chat={chat()} list={said(['és um lixo'])} />); expect(screen.getByText('Não tens de ler isto')).toBeTruthy();
});
