// @vitest-environment jsdom
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { act,cleanup,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
import { rpc } from '../api/backend';
import type { Chat } from "../../core/types";
import { q } from '../api/queries';
import { Share } from './SharePanel';
vi.mock('../api/backend',async original=>({...await original<typeof import('../api/backend')>(),rpc:vi.fn()}));
vi.mock('../lib/touch',async original=>({...await original<typeof import('../lib/touch')>(),feel:vi.fn()}));
vi.mock('../ui/toast',()=>({toast:vi.fn()}));
const chats=[{id:'a',name:'Conversa A',canWrite:true,isGroup:true,people:[],tone:0},{id:'b',name:'Conversa B',canWrite:true,isGroup:true,people:[],tone:0},{id:'c',name:'Conversa C',canWrite:true,isGroup:true,people:[],tone:0}];
const check=(n:string)=>screen.getByRole<HTMLInputElement>('checkbox',{name:new RegExp('^Conversa '+n+'(?:,|$)')});
const message=()=>screen.getByRole<HTMLInputElement>('textbox',{name:'Juntar uma mensagem (opcional)'});
const submit=()=>fireEvent.submit(message().closest('form')!);
const sends=()=>vi.mocked(rpc).mock.calls.filter(([op])=>op==='sendMessage');
beforeEach(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
 vi.stubGlobal('matchMedia',vi.fn().mockReturnValue({matches:false}));
});
afterEach(()=>{cleanup();vi.resetAllMocks();vi.unstubAllGlobals();});
function open(){
 const close=vi.fn(),client=new QueryClient({defaultOptions:{queries:{staleTime:Infinity}}});
 client.setQueryData(q('getChats').queryKey,chats as unknown as Chat[]);client.setQueryData(q('getPeople').queryKey,[]);
 render(<QueryClientProvider client={client}><Share url="/p/sintetico" post="sintetico" onClose={close}/></QueryClientProvider>);
 ['A','B','C'].forEach(n=>fireEvent.click(check(n)));fireEvent.change(message(),{target:{value:'Mensagem fictícia'}});
 return close;
}
it('não repete a primeira conversa confirmada após falha do segundo destino',async()=>{
 vi.mocked(rpc).mockResolvedValueOnce({} as never).mockRejectedValueOnce(new Error('Ligação interrompida.'));
 const close=open();submit();await waitFor(()=>expect(sends()).toHaveLength(2));
 await waitFor(()=>expect(message().matches(':disabled')).toBe(false));
 expect(check('A').checked).toBe(false);expect(check('A').disabled).toBe(true);
 expect(check('B').checked).toBe(false);expect(check('B').disabled).toBe(true);expect(check('B').getAttribute('aria-label')).toContain('Por confirmar');
 expect(check('C').checked).toBe(true);expect(close).not.toHaveBeenCalled();expect(message().value).toBe('Mensagem fictícia');
 expect(screen.getByRole('alert').textContent).toContain('Não foi possível confirmar');vi.mocked(rpc).mockResolvedValueOnce({} as never);
 submit();await waitFor(()=>expect(sends()).toHaveLength(3));await waitFor(()=>expect(check('C').disabled).toBe(true));
 expect(close).not.toHaveBeenCalled();expect(screen.getByRole('alert').textContent).toContain('Não foi possível confirmar');
 expect(sends().map(c=>(c[1] as {chat:string}).chat)).toEqual(['a','b','c']);
});
it('mantém destinatários e texto fixos durante o lote, sem pedido concorrente',async()=>{
 let finish!:(v:unknown)=>void;
 vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}) as never).mockResolvedValue({} as never);
 const close=open();submit();submit();await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(check('B').matches(':disabled')).toBe(true);expect(message().matches(':disabled')).toBe(true);
 await act(async()=>finish({}));await waitFor(()=>expect(close).toHaveBeenCalledTimes(1));
 expect(sends()).toHaveLength(3);
});

it('sair durante a primeira resposta não envia os restantes destinos',async()=>{
 let finish!:(v:unknown)=>void;
 vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}) as never).mockResolvedValue({} as never);
 const close=open();submit();await waitFor(()=>expect(sends()).toHaveLength(1));
 fireEvent.click(screen.getByRole('button',{name:'Fechar'}));expect(close).toHaveBeenCalledTimes(1);
 await act(async()=>finish({}));expect(sends()).toHaveLength(1);expect(close).toHaveBeenCalledTimes(1);
});
