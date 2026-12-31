import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Person, Room } from '../../core/types';
import { queryClient } from '../api/queries';
import { ModalHost } from '../ui/modal';
import { Talk } from '../features/chamada/Conversa';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('../api/queries', async real => ({ ...await real<typeof import('../api/queries')>(), useMe: () => ({ id: 'eu' }) }));
vi.mock('../ui/kit', async real => ({ ...await real<typeof import('../ui/kit')>(), Menu: ({ label, items }: { label:string; items: import('../ui/kit').Items | (()=>import('../ui/kit').Items) }) => <div role="group" aria-label={label}>{(typeof items==='function'?items():items).map(i=>i&&<button key={i.label} onClick={i.run}>{i.label}</button>)}</div> }));
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const host = {id:'host',name:'Ana',handle:'ana',tone:0} as Person;
const other = {id:'autor',name:'Rui',handle:'rui',tone:0} as Person;
const own = {id:'eu',name:'Eu',handle:'eu',tone:0} as Person;
const room:Room = {id:'sala',kind:'direto',title:'Sala de teste',host,video:true,at:0,ended:false,members:[],watching:2,hearts:0,lines:[{id:'comentario',who:other,text:'Conteúdo sintético privado',at:1},{id:'meu',who:own,text:'O meu',at:2}],pin:{id:'fixa',who:other,text:'Outro comentário privado'}};
function showTalk(on=true, patch:Partial<Room>={}) {
  vi.stubGlobal('matchMedia', () => ({matches:false,addEventListener(){},removeEventListener(){}}));
  HTMLDialogElement.prototype.showModal=function(){this.open=true;}; HTMLDialogElement.prototype.close=function(){this.open=false;};
  return render(<QueryClientProvider client={queryClient}><MemoryRouter><Talk room={{...room,...patch}} on={on}/><ModalHost/></MemoryRouter></QueryClientProvider>);
}
it('denuncia a conta do autor, não sala/anfitrião; relato voluntário e sem copiar a linha privada', async()=>{
  rpc.mockResolvedValue(undefined); showTalk();
  const menu=within(screen.getByRole('group',{name:'Opções da mensagem de Rui'}));
  expect(menu.queryByRole('button',{name:'Apagar este comentário'})).toBeNull();
  fireEvent.click(menu.getByRole('button',{name:'Denunciar esta pessoa'}));
  fireEvent.click(await screen.findByRole('button',{name:'Bullying ou assédio'}));
  const note=screen.getByRole<HTMLTextAreaElement>('textbox',{name:'O que aconteceu (opcional)'});expect(note.value).toBe('');
  fireEvent.change(note,{target:{value:'Relato sintético voluntário'}});
  fireEvent.click(screen.getByRole('button',{name:'Enviar denúncia'}));
  await waitFor(()=>expect(rpc).toHaveBeenCalledWith('report',{what:'pessoa',target:'autor',reason:'assedio',note:'Relato sintético voluntário'}));
  expect(JSON.stringify(rpc.mock.calls)).not.toContain('Conteúdo sintético privado');
});
it('permite bloquear diretamente o autor de uma mensagem fixada', async()=>{
  rpc.mockResolvedValue(undefined); showTalk();
  fireEvent.click(within(screen.getByRole('group',{name:'Opções da mensagem fixada de Rui'})).getByRole('button',{name:'Afastar ou bloquear'}));
  fireEvent.click(await screen.findByRole('button',{name:'Bloquear'}));
  await waitFor(()=>expect(rpc).toHaveBeenCalledWith('block',{who:'autor',on:true}));
  expect(rpc.mock.calls.some(([op])=>op==='report')).toBe(false);
});
it('não oferece denúncia ou bloqueio de si próprio; sem ações de segurança no painel não ativo',()=>{
  const v=showTalk();const menu=within(screen.getByRole('group',{name:'Opções da mensagem de Eu'}));
  expect(menu.queryByRole('button',{name:'Denunciar esta pessoa'})).toBeNull();
  expect(menu.queryByRole('button',{name:'Afastar ou bloquear'})).toBeNull();
  v.unmount();showTalk(false);
  expect(screen.queryByRole('button',{name:'Denunciar esta pessoa'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Afastar ou bloquear'})).toBeNull();
});
