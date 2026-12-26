import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { queryClient } from '../api/queries';
import { answer, usePending } from '../ui/ask';
import { wary } from '../ui/wary';
import { ModalHost } from '../ui/modal';
import { offerCare, openCare } from './Amparo';
import { sureToSay, sureToShow, sureToTell } from './cuidado';

const calls = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async (real) => ({ ...await real<object>(), rpc: calls.rpc }));
/** Mostra a pergunta que está à espera, com os dois botões. */
function Asked() { const a = usePending(); return a && <div><p>{a.title}</p><p>{a.text}</p><button onClick={() => answer(a, '')}>{a.yes}</button><button onClick={() => answer(a, false)}>{a.no}</button></div>; }
const opened = vi.fn();
beforeEach(() => { vi.stubGlobal('open', opened); opened.mockClear(); });
afterEach(cleanup);
const press = (url: string) => { render(<><a href={url} {...wary(url)}>ir</a><Asked /></>); const link = screen.getByText('ir'), e = createEvent.click(link); fireEvent(link, e); return e.defaultPrevented; };

it('uma ligação normal abre sem perguntar nada', () => { expect(press('https://www.publico.pt/noticia')).toBe(false); expect(document.body.textContent).toBe('ir'); });
it('uma ligação que engana para, diz para onde vai e só abre se a pessoa quiser', async () => {
  expect(press('http://192.168.4.20/entrar')).toBe(true); expect(await screen.findByText(/192\.168\.4\.20/)).toBeTruthy();
  fireEvent.click(screen.getByText('Não abrir')); await Promise.resolve(); expect(opened).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('ir')); fireEvent.click(await screen.findByText('Abrir na mesma')); await vi.waitFor(() => expect(opened).toHaveBeenCalledWith('http://192.168.4.20/entrar', '_blank', 'noopener,noreferrer'));
});
it('um telefone à vista pergunta antes de sair, e um texto normal não', async () => {
  render(<Asked />); expect(await sureToShow('Boa tarde a todos', 'Publicar na mesma')).toBe(true);
  const no = sureToShow('Liga para o 912 345 678', 'Publicar na mesma'); expect(await screen.findByText(/número de telefone/)).toBeTruthy(); fireEvent.click(screen.getByText('Rever')); expect(await no).toBe(false);
  const yes = sureToTell('Rui'); fireEvent.click(await screen.findByText('Enviar na mesma')); expect(await yes).toBe(true);
});
it('as regras só se perguntam quando falta aceitá-las', async () => {
  const { readRules } = await import('./cuidado'); calls.rpc.mockResolvedValueOnce({ name: 'Horta', rules: ['Quem rega, avisa.'] }); expect(await readRules('horta')).toBe(true); expect(calls.rpc).toHaveBeenCalledExactlyOnceWith('getGroup', { id: 'horta' });
});
it('os contactos de apoio aparecem a quem escreve algo que preocupa, uma vez e só nesse caso', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; };
  render(<QueryClientProvider client={queryClient}><MemoryRouter><ModalHost /></MemoryRouter></QueryClientProvider>); offerCare('Vou morrer de riso'); expect(document.querySelector('dialog')).toBeNull();
  offerCare('Não quero viver'); expect((await screen.findByRole('link', { name: /1411/, hidden: true })).getAttribute('href')).toBe('tel:1411'); expect(screen.getByRole('link', { name: /808 24 24 24/, hidden: true }).getAttribute('href')).toBe('tel:808242424');
  fireEvent.click(screen.getAllByText('Fechar').at(-1)!); await vi.waitFor(() => expect(screen.queryByText(/sem companhia/)).toBeNull()); offerCare('Não quero viver'); await Promise.resolve(); expect(screen.queryByText(/sem companhia/)).toBeNull();
  const then = vi.fn(); offerCare('Tenho medo do meu namorado', then); expect((await screen.findByRole('link', { name: /800 202 148/, hidden: true })).getAttribute('href')).toBe('tel:800202148'); expect(then).not.toHaveBeenCalled(); fireEvent.click(screen.getAllByText('Fechar').at(-1)!); await vi.waitFor(() => expect(then).toHaveBeenCalledOnce()); offerCare('Bom dia', then); expect(then).toHaveBeenCalledTimes(2);
});

it('o apoio ao bullying diz o que fazer, põe à frente a linha certa para a idade e fecha a porta só ao que está aberto', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; };
  const me = { id: 'ana', minor: true, settings: { mensagens: 'todos', comentarios: 'amigos', mencoes: 'todos', convites: 'ninguem' } }; calls.rpc.mockReset(); calls.rpc.mockImplementation(async (op: string) => (op === 'getMe' ? me : undefined)); queryClient.clear();
  render(<QueryClientProvider client={queryClient}><MemoryRouter><ModalHost /></MemoryRouter></QueryClientProvider>); openCare('bullying'); fireEvent.click(await screen.findByText('Só amigos me escrevem e comentam')); await vi.waitFor(() => expect(calls.rpc).toHaveBeenCalledWith('updateSettings', { mensagens: 'amigos', mencoes: 'amigos' }));
  expect(document.querySelector('a[href^="tel:"]')!.getAttribute('href')).toBe('tel:116111'); expect(document.body.textContent).toContain('Guarda provas.'); expect(document.querySelector('a[href="/ajuda#bullying"]')).toBeTruthy();
});
it('um comentário que ataca alguém pergunta antes, e desistir não envia', async () => { render(<Asked />); expect(await sureToSay('Não concordo contigo', 'Comentar na mesma')).toBe(true); const no = sureToSay('Ninguém gosta de ti', 'Comentar na mesma'); fireEvent.click(await screen.findByText('Rever')); expect(await no).toBe(false); });
