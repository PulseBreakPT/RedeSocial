// @vitest-environment jsdom
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { act,cleanup,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { afterEach,expect,it,vi } from 'vitest';
import type { Group } from '../../core/types';
import { rpc } from '../api/backend';
import { PickBadge } from './group-extras';
vi.mock('../api/backend',async original=>({...await original<typeof import('../api/backend')>(),rpc:vi.fn()}));
vi.mock('../ui/toast',()=>({toast:vi.fn()}));
const group={id:'grupo-sintetico',joined:true,badge:'foto',roles:[{id:'foto',name:'Fotografia',open:true,tone:0},{id:'musica',name:'Música',open:true,tone:1},{id:'equipa',name:'Equipa',open:false,tone:2}]} as unknown as Group;
const button=(name:string)=>screen.getByRole('button',{name});
const pressed=(name:string)=>button(name).getAttribute('aria-pressed');
function open(g=group){const client=new QueryClient();const view=(g:Group)=><QueryClientProvider client={client}><PickBadge g={g}/></QueryClientProvider>;const v=render(view(g));return {update:(g:Group)=>v.rerender(view(g))};}
afterEach(()=>{cleanup();vi.resetAllMocks();});
it('mantém a etiqueta confirmada enquanto aguarda e não aceita dupla ação; só muda após sucesso',async()=>{
 let finish!:(v:unknown)=>void;vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}) as never);
 open();button('Música').focus();fireEvent.click(button('Música'));fireEvent.click(button('Fotografia'));
 await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));expect(pressed('Fotografia')).toBe('true');expect(pressed('Música')).toBe('false');
 expect(button('Música').getAttribute('aria-disabled')).toBe('true');expect(document.activeElement).toBe(button('Música'));expect(screen.getByRole('status').textContent).toContain('A guardar a etiqueta');
 await act(async()=>finish(undefined));await waitFor(()=>expect(pressed('Música')).toBe('true'));expect(pressed('Fotografia')).toBe('false');expect(button('Música').getAttribute('aria-disabled')).not.toBe('true');
 expect(rpc).toHaveBeenCalledWith('pickBadge',{id:group.id,badge:'musica'});
});
it('preserva a etiqueta anterior quando o servidor recusa e permite nova tentativa de remoção',async()=>{
 let fail!:(e:Error)=>void;vi.mocked(rpc).mockReturnValueOnce(new Promise((_,reject)=>{fail=reject;}) as never);
 open();fireEvent.click(button('Música'));await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));await act(async()=>fail(new Error('Sem ligação.')));
 expect(pressed('Fotografia')).toBe('true');expect(pressed('Música')).toBe('false');await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('Não foi possível guardar a etiqueta'));
 vi.mocked(rpc).mockResolvedValueOnce(undefined as never);fireEvent.click(button('Fotografia'));await waitFor(()=>expect(pressed('Fotografia')).toBe('false'));expect(rpc).toHaveBeenLastCalledWith('pickBadge',{id:group.id});
});
it('reflete a etiqueta revista pelo servidor e não substitui uma revisão mais recente com resposta antiga',async()=>{
 let finish!:(v:unknown)=>void;vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}) as never);
 const v=open();fireEvent.click(button('Música'));await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));v.update({...group,badge:undefined});expect(pressed('Fotografia')).toBe('false');expect(pressed('Música')).toBe('false');
 await act(async()=>finish(undefined));expect(pressed('Música')).toBe('false');v.update({...group,badge:'musica'});expect(pressed('Música')).toBe('true');
 v.update({...group,badge:'equipa'});expect(screen.queryByRole('button',{name:'Música'})).toBeNull();
});

it('ignora uma resposta antiga mesmo quando a etiqueta do servidor volta ao valor inicial',async()=>{
 let finish!:(v:unknown)=>void;vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}) as never);
 const v=open();fireEvent.click(button('Música'));await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));v.update({...group,badge:undefined});v.update(group);
 await act(async()=>finish(undefined));await waitFor(()=>expect(button('Música').getAttribute('aria-disabled')).not.toBe('true'));expect(pressed('Fotografia')).toBe('true');expect(pressed('Música')).toBe('false');
});
