import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
import { PhotoWall } from './PhotoWall';

vi.mock('../ui/media', () => ({ Photo: ({ id }: { id: string }) => <img data-foto={id} alt="" />, Still: ({ m }: { m: { id: string } }) => <video data-video={m.id} /> }));
afterEach(cleanup);
const post = (x: Partial<Post>) => ({ id: 'p', author: { id: 'ines', name: 'Inês Valadares', handle: 'ines', tone: 1 }, text: '', media: [], likes: 0, commentCount: 0, short: false, sensitive: false, ...x }) as Post;
const open = (...posts: Post[]) => render(<MemoryRouter><PhotoWall posts={posts} /></MemoryRouter>);

it('cada imagem leva à publicação e diz o que é, com reações e comentários', () => {
  open(post({ id: 'a', text: 'O tijolo chegou', media: [{ id: 'm1', kind: 'foto' }], likes: 2, commentCount: 1 }), post({ id: 'b', media: [{ id: 'm2', kind: 'video' }] }));
  expect(screen.getByRole('link', { name: 'O tijolo chegou, 2 reações, 1 comentário' }).getAttribute('href')).toBe('/p/a'); expect(screen.getByRole('link', { name: 'Vídeo' }).querySelector('[data-video=m2]')).toBeTruthy();
});
it('o que é sensível fica tapado, sem imagem nem texto', () => {
  const { container } = open(post({ text: 'segredo', sensitive: true, warn: 'Sangue', likes: 4, media: [{ id: 'm1', kind: 'foto' }] }));
  expect(container.querySelector('[data-foto]')).toBeNull(); expect(container.textContent).toBe('Sangue'); expect(screen.getByRole('link').getAttribute('aria-label')).not.toContain('segredo');
});
it('não inventa a contagem que a pessoa escondeu', () => {
  open(post({ text: 'Olá', likes: null })); expect(screen.getByRole('link', { name: 'Olá' })).toBeTruthy();
});
