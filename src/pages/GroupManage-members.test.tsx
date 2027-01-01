// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Group, GroupMember, Me } from '../../core/types';
import { q, queryClient } from '../api/queries';
import { closeAll, ModalHost } from '../ui/modal';
const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('../api/backend',async real=>({...await real<typeof import('../api/backend')>(),rpc}));
const group={id:'grupo-ficticio',name:'Grupo fictício',about:'Descrição fictícia',rules:[],topic:'',tone:0,privacy:'privado',members:2,joined:true,state:'membro',role:'admin',askJoin:true,askPost:false,roles:[{id:'musica',name:'Música',tone:0,open:true}],friends:[],pending:1,canSee:true} as Group;
const me={id:'admin-ficticio',name:'Administrador fictício',handle:'admin-ficticio',friendship:'eu'} as unknown as Me;
const member={person:{id:'pedido-ficticio',name:'Pessoa solicitante fictícia',handle:'pedido-ficticio',friendship:'nenhuma'},role:'membro',state:'pedido',at:1} as unknown as GroupMember;
const crew={person:{id:'equipa-ficticia',name:'Pessoa da equipa fictícia',handle:'equipa-ficticia',friendship:'nenhuma'},role:'moderador',state:'membro',at:1} as unknown as GroupMember;
async function draw(response:()=>Promise<GroupMember[]>,tab='pedidos',details?: (op: string)=>Promise<unknown>){
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));vi.stubGlobal('ResizeObserver',class{observe(){}disconnect(){}});vi.stubGlobal('scrollTo',vi.fn());
 HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
 queryClient.setQueryData(q('getMe').queryKey,me);
 rpc.mockImplementation((op)=>op==='getGroup'?Promise.resolve(group):op==='getMembers'?response():op==='getGroupReports'||op==='getGroupLog'?details?.(op)??(op==='getGroupReports'?Promise.resolve([{id:'sinal-ficticio',what:'publicacao',href:'/p/ficticia'}]):Promise.resolve([])):op==='getArrivals'?Promise.resolve({people:[],quiet:0,text:''}):Promise.resolve([]));
 const {GroupManage}=await import('./GroupPage');render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/grupos/grupo-ficticio/gestao?ver='+tab]}><Routes><Route path="/grupos/:id/gestao" element={<GroupManage/>}/></Routes><ModalHost/></MemoryRouter></QueryClientProvider>);
}
afterEach(()=>{closeAll();cleanup();queryClient.clear();vi.clearAllMocks();vi.unstubAllGlobals();});
it('não afirma que não há pedidos enquanto a lista está por confirmar',async()=>{
 let finish!:(v:GroupMember[])=>void;await draw(()=>new Promise(resolve=>{finish=resolve;}));await screen.findByRole('heading',{name:'Pedidos para entrar'});
 await waitFor(()=>expect(rpc.mock.calls.some(([op])=>op==='getMembers')).toBe(true));expect(screen.queryByText('Está tudo tratado')).toBeNull();expect(screen.queryByText('Não há pedidos')).toBeNull();expect(screen.getByText('A carregar os membros…')).toBeTruthy();
 await act(async()=>finish([]));await screen.findByText('Não há pedidos');expect(screen.queryByText('A carregar os membros…')).toBeNull();
},45000);
it('falha na atualização esconde pessoas e ações antigas, não afirma vazio e permite recuperar a mesma consulta',async()=>{
 const response=vi.fn().mockResolvedValueOnce([member,crew]).mockRejectedValueOnce(new Error('Rede indisponível.')).mockResolvedValueOnce([]);
 await draw(response);await screen.findByText(member.person.name);expect(screen.getByRole('button',{name:'Aceitar'})).toBeTruthy();
 await act(async()=>{await queryClient.refetchQueries({queryKey:q('getMembers',{id:group.id}).queryKey});});await screen.findByRole('alert');
 expect(screen.queryByText(member.person.name)).toBeNull();expect(screen.queryByRole('button',{name:'Aceitar'})).toBeNull();expect(screen.queryByText('Está tudo tratado')).toBeNull();expect(screen.queryByText('Não há pedidos')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Tentar outra vez'}));await screen.findByText('Não há pedidos');expect(response).toHaveBeenCalledTimes(3);
},45000);
it('a falha dos membros não oculta sinalizações locais que foram confirmadas por consulta independente',async()=>{
 await draw(()=>Promise.reject(new Error('Rede indisponível.')),'denuncias');await screen.findByText('Publicação sinalizada');await screen.findByRole('alert');expect(screen.queryByText('Está tudo tratado')).toBeNull();expect(screen.getByRole('button',{name:'Tentar outra vez'})).toBeTruthy();
},45000);

it('um diálogo de etiquetas já aberto acompanha falha e recuperação da mesma consulta sem novo pedido ao abrir',async()=>{
 const response=vi.fn().mockResolvedValueOnce([crew]).mockRejectedValueOnce(new Error('Rede indisponível.')).mockResolvedValueOnce([crew]);
 await draw(response,'cargos');const openButton=await screen.findByRole<HTMLButtonElement>('button',{name:'Dar Música a várias pessoas'});await waitFor(()=>expect(openButton.disabled).toBe(false));fireEvent.click(openButton);
 const dialog=await screen.findByRole('dialog',{name:'Música'});await within(dialog).findByText(crew.person.name);expect(response).toHaveBeenCalledTimes(1);
 await act(async()=>{await queryClient.refetchQueries({queryKey:q('getMembers',{id:group.id}).queryKey});});await within(dialog).findByRole('alert');
 expect(within(dialog).queryByText(crew.person.name)).toBeNull();expect(within(dialog).queryByRole('button',{name:/Dar etiqueta/})).toBeNull();
 fireEvent.click(within(dialog).getByRole('button',{name:'Tentar outra vez'}));await within(dialog).findByText(crew.person.name);expect(response).toHaveBeenCalledTimes(3);
},45000);

const signal={id:'sinal-ficticio',what:'publicacao',href:'/p/ficticia'};
const newSignal={id:'novo-ficticio',what:'comentario',href:'/p/ficticia?c=novo'};
const log={at:1,do:'aceitar',by:crew.person,who:member.person};
const newLog={...log,do:'recusar'};
it.each([
 {tab:'denuncias',op:'getGroupReports' as const,first:signal,next:newSignal,before:'Publicação sinalizada',after:'Comentário sinalizado'},
 {tab:'historico',op:'getGroupLog' as const,first:log,next:newLog,before:`${crew.person.name} aceitou ${member.person.name}`,after:`${crew.person.name} recusou o pedido de ${member.person.name}`},
])('recupera a consulta $op sem revelar o resultado anterior nem repetir o pedido',async({tab,op,first,next,before,after})=>{
 let finish!:(v:unknown[])=>void;
 const response=vi.fn().mockResolvedValueOnce([first]).mockRejectedValueOnce(new Error('Rede indisponível.')).mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 await draw(()=>Promise.resolve([]),tab,(requested)=>requested===op?response():Promise.resolve([]));
 await screen.findByText(before);
 await act(async()=>{await queryClient.refetchQueries({queryKey:q(op,{id:group.id}).queryKey});});
 await screen.findByRole('alert');expect(screen.queryByText(before)).toBeNull();
 const retry=screen.getByRole<HTMLButtonElement>('button',{name:'Tentar outra vez'});fireEvent.click(retry);
 await waitFor(()=>expect(retry.disabled).toBe(true));fireEvent.click(retry);expect(response).toHaveBeenCalledTimes(3);expect(screen.queryByText(before)).toBeNull();
 await act(async()=>finish([next]));await screen.findByText(after);expect(screen.queryByRole('alert')).toBeNull();expect(screen.queryByText(before)).toBeNull();expect(response).toHaveBeenCalledTimes(3);
},45000);
it('sem escolher nada abre a lista do que há para tratar, e cada linha leva à sua página',async()=>{
 await draw(()=>Promise.resolve([member,crew]),'');await screen.findByText('Gerir Grupo fictício');
 const row=await screen.findByRole('link',{name:/Pedidos para entrar/});await waitFor(()=>expect(row.textContent).toContain('1'));expect(row.getAttribute('href')).toBe('/grupos/grupo-ficticio/gestao?ver=pedidos');
 expect(screen.getByText('1 pessoa quer entrar')).toBeTruthy();
 // Quem só ajuda a gerir não vê o que é de quem manda na comunidade.
 expect(screen.queryByRole('button',{name:'Apagar a comunidade'})).toBeNull();
});
