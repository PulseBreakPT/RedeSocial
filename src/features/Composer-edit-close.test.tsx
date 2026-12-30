// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
import type { Me,Post } from '../../core/types';
import { rpc } from '../api/backend';
import { q,queryClient } from '../api/queries';
import { clearDraftSession } from '../lib/sessionDrafts';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { closeComposer } from '../layout/composer-state';
vi.mock('../api/backend',async original=>({...await original<typeof import('../api/backend')>(),rpc:vi.fn()}));
vi.mock('../ui/ask',async original=>({...await original<typeof import('../ui/ask')>(),ask:vi.fn()}));
vi.mock('../ui/toast',async original=>({...await original<typeof import('../ui/toast')>(),toast:vi.fn()}));
vi.mock('../layout/composer-state',async original=>({...await original<typeof import('../layout/composer-state')>(),closeComposer:vi.fn()}));
const me={id:'pessoa-ficticia',name:'Pessoa de teste',tone:0,minor:false,settings:{privado:false}} as Me;
const post={id:'post-sintetico',text:'Texto original',media:[],audience:'amigos',status:'publicado',likes:3} as unknown as Post;
const input=()=>screen.getByLabelText<HTMLTextAreaElement>('Texto da publicação');
const modal=()=>screen.getByRole<HTMLDialogElement>('dialog',{name:'Editar publicação'});
const x=()=>screen.getByRole('button',{name:'Fechar'});
const change=(value:string)=>fireEvent.change(input(),{target:{value}});
const dismiss=async()=>act(async()=>fireEvent.click(x()));
const writes=()=>vi.mocked(rpc).mock.calls.filter(c=>c[0]==='editPost');
async function mount(){const {Composer}=await import('./Composer');return render(<QueryClientProvider client={queryClient}><Composer start="texto" edit={post}/></QueryClientProvider>);}
beforeEach(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
  vi.stubGlobal('matchMedia',vi.fn().mockReturnValue({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}));
  vi.stubGlobal('ResizeObserver',class {observe(){} unobserve(){} disconnect(){}});
  vi.mocked(rpc).mockImplementation((...args)=>Promise.resolve(args[0]==='getMe'?me:[]) as never);
  vi.mocked(ask).mockResolvedValue(false);
  queryClient.setQueryData(q('getMe').queryKey,me);
});
afterEach(()=>{cleanup();queryClient.clear();vi.resetAllMocks();vi.unstubAllGlobals();});
describe('editar publicação: saída sem perder alterações',()=>{
  it('mantém texto e diálogo quando a saída não é confirmada; descarta só por escolha explícita',async()=>{
    await mount();change('Novo texto');await dismiss();
    expect(ask).toHaveBeenCalledTimes(1);expect(closeComposer).not.toHaveBeenCalled();expect(modal().open).toBe(true);expect(input().value).toBe('Novo texto');expect(writes()).toHaveLength(0);
    vi.mocked(ask).mockResolvedValueOnce('sim');await dismiss();expect(closeComposer).toHaveBeenCalledTimes(1);
  });
  it('fecha sem pergunta se não mudou; apagar o texto é uma alteração',async()=>{
    const first=await mount();await dismiss();expect(ask).not.toHaveBeenCalled();expect(closeComposer).toHaveBeenCalledTimes(1);
    first.unmount();vi.mocked(closeComposer).mockClear();await mount();change('');await dismiss();
    expect(ask).toHaveBeenCalledTimes(1);expect(modal().open).toBe(true);expect(input().value).toBe('');expect(closeComposer).not.toHaveBeenCalled();
  });
  it('Escape mantém a edição de opções, mesmo sem modificar texto',async()=>{
    await mount();fireEvent.click(screen.getByRole('button',{name:'Mais opções'}));
    fireEvent.click(screen.getByRole('switch',{name:'Esconder o número de reações'}));
    const event=new Event('cancel',{bubbles:true,cancelable:true});
    await act(async()=>modal().dispatchEvent(event));expect(event.defaultPrevented).toBe(true);expect(ask).toHaveBeenCalledTimes(1);expect(modal().open).toBe(true);expect(closeComposer).not.toHaveBeenCalled();
  });
  it('ao guardar, esperar conserva texto e permite corrigir depois de erro',async()=>{
    let fail!:(e:Error)=>void;
    vi.mocked(rpc).mockImplementation((...args)=>args[0]==='editPost'?new Promise((_,reject)=>{fail=reject;}) as never:Promise.resolve(args[0]==='getMe'?me:[]) as never);
    await mount();change('Novo texto');fireEvent.submit(input().closest('form')!);await waitFor(()=>expect(writes()).toHaveLength(1));
    await waitFor(()=>expect(screen.getByRole('button',{name:'A guardar…'})).toBeTruthy());
    await dismiss();expect(ask).toHaveBeenCalledWith(expect.objectContaining({yes:'Sair na mesma',no:'Aguardar'}));expect(modal().open).toBe(true);
    await act(async()=>fail(new Error('Rede interrompida.')));await screen.findByText('Rede interrompida.');expect(input().value).toBe('Novo texto');
    await dismiss();expect(ask).toHaveBeenCalledTimes(2);expect(writes()).toHaveLength(1);
  });
  it('não fecha outra edição nem escreve quando a sessão muda enquanto se pede confirmação',async()=>{
    let yes!:(v:string|false)=>void;vi.mocked(ask).mockImplementation(()=>new Promise(resolve=>{yes=resolve;}));
    await mount();change('Novo texto');await dismiss();clearDraftSession(false);await act(async()=>yes('sim'));expect(closeComposer).not.toHaveBeenCalled();expect(writes()).toHaveLength(0);
  });
  it('ao sair durante a gravação, um resultado tardio não fecha a próxima janela nem anuncia sucesso',async()=>{
    let finish!:(v:unknown)=>void;
    vi.mocked(rpc).mockImplementation((...args)=>args[0]==='editPost'?new Promise(resolve=>{finish=resolve;}) as never:Promise.resolve(args[0]==='getMe'?me:[]) as never);
    await mount();change('Novo texto');fireEvent.submit(input().closest('form')!);await waitFor(()=>expect(writes()).toHaveLength(1));
    await waitFor(()=>expect(screen.getByRole('button',{name:'A guardar…'})).toBeTruthy());
    vi.mocked(ask).mockResolvedValueOnce('sim');await dismiss();expect(closeComposer).toHaveBeenCalledTimes(1);
    await act(async()=>finish(post));expect(closeComposer).toHaveBeenCalledTimes(1);expect(toast).not.toHaveBeenCalledWith('Está guardado.');
  });
});
