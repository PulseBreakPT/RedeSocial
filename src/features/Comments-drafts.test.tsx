import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Comment, Me, Person, Post } from '../../core/types';
import { q, queryClient } from '../api/queries';
import { clearDraftSession } from '../lib/sessionDrafts';

const { rpc, confirm, pick, upload, pickGif } = vi.hoisted(() => ({ rpc: vi.fn(), confirm: vi.fn(), pick: vi.fn(), upload: vi.fn(), pickGif: vi.fn() }));
vi.mock('../api/backend', async real => ({...await real<typeof import('../api/backend')>(),rpc}));
vi.mock('../lib/media',async real=>({...await real<typeof import('../lib/media')>(),pick,send:upload}));
vi.mock('../ui/media',async real=>({...await real<typeof import('../ui/media')>(),Photo:({id}:{id:string})=><span data-testid={id}/> }));
vi.mock('./GifPick',()=>({pickGif}));
vi.mock('./cuidado',async real=>({...await real<typeof import('./cuidado')>(),sureToSay:confirm}));
afterEach(()=>{cleanup();queryClient.clear();clearDraftSession(false);vi.resetAllMocks();vi.unstubAllGlobals();});
const who=(id:string)=>({id,handle:id,name:id,tone:0,friendship:'amigo'} as Person);
const a=who('Ana'),b=who('Bruno'),me=who('Conta');
const comment=(id:string,author:Person):Comment=>({id,author,text:'Comentário '+id,at:Date.now(),edited:false,pinned:false,hidden:false,likes:0,canDelete:false,canPin:false,best:false,loved:false,replies:[]});
const one=comment('um',a),two=comment('dois',b),all=[one,two];
const post={id:'post-ficticio',author:a,at:Date.now(),text:'Texto sintético',canComment:true,audience:'amigos',top:all,commentCount:2} as Post;
const textbox=()=>screen.getByRole('textbox') as HTMLTextAreaElement;
const type=(text:string)=>fireEvent.change(textbox(),{target:{value:text}});
const target=(id:string)=>fireEvent.click(within(document.getElementById('c-'+id)!).getByRole('button',{name:'Responder'}));
const cancel=()=>fireEvent.click(screen.getByRole('button',{name:'Cancelar resposta'}));
async function mount(initial?:Comment){
  vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));
  vi.stubGlobal('IntersectionObserver',class{observe(){} unobserve(){} disconnect(){}});
  const {Comments}=await import('./Comments');
  confirm.mockResolvedValue(true);rpc.mockImplementation(async op=>op==='getMe'?me:op==='getComments'?all:op==='comment'?comment('novo',me):undefined);
  queryClient.setQueryData(q('getMe').queryKey,me as Me);
  const draw=(reply?:Comment)=><QueryClientProvider client={queryClient}><MemoryRouter><Comments post={post} reply={reply}/></MemoryRouter></QueryClientProvider>;
  const view=render(draw(initial));await screen.findByText('Comentário um');
  return {...view,draw};
}
it('restaura rascunhos distintos para comentário geral e respostas, incluindo fechar/reabrir',async()=>{
  const v=await mount();type('Geral');target('um');expect(textbox().value).toBe('');type('Para Ana');
  target('dois');expect(textbox().value).toBe('');type('Para Bruno');cancel();expect(textbox().value).toBe('Geral');
  target('um');expect(textbox().value).toBe('Para Ana');v.unmount();
  const next=await mount(two);expect(textbox().value).toBe('Para Bruno');cancel();expect(textbox().value).toBe('Geral');next.unmount();
});
it('troca o alvo inicial sem reutilizar texto de outro destinatário',async()=>{
 const v=await mount(one);type('Para Ana');v.rerender(v.draw(two));expect(textbox().value).toBe('');type('Para Bruno');v.rerender(v.draw(one));expect(textbox().value).toBe('Para Ana');
});
it('a mudança de sessão apaga rascunho previamente fechado',async()=>{
 const v=await mount(one);type('Sessão antiga');v.unmount();clearDraftSession(false);await mount(one);expect(textbox().value).toBe('');
});
it('não envia um texto confirmado para alvo entretanto trocado',async()=>{
 await mount(one);type('Para Ana');let resolve!:(ok:boolean)=>void;confirm.mockImplementation(()=>new Promise<boolean>(ok=>resolve=ok));
 fireEvent.click(screen.getByRole('button',{name:'Enviar comentário'}));await waitFor(()=>expect(confirm).toHaveBeenCalledOnce());
 target('dois');type('Para Bruno');await act(async()=>resolve(true));expect(rpc.mock.calls.filter(([op])=>op==='comment')).toHaveLength(0);expect(textbox().value).toBe('Para Bruno');
});
it('a confirmação tardia não envia após encerrar sessão',async()=>{
 await mount(one);type('Texto antigo');let resolve!:(ok:boolean)=>void;confirm.mockImplementation(()=>new Promise<boolean>(ok=>resolve=ok));
 fireEvent.click(screen.getByRole('button',{name:'Enviar comentário'}));await waitFor(()=>expect(confirm).toHaveBeenCalledOnce());
 clearDraftSession(false);await act(async()=>resolve(true));expect(rpc.mock.calls.filter(([op])=>op==='comment')).toHaveLength(0);
});
it('uma resposta aceite mais tarde não apaga o rascunho de outro alvo',async()=>{
 await mount(one);type('Para Ana');let resolve!:(c:Comment)=>void;rpc.mockImplementation(async op=>op==='getMe'?me:op==='getComments'?all:op==='comment'?new Promise<Comment>(ok=>resolve=ok):undefined);
 fireEvent.click(screen.getByRole('button',{name:'Enviar comentário'}));await waitFor(()=>expect(rpc.mock.calls.filter(([op])=>op==='comment')).toHaveLength(1));
 target('dois');type('Para Bruno');await act(async()=>resolve(comment('novo',me)));await waitFor(()=>expect(textbox().value).toBe('Para Bruno'));target('um');expect(textbox().value).toBe('');
});
it('conserva texto novamente editado enquanto o mesmo envio aguarda confirmação',async()=>{
 await mount(one);type('Primeiro');let resolve!:(c:Comment)=>void;rpc.mockImplementation(async op=>op==='getMe'?me:op==='getComments'?all:op==='comment'?new Promise<Comment>(ok=>resolve=ok):undefined);
 fireEvent.click(screen.getByRole('button',{name:'Enviar comentário'}));await waitFor(()=>expect(rpc.mock.calls.filter(([op])=>op==='comment')).toHaveLength(1));
 type('Nova edição');await act(async()=>resolve(comment('novo',me)));await waitFor(()=>expect(screen.getByRole('button',{name:'Enviar comentário'})).not.toHaveProperty('disabled',true));
 expect(textbox().value).toBe('Nova edição');expect(screen.getByText(/A responder a Ana/)).toBeTruthy();
});
it('mantém rascunho após falha do envio para poder repetir e permite espaços durante a edição',async()=>{
 await mount(one);type(' ');expect(textbox().value).toBe(' ');type('Texto por confirmar');rpc.mockImplementation(async op=>{if(op==='comment')throw new Error('Falha sintética');return op==='getMe'?me:op==='getComments'?all:undefined;});
 fireEvent.click(screen.getByRole('button',{name:'Enviar comentário'}));await waitFor(()=>expect(rpc.mock.calls.filter(([op])=>op==='comment')).toHaveLength(1));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Enviar comentário'})).not.toHaveProperty('disabled',true));expect(textbox().value).toBe('Texto por confirmar');expect(screen.getByText(/A responder a Ana/)).toBeTruthy();
});
it('não transfere texto ao trocar a conta ativa na mesma montagem',async()=>{
 const v=await mount(one);type('Conta anterior');const other=who('Outra');rpc.mockImplementation(async op=>op==='getMe'?other:op==='getComments'?all:undefined);
 await act(async()=>{clearDraftSession(false);queryClient.setQueryData(q('getMe').queryKey,other as Me);});v.rerender(v.draw(one));expect(textbox().value).toBe('');type('Outra conta');
 await act(async()=>{clearDraftSession(false);queryClient.setQueryData(q('getMe').queryKey,me as Me);});v.rerender(v.draw(one));expect(textbox().value).toBe('');
});

