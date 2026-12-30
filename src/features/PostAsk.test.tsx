import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
import { queryClient } from '../api/queries';
import { BodyAsk, NameAsk } from './PostAsk';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn(async () => ({})) }));
vi.mock('../api/backend', async (real) => ({ ...await real<typeof import('../api/backend')>(), rpc }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const post = (extra: Partial<Post>) => ({ id: 'p', author: { id: 'a', name: 'Inês Valadares' }, ...extra }) as Post;
const show = (ui: React.ReactNode) => render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);

it('responde ao convite para assinar e à marcação', async () => {
  show(<NameAsk post={post({ coAsked: true, tagAsked: true })} look="x" />);
  fireEvent.click(screen.getByRole('button', { name: 'Aceitar' })); fireEvent.click(screen.getByRole('button', { name: 'Tirar o meu nome' }));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('answerTag', { id: 'p', on: false })); expect(rpc).toHaveBeenCalledWith('answerCo', { id: 'p', on: true });
});
it('«Valeu a pena?» desaparece depois da resposta', async () => {
  show(<BodyAsk post={post({ survey: true })} look="x" />); fireEvent.click(screen.getByRole('button', { name: 'Sim' }));
  await waitFor(() => expect(screen.queryByText('Valeu a pena?')).toBeNull()); expect(rpc).toHaveBeenCalledWith('answerWorth', { id: 'p', yes: true });
});
