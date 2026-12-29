// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { matchRoutes, MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NotFound from './NotFound';
import { appRoutes } from '../routes';

// Keep the real 404 recovery controls and router navigation; the authenticated
// sidebars of DeadEnd are not needed to test an anonymous synthetic path.
vi.mock('../features/society', () => ({ DeadEnd: ({ page, title, action, children }: { page: string; title: string; action: ReactNode; children: ReactNode }) => <main><h1>{page}</h1><h2>{title}</h2><p>{children}</p>{action}</main> }));
afterEach(cleanup);
function Location() { return <output>{useLocation().pathname}</output>; }
function open(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/definicoes/apoio" element={<Location />} /><Route path="/grupos" element={<Location />} /><Route path="/pesquisa" element={<Location />} /><Route path="/" element={<Location />} /><Route path="*" element={<NotFound />} /></Routes></MemoryRouter>);
}
const expectDestination = (name: string, pathname: string) => {
  const link = screen.getByRole('link', { name });
  expect(link.getAttribute('href')).toBe(pathname);
  expect(matchRoutes(appRoutes, pathname)?.at(-1)?.route.path).not.toBe('*');
  fireEvent.click(link);
  expect(screen.getByText(pathname)).toBeTruthy();
};
describe('recuperação de endereços inexistentes', () => {
  it('o endereço antigo de ajuda conduz ao apoio real, não à mesma página inexistente', () => {
    open('/ajuda');
    expectDestination('Era Ajuda?', '/definicoes/apoio');
  });
  it('um erro de escrita em ajuda também conduz ao apoio', () => {
    open('/ajud');
    expectDestination('Era Ajuda?', '/definicoes/apoio');
  });
  it('mantém a recuperação da designação alternativa comunidades', () => {
    open('/comunidades');
    expectDestination('Era Comunidades?', '/grupos');
  });
  it('permite pesquisar mesmo quando existe uma sugestão', () => {
    open('/ajuda');
    expectDestination('Pesquisar', '/pesquisa');
  });
  it('um erro de escrita em pesquisa oferece só um destino para pesquisar', () => {
    open('/pesqusa');
    const links = screen.getAllByRole('link').filter(a => a.getAttribute('href') === '/pesquisa');
    expect(links).toHaveLength(1);
    expectDestination('Pesquisar', '/pesquisa');
  });
  it('um endereço desconhecido oferece a pesquisa e o início', () => {
    open('/xyzqwert');
    expect(screen.getByRole('link', { name: 'Pesquisar' }).getAttribute('href')).toBe('/pesquisa');
    expect(screen.getByRole('link', { name: 'Ir para o início' }).getAttribute('href')).toBe('/');
  });
});
