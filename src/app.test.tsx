import { ADMIN_SECTIONS } from './features/admin/sections';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { auth, connect } from './api/backend';
import { authQuery, queryClient } from './api/queries';
import { closeComposer } from './layout/composer-state';
import { Shell } from './layout/Shell';
import { appRoutes, entryRoute, openRoutes } from './routes';

// O jsdom não tem disposição nem <dialog> modal: só o mínimo para a aplicação correr.
beforeEach(async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); vi.stubGlobal('scrollTo', () => {}); Element.prototype.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  localStorage.clear(); sessionStorage.clear(); queryClient.clear(); await connect();
});
// A janela de publicar vive fora do React: se ficasse aberta, passava para o teste seguinte.
afterEach(() => { cleanup(); closeComposer(); });
async function open(path: string, signedIn = true, basename='/') {
  if (signedIn) await auth('register', { name: 'Joana Teste', handle: 'joana.t', birth: '1990-05-01' });
  await queryClient.fetchQuery(authQuery); const router = createMemoryRouter([entryRoute, ...openRoutes, { path: '/', Component: Shell, children: appRoutes }], { initialEntries: [path], basename });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>); return router;
}
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } }), slow = { timeout: 15000 };

it('cria conta e volta à página que se queria abrir', async () => {
  const router = await open('/grupos', false); type(await screen.findByLabelText('Nome', {}, slow), 'Zé Conceição'); expect(screen.getByLabelText<HTMLInputElement>(/Nome de utilizador/).value).toBe('ze.conceicao');
  type(screen.getByLabelText(/Data de nascimento/), '1990-05-01'); fireEvent.click(screen.getByRole('checkbox', { name: /Aceito os Termos/ })); fireEvent.click(screen.getByRole('button', { name: 'Criar conta' })); await screen.findByRole('heading', { name: 'Comunidades', level: 1 }, slow); expect(router.state.location.pathname).toBe('/grupos');
}, 20_000);
it('publica e reage', async () => {
  const router = await open('/?publicar=1'); const box = await screen.findByRole('dialog', { name: 'Criar publicação' }, slow); type(within(box).getByLabelText('Texto da publicação'), 'Isto é um teste'); fireEvent.click(within(box).getByRole('button', { name: 'Publicar' }));
  const card = await waitFor(() => { const a = screen.getByText('Isto é um teste', { selector: 'article *' }).closest('article'); expect(a).toBeTruthy(); return a!; }, slow); fireEvent.click(within(card).getByRole('button', { name: 'Gosto' })); await waitFor(() => expect(within(card).getByRole('button', { name: 'Gosto, 1 reação', pressed: true })).toBeTruthy(), slow); expect(router.state.location.pathname).toBe('/');
  fireEvent.click(within(card).getByText('Isto é um teste')); await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/p\//), slow);
}, 20_000);
it('as novidades propõem comunidades, que dá para recusar e onde se entra sem sair dali', async () => {
  await open('/grupos'); const ideas = await screen.findByRole('region', { name: 'Comunidades para ti' }, slow); expect(within(ideas).queryByText('Horta do Bairro')).toBeNull();
  fireEvent.click(within(ideas).getByRole('button', { name: 'Não sugerir Panela Ao Lume' })); await waitFor(() => expect(within(ideas).queryByText('Panela Ao Lume')).toBeNull(), slow);
  fireEvent.click(await within(ideas).findByRole('button', { name: 'Juntar-me' }, slow)); await within(ideas).findByRole('button', { name: 'És membro' }, slow);
}, 20_000);
it('no encontro, convidar está à vista e a conversa aparece a quem vai', async () => {
  await open('/eventos'); fireEvent.click((await screen.findAllByRole('link', { name: 'Concerto na sala pequena' }, slow))[0]!); await screen.findByRole('heading', { name: 'Concerto na sala pequena', level: 1 }, slow);
  const ask = await screen.findByRole('button', { name: 'Convidar' }, slow); expect(screen.getByRole('button', { name: 'Partilhar' })).toBeTruthy(); expect(screen.queryByRole('button', { name: /^Conversa/ })).toBeNull();
  fireEvent.click(ask); fireEvent.click(within(await screen.findByRole('dialog', { name: 'Convidar para Concerto na sala pequena' }, slow)).getByRole('button', { name: 'Fechar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Vou' })); await screen.findByRole('button', { name: /^Conversa/ }, slow);
}, 20_000);
it('publica numa comunidade a partir das novidades, depois de escolher em qual', async () => {
  await open('/grupos'); fireEvent.click(await screen.findByRole('button', { name: 'Conta a uma comunidade' }, slow)); const pick = await screen.findByRole('dialog', { name: 'Publicar em que comunidade?' }, slow);
  expect(within(pick).queryByText('Panela Ao Lume')).toBeNull(); fireEvent.click(within(pick).getByRole('button', { name: /Código às Claras/ }));
  const box = await screen.findByRole('dialog', { name: 'Publicar em Código às Claras' }, slow); type(within(box).getByLabelText('Texto da publicação'), 'Olá a quem programa'); fireEvent.click(within(box).getByRole('button', { name: 'Publicar' })); fireEvent.click(await screen.findByRole('button', { name: 'Alinho nestas regras' }, slow));
  await waitFor(() => { const card = screen.getByText('Olá a quem programa', { selector: 'article *' }).closest('article')!; expect(within(card).getAllByText('Código às Claras').length).toBeGreaterThan(0); }, slow);
}, 20_000);
it.each([['/definicoes', 'Definições'], ['/definicoes/privacidade', 'Privacidade'], ['/carteira', 'Página não encontrada'], ['/mercado', 'Página não encontrada'], ['/mercado/encomendas', 'Página não encontrada'], ['/moderacao', 'Moderação'], ['/administracao', 'Administração'], ['/eventos', 'Eventos'], ['/pergunta', 'Pergunta do dia'], ['/nao-existe', 'Página não encontrada']])('abre %s', async (path, title) => { await open(path); await screen.findByRole('heading', { name: title, level: 1 }, slow); if (title === 'Página não encontrada') /* O número de avisos por ver entra no título assim que chega, antes ou depois disto. */ expect(document.title).toMatch(/^(\(\d+\) )?Página não encontrada \| Lusorae$/); }, 20_000);
it('a pergunta do dia vem em destaque e responde-se dali', async () => {
  await open('/pergunta'); await screen.findByRole('heading', { name: /\?$/, level: 2 }, slow); fireEvent.click(screen.getByRole('button', { name: /Escreve a tua resposta/ })); await screen.findByRole('dialog', { name: 'Pergunta do dia' }, slow);
}, 20_000);
it('o painel da equipa é uma página à parte e volta ao site', async () => {
  const router = await open('/administracao'); await screen.findByRole('navigation', { name: 'Secções do painel' }, slow); expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).toBeNull(); expect(screen.queryByRole('navigation', { name: 'Acessos principais' })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Voltar ao Lusorae' })); await screen.findAllByRole('navigation', { name: 'Navegação principal' }, slow); expect(router.state.location.pathname).toBe('/');
}, 20_000);
it('uma sessão válida no arranque Android não desenha o formulário de entrada', async () => {
  const appeared: string[] = [];
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node instanceof HTMLElement && (node.matches('form') || node.querySelector('form'))) appeared.push(node.textContent ?? '');
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  try {
    const router = await open('/entrar');
    await screen.findByRole('navigation', { name: 'Acessos principais' }, slow);
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByLabelText('Palavra-passe')).toBeNull();
    expect(appeared.some(text => text.includes('Cria a tua conta') || text.includes('Que bom ver-te outra vez'))).toBe(false);
  } finally { observer.disconnect(); }
}, 20_000);
it('uma sessão sem conta apresenta a entrada normalmente', async () => {
  const router = await open('/entrar', false);
  await screen.findByLabelText('Nome', {}, slow);
  expect(router.state.location.pathname).toBe('/entrar');
  expect(screen.queryByRole('navigation', { name: 'Acessos principais' })).toBeNull();
}, 20_000);
it('as contas deste aparelho aparecem numa lista, sem pontinhos soltos', async () => {
  await open('/entrar?outra=1'); const one = await screen.findByRole('button', { name: /@joana\.t/ }, slow); expect(one.closest('li')?.parentElement?.tagName).toBe('UL');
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

it('o recurso web de apagamento é acessível sem conta e encaminha para entrada sem criação de conta',async()=>{
 const router=await open('/apagar-conta',false);
 await screen.findByRole('heading',{name:/Apagar conta e dados — Lusorae/,level:1},slow);
 expect(screen.queryByLabelText('Nome de utilizador a apagar')).toBeNull();
 fireEvent.click(screen.getByRole('link',{name:'Entrar para apagar a conta'}));
 await screen.findByLabelText('Email, telemóvel ou nome de utilizador',{},slow);
 expect(router.state.location.pathname).toBe('/entrar');expect(router.state.location.search).toBe('?apagar=1');
 expect(screen.queryByRole('button',{name:'Criar conta'})).toBeNull();
},20000);
it('permite apagar uma conta sintética diretamente no navegador após confirmação explícita, não por abrir a ligação',async()=>{
 await open('/apagar-conta');
 const input=await screen.findByLabelText('Nome de utilizador a apagar',{},slow);
 const submit=screen.getByRole<HTMLButtonElement>('button',{name:'Apagar conta de demonstração'});
 expect(submit.disabled).toBe(true);
 type(input,'outro-utilizador');expect(submit.disabled).toBe(true);
 expect((await auth('state')).me).toBeDefined();
 type(input,'joana.t');expect(submit.disabled).toBe(false);fireEvent.click(submit);
 await screen.findByRole('heading',{name:'Apagamento confirmado'},slow);
 expect((await auth('state')).accounts.some(a=>a.handle==='joana.t')).toBe(false);
},20000);


it('na beta adulta, a entrada de uma conta sintética menor mostra apenas o acesso aos seus direitos',async()=>{
  await auth('register',{name:'Pessoa Teste',handle:'beta.anterior',birth:'2012-01-01'});
  const state=await queryClient.fetchQuery(authQuery);
  queryClient.setQueryData(authQuery.queryKey,{...state,methods:{...state.methods,adultBetaOnly:true}});
  const router=createMemoryRouter([entryRoute,...openRoutes,{path:'/',Component:Shell,children:appRoutes}],{initialEntries:['/']});
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router}/></QueryClientProvider>);
  await screen.findByRole('heading',{name:'Beta inicial 18+'},slow);
  expect(screen.getByRole('link',{name:'Descarregar os meus dados'}).getAttribute('href')).toBe('/definicoes/dados');
  expect(screen.getByRole('link',{name:'Apagar a minha conta'}).getAttribute('href')).toBe('/apagar-conta');
  expect(screen.queryByRole('navigation',{name:'Acessos principais'})).toBeNull();
},20000);

