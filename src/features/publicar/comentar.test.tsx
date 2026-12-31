import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Comment, Me, Person, Post } from '../../../core/types';
import { q, queryClient } from '../../api/queries';
import { clearDraftSession } from '../../lib/sessionDrafts';
import { Toasts } from '../../layout/Toasts';
import { useToasts } from '../../ui/toast';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../api/backend', async (real) => ({ ...await real<typeof import('../../api/backend')>(), rpc }));
vi.mock('../cuidado', async (real) => ({ ...await real<typeof import('../cuidado')>(), sureToSay: async () => true, sureToShow: async () => true }));
beforeAll(() => { HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; }; Element.prototype.scrollIntoView = () => {}; Element.prototype.animate = () => ({}) as Animation; });
afterEach(() => { cleanup(); queryClient.clear(); clearDraftSession(false); vi.useRealTimers(); vi.resetAllMocks(); vi.unstubAllGlobals(); });
const who = (id: string) => ({ id, handle: id, name: id, tone: 0, friendship: 'amigo' }) as Person, ana = who('Ana'), me = who('Conta');
const say = (id: string, author: Person, over: Partial<Comment> = {}): Comment => ({ id, author, text: `Comentário ${id}`, at: Date.now(), edited: false, pinned: false, hidden: false, likes: 0, canDelete: author === me, canPin: false, best: false, loved: false, replies: [], ...over });
const box = () => screen.getByRole('textbox') as HTMLTextAreaElement, send = (text: string) => { fireEvent.change(box(), { target: { value: text } }); fireEvent.click(screen.getByRole('button', { name: 'Enviar comentário' })); };
async function mount(list: Comment[], comment: () => Promise<unknown> = async () => ({ id: 'novo' })) {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  const { Comments } = await import('../Comments'), post = { id: 'p', author: ana, at: Date.now(), text: 'Texto', canComment: true, audience: 'amigos', top: list, commentCount: list.length } as Post;
  rpc.mockImplementation(async (op) => (op === 'getMe' ? me : op === 'getComments' ? list : op === 'comment' ? comment() : undefined)); queryClient.setQueryData(q('getMe').queryKey, me as Me);
  render(<QueryClientProvider client={queryClient}><MemoryRouter><Comments post={post} /><Notes /></MemoryRouter></QueryClientProvider>); if (list[0]) await screen.findByText(list[0].text);
}
const Notes = () => <Toasts notes={useToasts()} />, calls = (op: string) => rpc.mock.calls.filter(([k]) => k === op);

it('enquanto segue, o comentário já se vê e o campo fica livre', async () => {
  let done!: (c: unknown) => void; await mount([say('um', ana)], () => new Promise((ok) => { done = ok; })); send('Boa sorte'); expect(await screen.findByText('A enviar…')).toBeTruthy(); expect(screen.getByText('Boa sorte')).toBeTruthy(); expect(box().value).toBe('');
  await act(async () => done({ id: 'novo' })); await waitFor(() => expect(screen.queryByText('A enviar…')).toBeNull()); expect(box().value).toBe('');
});
it('se falhar, o texto volta com o motivo ao lado, sem perder o que se escreveu entretanto', async () => {
  let fail!: (e: Error) => void; await mount([say('um', ana)], () => new Promise((_, no) => { fail = no; })); send('Primeira'); await screen.findByText('A enviar…'); fireEvent.change(box(), { target: { value: 'Segunda' } });
  await act(async () => fail(new Error('Falhou a ligação.'))); const note = await screen.findByRole('alert'); expect(note.textContent).toContain('Falhou a ligação.'); expect(box().value).toBe('Primeira\nSegunda');
  rpc.mockClear(); fireEvent.click(within(note).getByRole('button', { name: 'Tentar outra vez' })); await waitFor(() => expect(calls('comment')).toHaveLength(1)); expect(calls('comment')[0]![1]).toMatchObject({ text: 'Primeira\nSegunda' });
});
it('uma falha noutra resposta não se confunde com o que se está a escrever agora', async () => {
  let fail!: (e: Error) => void; await mount([say('um', ana), say('dois', who('Bruno'))], () => new Promise((_, no) => { fail = no; })); fireEvent.click(within(document.getElementById('c-um')!).getByRole('button', { name: 'Responder' })); send('Para a Ana'); await screen.findByText('A enviar…');
  fireEvent.click(within(document.getElementById('c-dois')!).getByRole('button', { name: 'Responder' })); await act(async () => fail(new Error('Falhou.'))); expect(box().value).toBe('');
  const note = await screen.findByRole('alert'); expect(note.textContent).toContain('A resposta a Ana não seguiu.'); fireEvent.click(within(note).getByRole('button', { name: 'Ver' })); expect(box().value).toBe('Para a Ana');
});
it('apagar um comentário sozinho sai logo, deixa voltar atrás e só depois se apaga a sério', async () => {
  await mount([say('meu', me), say('um', ana)]); const erase = async () => { fireEvent.click(within(document.getElementById('c-meu')!).getByRole('button', { name: 'Opções do comentário' })); fireEvent.click(await screen.findByRole('menuitem', { name: 'Apagar', hidden: true })); };
  await erase(); await waitFor(() => expect(document.getElementById('c-meu')).toBeNull()); expect(calls('deleteComment')).toHaveLength(0);
  fireEvent.click(await screen.findByRole('button', { name: /Voltar atrás/, hidden: true })); await waitFor(() => expect(document.getElementById('c-meu')).toBeTruthy()); act(() => { window.dispatchEvent(new Event('pagehide')); }); expect(calls('deleteComment')).toHaveLength(0);
  await erase(); act(() => { window.dispatchEvent(new Event('pagehide')); }); await waitFor(() => expect(calls('deleteComment')).toHaveLength(1));
});
it('uma conversa comprida mostra as primeiras e um comentário extenso só o princípio', async () => {
  const list = Array.from({ length: 16 }, (_, i) => say(`n${i}`, ana, i ? {} : { text: 'Era uma vez um rio. '.repeat(40).trim() })); await mount(list); expect(document.querySelectorAll('[id^="c-n"]')).toHaveLength(10);
  const more = screen.getByRole('button', { name: 'Ver mais' }); fireEvent.click(more); expect(screen.getByRole('button', { name: 'Ver menos' }).getAttribute('aria-expanded')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Ver mais 6 comentários' })); expect(document.querySelectorAll('[id^="c-n"]')).toHaveLength(16);
});
it('a linha da conversa fecha as respostas e o botão volta a abri-las', async () => {
  await mount([say('um', ana, { replies: [say('r1', me, { parent: 'um' }), say('r2', ana, { parent: 'um' })] })]); expect(document.getElementById('c-r1')).toBeTruthy(); fireEvent.click(screen.getByRole('button', { name: 'Fechar as respostas a Ana' })); expect(document.getElementById('c-r1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Ver 2 respostas' })); await waitFor(() => expect(document.getElementById('c-r2')).toBeTruthy());
});
