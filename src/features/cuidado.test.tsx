import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { answer, usePending } from '../ui/ask';
import { wary } from '../ui/wary';
import { sureToShow, sureToTell } from './cuidado';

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