it('retira o filtro de publicações por ver diretamente no Início', async () => {
  await open('/');
  const trigger = await screen.findByRole('button', { name: 'Opções do Início' }, slow);
  fireEvent.click(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  // O MenuBox é importado no primeiro gesto; aguarda o menu real como nas restantes rotas.
  const item = await screen.findByText('Só o que ainda não vi', {}, slow);
  expect(item.closest('[role="menu"]')?.getAttribute('aria-label')).toBe('Opções do Início');
  fireEvent.click(item);
  const remove = await screen.findByRole('button', { name: 'Mostrar também as publicações já vistas' });
  expect(remove.textContent).toContain('Só por ver');
  fireEvent.click(remove);
  expect(screen.queryByText('Só por ver')).toBeNull();
}, 20_000);

it('filtra os contactos online e volta à lista completa', async () => {
  await open('/');
  const list = within(await screen.findByLabelText('Contactos e sugestões', {}, slow));
  const toggle = await list.findByRole('button', { name: /^\d+ online · Só amigos online$/ });
  const contacts = () => list.getAllByRole('button', { name: /^Falar com / });
  const before = contacts().length;
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(toggle.getAttribute('aria-label')).toBe('Ver todos · Só amigos online');
  expect(contacts().every(b => b.getAttribute('aria-label')?.endsWith('que está por cá'))).toBe(true);
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-pressed')).toBe('false');
  expect(contacts()).toHaveLength(before);
}, 20_000);

it('uma ligação de página não transforma parâmetros partilhados em nova publicação',async()=>{
 const router=await open('/eventos?texto=fixture-ligacao&titulo=Evento#detalhes');
 await screen.findByRole('heading',{name:'Eventos',level:1},slow);
 expect(router.state.location.pathname).toBe('/eventos');
 expect(router.state.location.search).toBe('?texto=fixture-ligacao&titulo=Evento');
 expect(router.state.location.hash).toBe('#detalhes');
 expect(screen.queryByRole('dialog',{name:'Criar publicação'})).toBeNull();
},20000);
it('retoma caminho, pesquisa e fragmento da ligação após autenticação',async()=>{
 const router=await open('/grupos?sec=fixture&texto=nao-publicar#comunidades',false);
 type(await screen.findByLabelText('Nome',{},slow),'Pessoa Teste');
 expect(router.state.location.state).toMatchObject({from:'/grupos?sec=fixture&texto=nao-publicar#comunidades'});
 type(screen.getByLabelText(/Data de nascimento/),'1990-05-01');
 fireEvent.click(screen.getByRole('checkbox', { name: /Aceito os Termos/ })); fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 await screen.findByRole('heading',{name:'Comunidades',level:1},slow);
 expect(router.state.location.pathname+router.state.location.search+router.state.location.hash).toBe('/grupos?sec=fixture&texto=nao-publicar#comunidades');
},20000);
it.each(['/','/__lusorae_review/app/'])('a partilha na raiz %s continua a abrir rascunho, sem publicar automaticamente',async(base)=>{
 const router=await open(base+'?texto=Partilha%20ficticia',true,base);
 const box=await screen.findByRole('dialog',{name:'Criar publicação'},slow);
 expect(within(box).getByLabelText<HTMLInputElement>('Texto da publicação').value).toBe('Partilha ficticia');
 expect(router.state.location.pathname).toBe(base);
 expect(router.state.location.search).toBe('');
 expect(screen.queryByText('Partilha ficticia',{selector:'article *'})).toBeNull();
},20000);

it('dá para gostar do comentário à vista no início, sem abrir a conversa', async () => {
  await open('/');
  const heart = (await screen.findAllByRole('button', { name: /^Gosto do comentário de /, pressed: false }, slow))[0]!, row = heart.closest('[data-p]')!.getAttribute('data-p');
  fireEvent.click(heart);
  const now = () => document.querySelector(`[data-p="${row}"] [data-gosto-vez]`)!;
  expect(now().getAttribute('aria-pressed')).toBe('true'); expect(screen.queryByRole('dialog', { name: /comentário/i })).toBeNull();
  await new Promise((r) => setTimeout(r, 300)); expect(now().getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(now()); expect(now().getAttribute('aria-pressed')).toBe('false');
});

it('mantém os destinos e abre uma resposta dirigida a quem comentou no início', async () => {
  await open('/');
  const nav = await screen.findByRole('navigation', { name: 'Acessos principais' }, slow);
  expect(within(nav).getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['/', '/explorar', '/mensagens']);
  expect(within(nav).getByRole('button', { name: 'Criar' })).toBeTruthy();
  const reply = (await screen.findAllByRole('button', { name: /^Responder a / }, slow)).find(b => b.closest('[data-vez]'))!;
  const name = reply.getAttribute('aria-label')!.slice('Responder a '.length);
  fireEvent.click(reply);
  const sheet = await screen.findByRole('dialog', { name: /comentário/i }, slow);
  const field = await within(sheet).findByRole('textbox', { name: /^Responde a / }, slow);
  expect(field.getAttribute('aria-label')).toContain(name.split(' ')[0]);
  expect(sheet.textContent).toContain('A responder a ' + name);
  fireEvent.click(within(sheet).getByRole('button', { name: 'Cancelar resposta' }));
  expect(within(sheet).queryByRole('button', { name: 'Cancelar resposta' })).toBeNull();
});