it('o envio anterior confirmado não retira a fotografia anexada a outro alvo',async()=>{
 await mount(one);type('Para Ana');let resolve!:(c:Comment)=>void;rpc.mockImplementation(async op=>op==='getMe'?me:op==='getComments'?all:op==='comment'?new Promise<Comment>(ok=>resolve=ok):undefined);
 fireEvent.click(screen.getByRole('button',{name:'Enviar comentário'}));await waitFor(()=>expect(rpc.mock.calls.filter(([op])=>op==='comment')).toHaveLength(1));
 target('dois');type('Para Bruno');pick.mockResolvedValue([new File(['ficticio'],'foto.png',{type:'image/png'})]);upload.mockResolvedValue({id:'foto-sintetica',kind:'foto',name:'foto.png',size:8});
 fireEvent.click(screen.getByRole('button',{name:'Juntar fotografia ou GIF'}));fireEvent.click(await screen.findByText('Fotografia',{exact:true}));await screen.findByTestId('foto-sintetica');
 await act(async()=>resolve(comment('novo',me)));await waitFor(()=>expect(screen.getByRole('button',{name:'Enviar comentário'})).not.toHaveProperty('disabled',true));
 expect(textbox().value).toBe('Para Bruno');expect(screen.getByTestId('foto-sintetica')).toBeTruthy();target('um');expect(screen.queryByTestId('foto-sintetica')).toBeNull();target('dois');expect(screen.getByTestId('foto-sintetica')).toBeTruthy();
});

it('o GIF sai apenas para o alvo escolhido e não consome um texto que não foi enviado',async()=>{
 await mount(one);type('Texto guardado');
 fireEvent.click(screen.getByRole('button',{name:'Juntar fotografia ou GIF'}));fireEvent.click(await screen.findByText('GIF',{exact:true}));await waitFor(()=>expect(pickGif).toHaveBeenCalledOnce());
 const gif={lines:['Olá'],tone:0,style:'eco'};await act(async()=>pickGif.mock.calls[0]![0](gif));await waitFor(()=>expect(rpc).toHaveBeenCalledWith('comment',{post:post.id,parent:one.id,text:'',gif}));expect(textbox().value).toBe('Texto guardado');
});
