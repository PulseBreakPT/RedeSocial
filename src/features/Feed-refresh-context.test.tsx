import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
import { pages, queryClient } from '../api/queries';
import { fresh } from '../layout/live';
import { back } from '../lib/back';
import { clearDraftSession } from '../lib/sessionDrafts';
const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('../api/backend',async real=>({...await real<typeof import('../api/backend')>(),rpc}));
vi.mock('./PostCard',()=>({PostCard:({post}:{post:Post})=><article>{post.text}</article>}));
const post=(id:string)=>({id,text:'Publicação sintética '+id,status:'publicado',seen:false} as Post);
const notice=(id:string)=>({post:id,who:{id:'sintetico',name:'Pessoa fictícia',tone:0}});
const deferred=()=>{let resolve!:(x:unknown)=>void,reject!:(e:Error)=>void;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});return {promise,resolve,reject};};
const button=()=>screen.getByRole('button',{name:/publicaç(?:ão|ões) nov|atualizar novidades/i});
const cache=pages('getFeed',{scope:'favoritos'}).queryKey;
const seedOther=()=>queryClient.setQueryData(cache,{pages:[{items:[post('favorita')]}],pageParams:[undefined]});
const setup=async()=>{
 const scroll=vi.fn();vi.stubGlobal('scrollTo',scroll);vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));vi.stubGlobal('IntersectionObserver',class{observe(){}disconnect(){}});
 const {Feed}=await import('./PostList');
 const view=render(<QueryClientProvider client={queryClient}><Feed scope="grupos"/></QueryClientProvider>);
 return {view,scroll,Feed};
};
afterEach(()=>{cleanup();queryClient.clear();fresh.set([]);vi.unstubAllGlobals();rpc.mockReset();back.to=undefined;});
it('indicador não apaga leitura, aviso ou cache de outro filtro enquanto espera ou quando falha; só confirma dados recebidos',async()=>{
 seedOther();const other=queryClient.getQueryData(cache),pending=deferred();
 rpc.mockResolvedValueOnce({items:[post('antiga')]}).mockImplementationOnce(()=>pending.promise).mockResolvedValueOnce({items:[post('nova'),post('antiga')]});
 fresh.set([notice('nova'),notice('outra')]);const {scroll}=await setup();await screen.findByText('Publicação sintética antiga');
 fireEvent.click(button());
 expect(scroll).not.toHaveBeenCalled();expect(screen.getByText('Publicação sintética antiga')).toBeTruthy();expect(fresh.get()).toHaveLength(2);expect(queryClient.getQueryData(cache)).toBe(other);
 await waitFor(()=>expect((button() as HTMLButtonElement).disabled).toBe(true));fireEvent.click(button());expect(rpc).toHaveBeenCalledTimes(2);
 await act(async()=>pending.reject(new Error('Rede interrompida.')));
 expect((await screen.findByRole('alert')).textContent).toContain('Rede interrompida.');expect(screen.getByText('Publicação sintética antiga')).toBeTruthy();expect(fresh.get()).toHaveLength(2);expect(scroll).not.toHaveBeenCalled();
 fireEvent.click(button());await screen.findByText('Publicação sintética nova');await waitFor(()=>expect(scroll).toHaveBeenCalledTimes(1));
 expect(fresh.get().map(n=>n.post)).toEqual(['outra']);expect(queryClient.getQueryData(cache)).toBe(other);
});
it('uma atualização da página anterior não desloca a nova página quando a pessoa troca de filtro',async()=>{
 const pending=deferred();rpc.mockResolvedValueOnce({items:[post('antiga')]}).mockImplementationOnce(()=>pending.promise).mockResolvedValueOnce({items:[post('favorita')]});
 fresh.set([notice('nova')]);const {view,scroll,Feed}=await setup();await screen.findByText('Publicação sintética antiga');fireEvent.click(button());
 view.rerender(<QueryClientProvider client={queryClient}><Feed key="outro" scope="favoritos"/></QueryClientProvider>);
 await screen.findByText('Publicação sintética favorita');await act(async()=>pending.resolve({items:[post('nova')]}));
 expect(scroll).not.toHaveBeenCalled();expect(fresh.get()).toHaveLength(1);expect(screen.getByText('Publicação sintética favorita')).toBeTruthy();
});

it('não confirma novidades quando o refetch resolve sem uma nova resposta',async()=>{
 rpc.mockResolvedValueOnce({items:[post('antiga')]});fresh.set([notice('nova')]);const {scroll}=await setup();await screen.findByText('Publicação sintética antiga');
 const refetch=vi.spyOn(queryClient,'refetchQueries').mockResolvedValue(undefined);
 try{await act(async()=>fireEvent.click(button()));expect(refetch).toHaveBeenCalledTimes(1);expect(scroll).not.toHaveBeenCalled();expect(fresh.get()).toHaveLength(1);expect(screen.getByText('Publicação sintética antiga')).toBeTruthy();}finally{refetch.mockRestore();}
});

it('resposta tardia de uma sessão anterior não reconhece novidades nem desloca a nova sessão',async()=>{
 const pending=deferred();rpc.mockResolvedValueOnce({items:[post('antiga')]}).mockImplementationOnce(()=>pending.promise);
 fresh.set([notice('nova')]);const {scroll}=await setup();await screen.findByText('Publicação sintética antiga');fireEvent.click(button());
 clearDraftSession(false);await act(async()=>pending.resolve({items:[post('nova')]}));
 expect(scroll).not.toHaveBeenCalled();expect(fresh.get()).toHaveLength(1);
});
it('se dois feeds estiverem ativos, o botão só relê o filtro onde foi acionado',async()=>{
 const pending=deferred();let groupReads=0;
 rpc.mockImplementation((op,input)=>op==='getFeed'&&input.scope==='grupos'?(++groupReads===1?Promise.resolve({items:[post('antiga')]}):pending.promise):Promise.resolve({items:[post('favorita')]}));
 fresh.set([notice('nova')]);const {view,Feed}=await setup();await screen.findByText('Publicação sintética antiga');
 view.rerender(<QueryClientProvider client={queryClient}><Feed scope="grupos"/><Feed scope="favoritos"/></QueryClientProvider>);await screen.findByText('Publicação sintética favorita');
 fireEvent.click(screen.getAllByRole('button',{name:/publicaç(ão|ões) novas?/i})[0]!);
 expect(rpc.mock.calls.filter(([op,input])=>op==='getFeed'&&input.scope==='favoritos')).toHaveLength(1);
 await act(async()=>pending.resolve({items:[post('nova')]}));expect(screen.getByText('Publicação sintética favorita')).toBeTruthy();
});
it('mudança da rota durante a leitura não confirma nem desloca, mesmo mantendo observador ativo',async()=>{
 const url=location.pathname+location.search+location.hash,historyState=history.state,pending=deferred();
 rpc.mockResolvedValueOnce({items:[post('antiga')]}).mockImplementationOnce(()=>pending.promise);
 try{
  history.replaceState({key:'inicio'},'','/');fresh.set([notice('nova')]);const {scroll}=await setup();await screen.findByText('Publicação sintética antiga');fireEvent.click(button());
  history.replaceState({key:'outro'},'','/mensagens');await act(async()=>pending.resolve({items:[post('nova')]}));
  expect(scroll).not.toHaveBeenCalled();expect(fresh.get()).toHaveLength(1);
 }finally{history.replaceState(historyState,'',url);}
});
