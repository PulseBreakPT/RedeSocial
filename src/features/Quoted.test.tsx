import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Person, Post } from '../../core/types';
const { url } = vi.hoisted(() => ({ url: () => '/foto.jpg' }));
vi.mock('../ui/media-url', () => ({ useMediaUrl: url }));
import { queryClient } from '../api/queries';
import { Quoted } from './Quoted';

beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const post = (extra: Partial<Post>): Post => ({ id: 'p', author: { id: 'a', handle: 'a', name: 'Autora', tone: 0 } as Person, at: Date.now(), text: '', media: [], ...extra } as Post);
const foto = (id: string) => ({ id, kind: 'foto', alt: `Foto ${id}` }) as Post['media'][number];
const show = (p: Post | null, plain = false) => render(<QueryClientProvider client={queryClient}><MemoryRouter><Quoted post={p} plain={plain} /></MemoryRouter></QueryClientProvider>);

it('mostra as fotografias da publicação citada e quantas faltam', () => {
  show(post({ text: 'Na praia', media: [foto('1'), foto('2'), foto('3')] }));
  expect(screen.getByRole('link').getAttribute('href')).toBe('/p/p');
  expect(screen.getAllByRole('img', { name: /^Foto/ })).toHaveLength(2); expect(screen.getByText('+1')).toBeTruthy();
});
it('respeita o aviso de conteúdo: nem a fotografia nem o texto tapado aparecem', () => {
  show(post({ text: 'Texto tapado', warn: 'Fala de luto', sensitive: true, media: [foto('1')] }));
  expect(screen.queryByRole('img', { name: 'Foto 1' })).toBeNull(); expect(screen.queryByText('Texto tapado')).toBeNull(); expect(screen.getByText('Fala de luto')).toBeTruthy();
});
it('enquanto se escreve não é uma ligação, e uma publicação apagada diz que já não está cá', () => {
  show(post({ text: 'Olá' }), true); expect(screen.queryByRole('link')).toBeNull(); cleanup();
  show(null); expect(screen.getByText('Esta publicação já não está cá.')).toBeTruthy();
});
