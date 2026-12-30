import {QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router';
import {afterEach, expect, it, vi} from 'vitest';
import type {Chat, Me, Message} from '../../core/types';
import {q, queryClient} from '../api/queries';
const {rpc,toast}=vi.hoisted(()=>({rpc:vi.fn(),toast:vi.fn()}));
vi.mock('../api/backend',async real=>({...await real<typeof import('../api/backend')>(),rpc}));
vi.mock('../ui/toast',async real=>({...await real<typeof import('../ui/toast')>(),toast}));
vi.mock('./Bubble',()=>({Bubble:({m,found}: {m:Message;found:boolean})=><div data-id={m.id} data-found={found? 'sim':'nao'}>{m.text}</div>,SecretBodyView:()=>null}));
const me={id:'eu-teste',name:'Pessoa fictícia',settings:{}} as Me;
const chat:Chat={id:'chat-teste',name:'Conversa teste',kind:'conversa',isGroup:true,people:[],lists:[],tone:0,unread:0,mentioned:false,muted:false,pinned:false,archived:false,locked:false,request:false,vanish:0,secret:false,admin:false,canWrite:false,pins:[{id:'antiga-a',text:'Citada A'},{id:'antiga-b',text:'Citada B'}],nicks:{},members:2,closed:false,own:false,can:{},ask:false,canAll:false};
const msg=(id:string)=>({id,from:{id:'outro'},at:Date.now(),kind:'texto',text:id,mine:false,deleted:false} as Message);
const recent={items:[msg('recente')],next:'recente'},older={items:[msg('antiga-a'),msg('antiga-b'),msg('recente')]};
function later<T>(){let resolve!:(v:T)=>void,reject!:(e:Error)=>void;const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
const slow={timeout:10000};
async function draw(get:(take:number)=>Promise<unknown>,writable=false){
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));vi.stubGlobal('ResizeObserver',class{observe(){} disconnect(){}});vi.stubGlobal('CSS',{escape:(s:string)=>s});
 HTMLElement.prototype.scrollBy=vi.fn();queryClient.setQueryData(q('getMe').queryKey,me);rpc.mockImplementation((op,input)=>op==='getChat'?Promise.resolve(writable?{...chat,canWrite:true}:chat):op==='getMessages'?get(input.take):Promise.resolve([]));
 const {Thread}=await import('./Thread');render(<QueryClientProvider client={queryClient}><MemoryRouter><Thread id={chat.id} header={()=>null}/></MemoryRouter></QueryClientProvider>);await screen.findByText('recente',{},slow);
}
afterEach(()=>{cleanup();queryClient.clear();vi.clearAllMocks();vi.unstubAllGlobals();});
it('o toque mais recente durante carregamento de mensagens antigas é o alvo efetivamente localizado',async()=>{
 const pending=later<typeof older>();await draw(take=>take===60?Promise.resolve(recent):pending.promise);
 fireEvent.click(screen.getByRole('button',{name:'Mensagem fixada: Citada A'}));await waitFor(()=>expect(rpc.mock.calls.some(([op,i])=>op==='getMessages'&&i.take===180)).toBe(true),slow);
 fireEvent.click(screen.getByRole('button',{name:'Mensagem fixada: Citada B'}));await act(async()=>pending.resolve(older));
 await waitFor(()=>expect(screen.getByText('antiga-b').getAttribute('data-found')).toBe('sim'),slow);expect(screen.getByText('antiga-a').getAttribute('data-found')).toBe('nao');
},45000);
it('avisa quando a mensagem não está disponível, sem continuar a fazer pedidos',async()=>{
 await draw(async()=>({items:recent.items}));fireEvent.click(screen.getByRole('button',{name:'Mensagem fixada: Citada A'}));
 expect(toast).toHaveBeenCalledWith('Não foi possível localizar esta mensagem nas mensagens disponíveis.');expect(rpc.mock.calls.filter(([op])=>op==='getMessages')).toHaveLength(1);
});
it('avisa e termina o salto se a consulta de mensagens antigas falhar',async()=>{
 const pending=later<typeof older>();let attempts=0;await draw(take=>take===60?Promise.resolve(recent):++attempts===1?pending.promise:Promise.resolve(older));fireEvent.click(screen.getByRole('button',{name:'Mensagem fixada: Citada A'}));
 await waitFor(()=>expect(rpc.mock.calls.some(([op,i])=>op==='getMessages'&&i.take===180)).toBe(true),slow);await act(async()=>pending.reject(new Error('Rede indisponível')));
 await waitFor(()=>expect(toast).toHaveBeenCalledWith('Não foi possível carregar as mensagens para localizar esta mensagem. Tenta novamente.'),slow);
 expect(rpc.mock.calls.filter(([op])=>op==='getMessages')).toHaveLength(2);
 fireEvent.click(screen.getByRole('button',{name:'Mensagem fixada: Citada B'}));
 await waitFor(()=>expect(screen.getByText('antiga-b').getAttribute('data-found')).toBe('sim'),slow);
 expect(rpc.mock.calls.filter(([op])=>op==='getMessages')).toHaveLength(3);
});
it('termina o salto ao atingir o limite existente de mensagens carregadas',async()=>{
 await draw(async()=>recent);fireEvent.click(screen.getByRole('button',{name:'Mensagem fixada: Citada A'}));
 await waitFor(()=>expect(toast).toHaveBeenCalledWith('Não foi possível localizar esta mensagem nas mensagens disponíveis.'),slow);
 expect(rpc.mock.calls.filter(([op])=>op==='getMessages').map(([,i])=>i.take)).toEqual([60,180,540,1500]);
},45000);

it('marca texto recém escrito para a confirmação de troca antes de guardar o rascunho',async()=>{
 const guard=await import('../lib/accountDraftGuard'),spy=vi.spyOn(guard,'markDraftActivity');await draw(async()=>recent,true);const field=await screen.findByRole('textbox',{name:'Escreve uma mensagem'},slow);
 fireEvent.change(field,{target:{value:'Texto só para teste'}});expect(spy).toHaveBeenCalledWith(expect.any(Number),expect.any(Symbol),me.id,true);cleanup();expect(spy).toHaveBeenLastCalledWith(expect.any(Number),expect.any(Symbol),me.id,false);spy.mockRestore();
},45000);
