import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { Chat, Message, Person } from '../../core/types';
import { queryClient } from '../api/queries';
import { ModalHost } from '../ui/modal';
import { Bubble } from './Bubble';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), rpc }));
vi.mock('../lib/e2e', async real => ({ ...await real<typeof import('../lib/e2e')>(), useUnsealed: () => ({body:{text:'Texto decifrado exclusivamente local'},odd:false}) }));
vi.mock('../ui/kit', async real => ({ ...await real<typeof import('../ui/kit')>(), Menu: ({ label, items }: { label:string; items: import('../ui/kit').Items | (()=>import('../ui/kit').Items) }) => <div aria-label={label}>{(typeof items==='function'?items():items).map(i=>i&&<button key={i.label} onClick={i.run}>{i.label}</button>)}</div> }));
afterEach(() => { cleanup(); queryClient.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const from = {id:'rui',name:'Rui',handle:'rui',tone:0} as Person;
const chat = {id:'secret-chat',secret:true,people:[from],isGroup:false,request:false,canWrite:true,nicks:{},can:{}} as Chat;
const message = {id:'protected-id',from,mine:false,at:1,kind:'cifrada',text:'CIPHERTEXT',media:[],status:'lida',readBy:[],edited:false,deleted:false,forwarded:false,starred:false,pinned:false,reactions:[]} as Message;
function showMessage(m:Message = message) {
  vi.stubGlobal('matchMedia', () => ({matches:false,addEventListener(){},removeEventListener(){}}));
  HTMLDialogElement.prototype.showModal=function(){this.open=true;}; HTMLDialogElement.prototype.close=function(){this.open=false;};
  return render(<QueryClientProvider client={queryClient}><MemoryRouter><Bubble m={m} chat={chat} first last found={false} compact acts={{reply:vi.fn(),edit:vi.fn(),forward:vi.fn(),jump:vi.fn(),pick:vi.fn()}}/><ModalHost/></MemoryRouter></QueryClientProvider>);
}
it('permite denunciar diretamente mensagem cifrada, sem partilhar conteúdo local ou cifrado, e propõe afastar remetente', async()=>{
  rpc.mockResolvedValue(undefined); showMessage();
  expect(screen.getByText('Texto decifrado exclusivamente local')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Denunciar'}));
  fireEvent.click(await screen.findByRole('button',{name:'Bullying ou assédio'}));
  expect(screen.getByText(/não são enviados automaticamente/)).toBeTruthy();
  const note=screen.getByRole<HTMLTextAreaElement>('textbox',{name:'O que aconteceu (opcional)'});expect(note.value).toBe('');
  fireEvent.change(note,{target:{value:'Relato sintético escrito por mim'}});
  expect(rpc).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Enviar denúncia'}));
  await waitFor(()=>expect(rpc).toHaveBeenCalledWith('report',{what:'mensagem',target:'protected-id',reason:'assedio',note:'Relato sintético escrito por mim'}));
  expect(JSON.stringify(rpc.mock.calls)).not.toContain('CIPHERTEXT');expect(JSON.stringify(rpc.mock.calls)).not.toContain('Texto decifrado');
  fireEvent.click(await screen.findByRole('button',{name:'Deixar de ver Rui'}));
  fireEvent.click(await screen.findByRole('button',{name:'Bloquear'}));
  await waitFor(()=>expect(rpc).toHaveBeenCalledWith('block',{who:'rui',on:true}));
});
it('oferece bloqueio direto sem exigir uma denúncia', async()=>{
  rpc.mockResolvedValue(undefined); showMessage();
  fireEvent.click(screen.getByRole('button',{name:'Afastar ou bloquear'}));
  fireEvent.click(await screen.findByRole('button',{name:'Bloquear'}));
  await waitFor(()=>expect(rpc).toHaveBeenCalledWith('block',{who:'rui',on:true}));
  expect(rpc.mock.calls.some(([op])=>op==='report')).toBe(false);
});
it.each([{mine:true},{deleted:true},{status:'agendada'}] as Partial<Message>[])('não oferece denúncia de mensagem própria, apagada ou agendada (%j)', patch=>{
  showMessage({...message,...patch});expect(screen.queryByRole('button',{name:'Denunciar'})).toBeNull();expect(screen.queryByRole('button',{name:'Afastar ou bloquear'})).toBeNull();
});
