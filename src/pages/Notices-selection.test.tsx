import {QueryClientProvider} from '@tanstack/react-query';
import {act, cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router';
import {afterEach, expect, it, vi} from 'vitest';
import type {Me, Notice} from '../../core/types';
import {q, queryClient} from '../api/queries';
const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('../api/backend',async real=>({...await real<typeof import('../api/backend')>(),rpc}));
vi.mock('../features/people',async real=>({...await real<typeof import('../features/people')>(),Aside:()=>null}));
vi.mock('../features/notice-rows',async real=>({...await real<typeof import('../features/notice-rows')>(),Noisy:()=>null}));
const me={id:'eu-teste',name:'Pessoa fictícia',settings:{avisos:{}}} as Me;
const notices:Notice[]=['a','b'].map(id=>({id,kind:'gosto',who:[],more:0,at:Date.now(),read:false,href:`/p/teste-${id}`,text:`Exemplo ${id}`}));
const slow={timeout:10000};
function later(){let resolve!:()=>void,reject!:(e:Error)=>void;const promise=new Promise<void>((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
async function draw(read:()=>Promise<void>,account:Me=me){
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));vi.stubGlobal('ResizeObserver',class{observe(){} disconnect(){}});
 queryClient.setQueryData(q('getMe').queryKey,account);rpc.mockImplementation(op=>op==='getNotices'?Promise.resolve(notices):op==='readNotices'?read():Promise.resolve([]));
 const {default: Notices}=await import('./Notices');render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/notificacoes']}><Notices/></MemoryRouter></QueryClientProvider>);
 await screen.findByText('Exemplo a',{},slow); fireEvent.click(screen.getByRole('button',{name:'Opções das notificações'}));fireEvent.click(await screen.findByText('Escolher várias',{},slow));
 const toolbar=screen.getByRole('toolbar',{name:'O que fazer com os escolhidos'}); fireEvent.click(screen.getByText('Exemplo a').closest('a')!);
 return toolbar;
}
afterEach(()=>{cleanup();queryClient.clear();vi.clearAllMocks();vi.unstubAllGlobals();});
it('mantém a seleção durante a confirmação e permite repetir após falha, sem duplicar pedidos',async()=>{
 const first=later(),retry=later(),responses=vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(retry.promise);
 const toolbar=await draw(responses),btn=within(toolbar).getByRole<HTMLButtonElement>('button',{name:'Marcar como vistas'});
 fireEvent.click(btn);await waitFor(()=>expect(btn.disabled).toBe(true),slow);expect(btn.getAttribute('aria-busy')).toBe('true');expect(screen.getByRole('toolbar')).toBe(toolbar);expect(toolbar.textContent).toContain('1 escolhido');
 fireEvent.click(btn);expect(responses).toHaveBeenCalledTimes(1);await act(async()=>first.reject(new Error('Rede indisponível')));
 await waitFor(()=>expect(btn.disabled).toBe(false),slow);expect(toolbar.textContent).toContain('1 escolhido');
 fireEvent.click(btn);await act(async()=>retry.resolve());await waitFor(()=>expect(screen.queryByRole('toolbar')).toBeNull(),slow);
 expect(rpc.mock.calls.filter(([op])=>op==='readNotices')).toEqual([['readNotices',{ids:['a']}],['readNotices',{ids:['a']}]]);
},30000);
it('uma seleção posterior não desaparece quando termina o pedido anterior',async()=>{
 const first=later(),toolbar=await draw(()=>first.promise);const btn=within(toolbar).getByRole('button',{name:'Marcar como vistas'});fireEvent.click(btn);
 fireEvent.click(screen.getByText('Exemplo b').closest('a')!);expect(toolbar.textContent).toContain('2 escolhidos');await act(async()=>first.resolve());
 await waitFor(()=>expect((btn as HTMLButtonElement).disabled).toBe(false),slow);expect(screen.getByRole('toolbar').textContent).toContain('2 escolhidos');
},30000);

it('a conclusão da conta anterior não encerra a seleção da nova montagem',async()=>{
 const old=later(),previous=await draw(()=>old.promise);fireEvent.click(within(previous).getByRole('button',{name:'Marcar como vistas'}));
 cleanup();queryClient.clear();
 const next=await draw(async()=>{}, {...me,id:'segunda-conta-ficticia'});expect(next.textContent).toContain('1 escolhido');
 await act(async()=>old.resolve());expect(screen.getByRole('toolbar')).toBe(next);expect(next.textContent).toContain('1 escolhido');
 expect(rpc.mock.calls.filter(([op])=>op==='readNotices')).toEqual([['readNotices',{ids:['a']}]]);
},30000);
