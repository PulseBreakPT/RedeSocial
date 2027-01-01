import {QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {createMemoryRouter, RouterProvider} from 'react-router';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import type {Chat,Notice,Person} from '../../core/types';
import {auth,connect} from '../api/backend';
import {authQuery,q,queryClient} from '../api/queries';
import {bareTitle} from '../lib/titulo';
import {Shell} from './Shell';
import {entryRoute} from '../routes';
const slow={timeout:15000};
const chat:Chat={id:'chat-teste',name:'Conversa teste',kind:'conversa',isGroup:true,people:[],lists:[],tone:0,unread:101,mentioned:false,muted:false,pinned:false,archived:false,locked:false,request:false,vanish:0,secret:false,admin:false,canWrite:false,pins:[],nicks:{},members:2,closed:false,own:false,can:{},ask:false,canAll:false};
const person:Person & {mutual:number}={id:'pedido-teste',handle:'pedido.teste',name:'Pedido fictício',tone:0,online:false,verified:false,bio:'',friendship:'recebido',following:false,followsMe:false,close:false,mutual:0};
const notices:Notice[]=Array.from({length:101},(_,i)=>({id:`aviso-${i}`,kind:'gosto',who:[],more:0,at:Date.now(),read:false,href:'/p/teste'}));
function seed(zero=false){queryClient.setQueryData(q('getChats').queryKey,zero?[]:[chat,{...chat,id:'silenciada',muted:true,unread:5},{...chat,id:'arquivada',archived:true,unread:8}]);queryClient.setQueryData(q('getNotices').queryKey,zero?[]:notices);queryClient.setQueryData(q('getPeople').queryKey,zero?[]:[person]);}
beforeEach(async()=>{
 document.head.insertAdjacentHTML('beforeend','<style>[popover]{display:block!important}</style>');
 vi.stubGlobal('IntersectionObserver',class{observe(){} disconnect(){} unobserve(){}});vi.stubGlobal('ResizeObserver',class{observe(){} disconnect(){} unobserve(){}});vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));vi.stubGlobal('scrollTo',()=>{});Element.prototype.scrollTo=()=>{};Element.prototype.scrollIntoView=()=>{};
 HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
 localStorage.clear();sessionStorage.clear();queryClient.clear();await connect();
});
afterEach(()=>{cleanup();queryClient.clear();vi.unstubAllGlobals();});
async function draw(signedIn=true){if(signedIn)await auth('register',{name:'Pessoa Teste',handle:'pessoa.t',birth:'1990-05-01'});await queryClient.fetchQuery(authQuery);seed();const router=createMemoryRouter([entryRoute,{path:'/',Component:Shell,children:[{path:'definicoes',element:<p>Conteúdo sintético</p>}]}],{initialEntries:['/definicoes']});render(<QueryClientProvider client={queryClient}><RouterProvider router={router}/></QueryClientProvider>);}
it('expõe as contagens completas, não o limite visual, no desktop, mobile e menu',async()=>{
 await draw();const side=await screen.findByRole('navigation',{name:'Navegação principal'},slow),mobile=await screen.findByRole('navigation',{name:'Acessos principais'},slow);
 await act(async()=>seed());
 await within(side).findByRole('link',{name:'Mensagens (101 por ler)'},slow);
 expect(within(side).getByRole('link',{name:'Mensagens (101 por ler)'})).toBeTruthy();/* As notificações estão só no sino, no topo. */expect(screen.getAllByRole('link',{name:'Notificações (101 por ver)'})).toHaveLength(1);expect(within(side).queryByRole('link',{name:/^Notificações/})).toBeNull();expect(within(side).getByRole('button',{name:'Menu (1 pedido de amizade)'})).toBeTruthy();
 expect(within(mobile).getByRole('link',{name:'Mensagens (101 por ler)'})).toBeTruthy();fireEvent.click(within(mobile).getByRole('button',{name:'Menu (1 pedido de amizade)'}));
 const menu=await screen.findByRole('menu',{name:'Menu',hidden:true},slow),amigos=await within(menu).findByRole('menuitem',{name:'Amigos, 1 pedido de amizade',hidden:true},slow);for(const k of ['Pessoa Teste','Comunidades','Eventos','Guardados','Definições'])expect(within(menu).getByRole('menuitem',{name:new RegExp(`^${k}`),hidden:true})).toBeTruthy();
 fireEvent.click(amigos);expect(within(menu).getByRole('menuitem',{name:'Pedidos, 1 por responder',hidden:true}).getAttribute('href')).toBe('/amigos?ver=pedidos');fireEvent.click(within(menu).getByRole('menuitem',{name:'Voltar',hidden:true}));fireEvent.click(within(menu).getByRole('menuitem',{name:/^Conta/,hidden:true}));expect(within(menu).getByRole('menuitem',{name:'Sair',hidden:true})).toBeTruthy();
},45000);
it('na barra de baixo as mensagens trazem o número, e o separador do navegador também',async()=>{
 document.head.innerHTML='<title>Lusorae</title>';await draw();const mobile=await screen.findByRole('navigation',{name:'Acessos principais'},slow);await act(async()=>seed());
 const tab=await within(mobile).findByRole('link',{name:'Mensagens (101 por ler)'},slow);expect(tab.querySelector('[data-conta]')?.textContent).toBe('99+');
 expect(document.title).toBe('(99+) Lusorae');document.title='Amigos | Lusorae';await vi.waitFor(()=>expect(document.title).toBe('(99+) Amigos | Lusorae'),slow);expect(bareTitle()).toBe('Amigos | Lusorae');
 await act(async()=>seed(true));await vi.waitFor(()=>expect(document.title).toBe('Amigos | Lusorae'),slow);
},45000);
it('atualiza o plural e retira a contagem ao chegar a zero',async()=>{
 await draw();const side=await screen.findByRole('navigation',{name:'Navegação principal'},slow);await act(async()=>queryClient.setQueryData(q('getPeople').queryKey,[person,{...person,id:'segundo-pedido'}]));await within(side).findByRole('button',{name:'Menu (2 pedidos de amizade)'},slow);
 await act(async()=>seed(true));await within(side).findByRole('link',{name:'Mensagens'},slow);expect(screen.getAllByRole('link',{name:'Notificações'})).toHaveLength(1);expect(within(side).getByRole('button',{name:'Menu'})).toBeTruthy();
 expect(within(screen.getByRole('navigation',{name:'Acessos principais'})).getByRole('link',{name:'Mensagens'})).toBeTruthy();
},45000);
it('mostra a cara de quem escreveu, menos nas conversas trancadas, secretas e nos pedidos',async()=>{
 await draw();const side=await screen.findByRole('navigation',{name:'Navegação principal'},slow),de=(id:string,extra:Partial<Chat>={}):Chat=>({...chat,id,isGroup:false,unread:1,people:[{...person,id:`p-${id}`,name:id}],...extra});
 const caras=()=>within(side).getByRole('link',{name:/^Mensagens/}).querySelectorAll('[data-cara]').length;
 await act(async()=>queryClient.setQueryData(q('getChats').queryKey,[de('a',{locked:true}),de('b',{secret:true}),de('c',{request:true}),de('d',{muted:true})]));
 await within(side).findByRole('link',{name:'Mensagens (3 por ler)'},slow);expect(caras()).toBe(0);
 await act(async()=>queryClient.setQueryData(q('getChats').queryKey,[de('a',{locked:true}),de('e'),de('f')]));
 await vi.waitFor(()=>expect(caras()).toBe(1),slow);
},45000);
it('não expõe contagens da cache sem sessão autenticada',async()=>{
 await draw(false);await screen.findByLabelText('Nome',{},slow);expect(screen.queryByRole('navigation',{name:'Navegação principal'})).toBeNull();expect(screen.queryByRole('navigation',{name:'Acessos principais'})).toBeNull();expect(screen.queryByRole('link',{name:/101 por ler|101 por ver/})).toBeNull();
},45000);
it('a tira do computador conserva os nomes e o botão Menu abre-o',async()=>{
 vi.stubGlobal('matchMedia',(q:string)=>({matches:q==='(max-width: 1240px)',addEventListener(){},removeEventListener(){}}));
 await draw();const side=await screen.findByRole('navigation',{name:'Navegação principal'},slow);
 await within(side).findByRole('link',{name:'Mensagens (101 por ler)'},slow);
 fireEvent.click(within(side).getByRole('button',{name:/^Menu/}));expect(await screen.findByRole('menu',{name:'Menu',hidden:true},slow)).toBeTruthy();
},45000);
