import { ADMIN_SECTIONS } from './features/admin/sections';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { auth, connect } from './api/backend';
import { authQuery, queryClient } from './api/queries';
import { Shell } from './layout/Shell';
import { appRoutes, entryRoute } from './routes';

// O jsdom não tem disposição nem <dialog> modal: só o mínimo para a aplicação correr.
beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); vi.stubGlobal('scrollTo', () => {}); Element.prototype.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect();
});
afterEach(cleanup);
async function open(path: string, signedIn = true) {
  if (signedIn) await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' });
  await queryClient.fetchQuery(authQuery); const router = createMemoryRouter([entryRoute, { path: '/', Component: Shell, children: appRoutes }], { initialEntries: [path] });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>); return router;
}
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } }), slow = { timeout: 15000 };

it('cria conta e volta à página que se queria abrir', async () => {
  const router = await open('/grupos', false); type(await screen.findByLabelText('Nome', {}, slow), 'Zé Conceição'); expect(screen.getByLabelText<HTMLInputElement>(/Nome de utilizador/).value).toBe('ze.conceicao');
  type(screen.getByLabelText(/Data de nascimento/), '1990-05-01'); fireEvent.click(screen.getByRole('button', { name: 'Criar conta' })); await screen.findByRole('heading', { name: 'Comunidades', level: 1 }, slow); expect(router.state.location.pathname).toBe('/grupos');
}, 20_000);
it('publica e reage', async () => {
  const router = await open('/?publicar=1'); const box = await screen.findByRole('dialog', { name: 'Criar publicação' }, slow); type(within(box).getByLabelText('Texto da publicação'), 'Isto é um teste'); fireEvent.click(within(box).getByRole('button', { name: 'Publicar' }));
  const card = await waitFor(() => { const a = screen.getByText('Isto é um teste', { selector: 'article *' }).closest('article'); expect(a).toBeTruthy(); return a!; }, slow); fireEvent.click(within(card).getByRole('button', { name: 'Gosto' })); await waitFor(() => expect(within(card).getByRole('button', { name: 'Gosto', pressed: true })).toBeTruthy(), slow); expect(router.state.location.pathname).toBe('/');
  fireEvent.click(within(card).getByText('Isto é um teste')); await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/p\//), slow);
}, 20_000);
it.each([['/definicoes', 'Definições'], ['/definicoes/privacidade', 'Privacidade'], ['/carteira', 'Página não encontrada'], ['/mercado', 'Página não encontrada'], ['/mercado/encomendas', 'Página não encontrada'], ['/moderacao', 'Moderação'], ['/administracao', 'Administração'], ['/eventos', 'Eventos'], ['/pergunta', /\?$/], ['/nao-existe', 'Página não encontrada']])('abre %s', async (path, title) => { await open(path); await screen.findByRole('heading', { name: title, level: 1 }, slow); }, 20_000);
it('o painel da equipa é uma página à parte e volta ao site', async () => {
  const router = await open('/administracao'); await screen.findByRole('navigation', { name: 'Secções do painel' }, slow); expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).toBeNull(); expect(screen.queryByRole('navigation', { name: 'Acessos principais' })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Voltar ao site' })); await screen.findAllByRole('navigation', { name: 'Navegação principal' }, slow); expect(router.state.location.pathname).toBe('/');
}, 20_000);
it('navegação e publicação não oferecem áreas comerciais', async () => {
  await open('/?publicar=1');
  const box = await screen.findByRole('dialog', { name: 'Criar publicação' }, slow);
  expect(screen.queryByRole('link', { name: 'Mercado' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Carteira e estúdio' })).toBeNull();
  expect(within(box).queryByLabelText('Parceria paga com')).toBeNull();
  expect(within(box).queryByLabelText('Vender por (€)')).toBeNull();
}, 20_000);

it('carrega todas as secções do backoffice através das rotas reais', async () => {
 const router=await open('/administracao'); await screen.findByRole('navigation',{name:'Secções do painel'},slow);
 for(const section of ADMIN_SECTIONS){
  await act(async()=>{await router.navigate(section.id==='inicio'?'/administracao':`/administracao?ver=${section.id}`);});
  await waitFor(()=>expect(document.querySelector('.ax-context h2')?.textContent,section.id).toBe(section.label),slow);
  await waitFor(()=>{const main=document.querySelector('.ax-room');expect(main?.querySelector(`[data-admin-section="${section.id}"]`)?.children.length,section.id).toBeGreaterThan(0);expect(main?.textContent,section.id).not.toContain('Não tens a permissão necessária');},slow);
 }
}, 120_000);

it('atalhos de criação e pesquisa da barra móvel usam as funções e rotas reais', async()=>{
 const router=await open('/');
 const dock=await waitFor(()=>{const n=document.querySelector<HTMLElement>('.largo-dock');expect(n).toBeTruthy();return n!;},slow);
 fireEvent.click(within(dock).getByRole('button',{name:'Criar publicação'}));
 const actions=await screen.findByRole('dialog',{name:'Criar'},slow);expect(within(actions).getByRole('button',{name:'Fotografia'})).toBeTruthy();fireEvent.click(within(actions).getByRole('button',{name:'Fechar atalhos'}));
 fireEvent.click(within(dock).getByRole('button',{name:'Pesquisar no Largo'}));const search=await screen.findByRole('dialog',{name:'Pesquisar'},slow);type(within(search).getByLabelText('O que procuras?'),'  Faro   hoje  ');fireEvent.click(within(search).getByRole('button',{name:'Executar pesquisa'}));await waitFor(()=>expect(router.state.location.pathname).toBe('/pesquisa'),slow);expect(new URLSearchParams(router.state.location.search).get('q')).toBe('Faro hoje');
},20000);

it('Ctrl K abre a paleta e permite executar uma ação com o teclado',async()=>{
 const router=await open('/');await screen.findByRole('navigation',{name:'Navegação principal'},slow);fireEvent.keyDown(window,{key:'k',ctrlKey:true});const box=await screen.findByRole('dialog',{name:'Ir diretamente'},slow);const search=within(box).getByLabelText('Pesquisar comandos');type(search,'eventos');fireEvent.keyDown(search,{key:'Enter'});await waitFor(()=>expect(router.state.location.pathname).toBe('/eventos'),slow);
},20000);

it('separa pesquisa e menu na navegação e evita duplicar o título das páginas comuns',async()=>{
 const router=await open('/definicoes');await screen.findByRole('heading',{name:'Definições',level:1},slow);const dock=await waitFor(()=>{const e=document.querySelector<HTMLElement>('.largo-dock');expect(e).toBeTruthy();return e!;},slow);expect(dock.dataset.active).toBe('menu');expect(document.querySelector('[data-compacta]')).toBeNull();await act(async()=>{await router.navigate('/pesquisa');});await waitFor(()=>expect(dock.dataset.active).toBe('search'),slow);expect(within(dock).getByRole('button',{name:'Pesquisar no Largo'}).getAttribute('aria-current')).toBe('page');
},20000);
