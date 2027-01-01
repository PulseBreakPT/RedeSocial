// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Chat, Group, Person } from '../../../core/types';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../../api/backend', async (load) => ({ ...await load<typeof import('../../api/backend')>(), rpc }));
vi.mock('../call-state', async (load) => ({ ...await load<typeof import('../call-state')>(), call: vi.fn() }));
import { call, joined } from '../call-state';
import { ChannelList } from './Canais';
import { Volumes } from '../chamada/Volume';
import { q } from '../../api/queries';
import { voices } from '../../lib/voices';

const eva = { id: 'eva', name: 'Eva Reis', handle: 'eva', tone: 0 } as unknown as Person, me = { id: 'eu', name: 'Rui Sá', handle: 'rui', tone: 0, settings: {} };
const ch = (id: string, name: string, x: Partial<Chat> = {}) => ({ id, name, kind: 'canal', unread: 0, mentioned: false, muted: false, ...x }) as Chat, g = { id: 'g1', role: 'dono', joined: true } as unknown as Group;
let box: HTMLElement, root: Root;
const draw = async (el: ReactElement) => { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); client.setQueryData(q('getMe').queryKey, me as never); await act(async () => root.render(<QueryClientProvider client={client}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>)); await act(async () => { await new Promise((ok) => setTimeout(ok, 20)); }); };
const button = (name: string) => [...box.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith(name))!;
beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; }; localStorage.clear(); voices.set({}); joined.set(null); vi.mocked(call).mockClear(); rpc.mockImplementation(async (op: string) => op === 'getChannels' ? [ch('a', 'geral'), ch('b', 'xadrez', { section: 'Jogos' }), ch('c', 'damas', { section: 'Jogos', unread: 2 }), ch('d', 'equipa', { reserved: {} }), ch('v', 'mesa', { kind: 'voz', section: 'Jogos', room: 'r1', inRoom: [eva] })] : op === 'getMe' || op === 'me' ? me : []); box = document.body.appendChild(document.createElement('div')); root = createRoot(box); });
afterEach(async () => { await act(async () => root.unmount()); box.remove(); joined.set(null); });

it('mostra quem está a falar e entra na sala com um toque, em pequeno', async () => {
  await draw(<ChannelList g={g} />);
  expect(box.querySelector('[aria-label="A falar em mesa"]')?.textContent).toContain('Eva'); expect(box.textContent).toContain('Canal reservado');
  await act(async () => button('mesa').click()); expect(call).toHaveBeenCalledWith({ kind: 'voz', chat: 'v', small: true });
});
it('uma categoria fecha-se, continua a mostrar o que interessa e fica assim na próxima visita', async () => {
  await draw(<ChannelList g={g} />); const head = button('Jogos'); expect(head.getAttribute('aria-expanded')).toBe('true'); expect(box.textContent).toContain('xadrez');
  await act(async () => head.click()); expect(button('Jogos').getAttribute('aria-expanded')).toBe('false'); expect(box.textContent).not.toContain('xadrez'); expect(box.textContent).toContain('damas'); expect(box.textContent).toContain('mesa');
  await draw(<div key="outra"><ChannelList g={g} /></div>); expect(button('Jogos').getAttribute('aria-expanded')).toBe('false');
});
it('tira o som a uma pessoa e volta a pô-lo', async () => {
  await draw(<Volumes people={[eva]} onClose={() => {}} />); const find = (n: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${n} Eva Reis"]`)!;
  await act(async () => find('Tirar o som a').click()); expect(voices.get()).toEqual({ eva: 0 }); await act(async () => find('Voltar a ouvir').click()); expect(voices.get()).toEqual({});
});
