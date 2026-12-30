// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
import { Mosaic } from './Mosaic';

vi.mock('../ui/media-url', () => ({ useMediaUrl: (id?: string) => id && id !== 'ausente' ? 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E' : undefined }));
const author = { id: 'autor-teste', name: 'Pessoa teste', handle:'teste', tone:0, floor:0 };
const post = (id: string, text: string, alt?: string, mediaId = 'ficheiro-sintetico') => ({ id, author, text, media: [{ id:mediaId, kind:'foto', alt }], likes:0, commentCount:0 }) as Post;
function open(posts: Post[]) { render(<MemoryRouter><Mosaic posts={posts} /></MemoryRouter>); }
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('Mosaico de publicações: conservar a descrição fornecida pelo autor', () => {
  it('uma publicação só com fotografia é identificável pelo texto alternativo real', () => {
    open([post('um', '', 'Paisagem fictícia com duas árvores')]);
    const link = screen.getByRole('link', { name:'Pessoa teste: Paisagem fictícia com duas árvores' });
    expect(link.getAttribute('href')).toBe('/p/um');
    expect(screen.getByRole('img', { name:'Paisagem fictícia com duas árvores' })).toBeTruthy();
  });
  it('com legenda e imagem usa o nome visível e a descrição alternativa como contexto distinto', () => {
    open([post('dois', 'Passeio de ensaio', 'Paisagem fictícia com um rio')]);
    const link = screen.getByRole('link', { name:'Pessoa teste: Passeio de ensaio', description:'Paisagem fictícia com um rio' });
    expect(link.getAttribute('href')).toBe('/p/dois');
    expect(screen.getByRole('img', { name:'Paisagem fictícia com um rio' })).toBeTruthy();
  });
  it('mantém a descrição longa e cada referência acessível ligada à sua própria fotografia', () => {
    const long = 'Descrição fictícia e completa de um cenário de teste. '.repeat(4).trim();
    open([post('cinco','',long), post('seis','Outra legenda','Outra descrição fictícia')]);
    const first = screen.getByRole('link',{ name:/^Pessoa teste: Descrição fictícia/,description:long });
    const second = screen.getByRole('link',{ name:'Pessoa teste: Outra legenda',description:'Outra descrição fictícia' });
    expect(first.getAttribute('aria-describedby')).not.toBe(second.getAttribute('aria-describedby'));
    expect(first.getAttribute('href')).toBe('/p/cinco');
    expect(second.getAttribute('href')).toBe('/p/seis');
  });
  it('não inventa descrições quando não existem', () => {
    open([post('tres', '')]);
    const link = screen.getByRole('link', { name:'Pessoa teste: Publicação de Pessoa teste' });
    expect(link.getAttribute('href')).toBe('/p/tres');
    expect(link.getAttribute('aria-describedby')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
  });
  it('a fotografia ainda não carregada conserva a descrição do autor', () => {
    open([post('quatro','Texto sintético','Descrição fictícia','ausente')]);
    expect(screen.getByRole('link',{ name:'Pessoa teste: Texto sintético',description:'Descrição fictícia' })).toBeTruthy();
    expect(screen.getByRole('img',{name:'Descrição fictícia'})).toBeTruthy();
  });
  it('o que pode incomodar fica tapado: nem imagem, nem descrição, nem texto', () => {
    const hidden = { ...post('sete','Texto a tapar','Descrição a tapar'), sensitive:true };
    open([{ ...hidden, warn:'Ferida' }, { ...hidden, id:'oito', words:{ lines:['Palavras a tapar'], tone:1, style:'eco' } } as Post]);
    expect(screen.getByRole('link',{ name:'Pessoa teste: Ferida' }).getAttribute('href')).toBe('/p/sete');
    expect(screen.getByRole('link',{ name:'Pessoa teste: Pode incomodar alguém' }).getAttribute('href')).toBe('/p/oito');
    expect(screen.queryByRole('img')).toBeNull(); expect(document.body.innerHTML).not.toContain('a tapar');
  });
});
