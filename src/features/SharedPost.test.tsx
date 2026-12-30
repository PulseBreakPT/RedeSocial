import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Message, Post } from '../../core/types';
import { gistOf } from './chat-lib';

const me = { settings: { sensivel: false } };
vi.mock('../ui/media-url', () => ({ useMediaUrl: (id?: string) => id }));
vi.mock('../ui/media', () => ({ Gallery: ({ media }: { media: unknown[] }) => <div data-testid="galeria">{media.length}</div> }));
vi.mock('../api/queries', async (real) => ({ ...await real<object>(), useMe: () => me }));
const { SharedPost } = await import('./SharedPost');
const post = (x: object = {}) => ({ id: 'p1', at: Date.now(), author: { id: 'ines', name: 'Inês Valadares', tone: 1 }, text: 'Entreguei hoje o projeto', media: [{ id: 'f1', kind: 'foto' }, { id: 'f2', kind: 'foto' }], likes: 4, commentCount: 1, sensitive: false, ...x }) as unknown as Post;
const see = (p: Post | null) => render(<MemoryRouter><SharedPost post={p} /></MemoryRouter>);
afterEach(() => { cleanup(); me.settings.sensivel = false; });

it('mostra quem publicou, uma imagem, o texto e as contagens', () => {
  see(post()); expect(screen.getByText('Inês Valadares')).toBeTruthy(); expect(screen.getByTestId('galeria').textContent).toBe('1'); expect(screen.getByText('Entreguei hoje o projeto')).toBeTruthy();
  expect(screen.getByLabelText('4 reações')).toBeTruthy(); expect(screen.getByLabelText('1 comentário')).toBeTruthy(); expect(screen.getByText('E mais 1')).toBeTruthy();
  for (const a of screen.getAllByRole('link')) expect(a.getAttribute('href')).toContain('/p/p1');
});
it('tapa o que foi marcado como sensível, salvo a quem escolheu ver', () => {
  see(post({ sensitive: true, warn: 'Fala de um acidente' })); expect(screen.queryByTestId('galeria')).toBeNull(); expect(screen.queryByText('Entreguei hoje o projeto')).toBeNull(); expect(screen.getByText('Fala de um acidente')).toBeTruthy();
  cleanup(); me.settings.sensivel = true; see(post({ sensitive: true })); expect(screen.getByTestId('galeria')).toBeTruthy();
});
it('não inventa contagens escondidas nem uma publicação que já não existe', () => {
  see(post({ likes: null, commentCount: 0 })); expect(screen.queryByLabelText(/reaç/)).toBeNull(); expect(screen.queryByLabelText(/comentário/)).toBeNull();
  cleanup(); see(null); expect(screen.getByText('Esta publicação já não está cá.')).toBeTruthy();
});
it('na lista diz de quem é a publicação', () => {
  expect(gistOf({ kind: 'publicacao', text: '', media: [], post: post() } as unknown as Message)).toBe('Publicação de Inês Valadares');
  expect(gistOf({ kind: 'publicacao', text: '', media: [], post: null } as unknown as Message)).toBe('Publicação');
});
