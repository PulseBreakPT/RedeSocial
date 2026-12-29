import { afterEach, expect, it, vi } from 'vitest';
import type { Post } from '../../core/types';
import { Fault } from '../../core/schema';
import { pages, queryClient } from './queries';
import { reactTo } from './reactionQueue';
import { clearDraftSession } from '../lib/sessionDrafts';
const {rpc,toast}=vi.hoisted(()=>({rpc:vi.fn(),toast:vi.fn()}));
vi.mock('./backend',async actual=>({...await actual<typeof import('./backend')>(),rpc}));
vi.mock('../ui/toast',()=>({toast}));
const k=pages('getFeed',{scope:'recente'}).queryKey;
const post=(mine?:Post['mine'])=>({id:'sintetica',commentCount:0,counts:{gosto:2+(mine==='gosto'?1:0),...(mine==='adoro'&&{adoro:1})},likes:2+Number(!!mine),mine} as Post);
const seed=(p:Post)=>queryClient.setQueryData(k,{pages:[{items:[p]}],pageParams:[undefined]});
const current=()=>queryClient.getQueryData<{pages:{items:Post[]}[]}>(k)!.pages[0]!.items[0]!;
const deferred=()=>{let resolve!:(v?:unknown)=>void,reject!:(e:unknown)=>void;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});return {promise,resolve,reject};};
const reacts=()=>rpc.mock.calls.filter(([op])=>op==='react');
afterEach(()=>{clearDraftSession(false);queryClient.clear();rpc.mockReset();toast.mockReset();});
it('ordena duas intenções rápidas; falha inicial não apaga reação mais recente',async()=>{
 seed(post());const first=deferred(),second=deferred();const server=post('adoro');
 rpc.mockImplementation((op)=>op==='react'?(reacts().length===1?first.promise:second.promise):Promise.resolve([server]));
 reactTo(current(),'gosto');reactTo(current(),'adoro');
 expect(current().mine).toBe('adoro');expect(current().likes).toBe(3);
 expect(reacts()).toHaveLength(1);
 first.reject(new Fault('Primeira alteração recusada.','proibido'));
 await vi.waitFor(()=>expect(reacts()).toHaveLength(2));expect(current().mine).toBe('adoro');
 second.resolve();await vi.waitFor(()=>expect(current().mine).toBe('adoro'));
 expect(reacts().map(c=>c[1].kind)).toEqual(['gosto','adoro']);
});
it('se última alteração falha, conserva última reação confirmada e contadores coerentes',async()=>{
 seed(post());const first=deferred(),second=deferred();const server=post('gosto');
 rpc.mockImplementation((op)=>op==='react'?(reacts().length===1?first.promise:second.promise):Promise.resolve([server]));
 reactTo(current(),'gosto');reactTo(current(),'adoro');
 first.resolve();await vi.waitFor(()=>expect(reacts()).toHaveLength(2));
 second.reject(new Error('Última alteração recusada.'));
 await vi.waitFor(()=>expect(current().mine).toBe('gosto'));expect(current().counts.gosto).toBe(3);expect(current().counts.adoro??0).toBe(0);expect(current().likes).toBe(3);expect(toast).toHaveBeenCalled();
});
it('não envia a alteração pendente nem aplica resposta/rollback depois de mudança de sessão',async()=>{
 seed(post());const first=deferred();rpc.mockImplementation((op)=>op==='react'?first.promise:Promise.resolve([post()]));
 reactTo(current(),'gosto');reactTo(current(),'adoro');clearDraftSession(false);queryClient.clear();seed(post());
 first.reject(new Error('Sessão anterior.'));await new Promise(r=>setTimeout(r,20));
 expect(reacts()).toHaveLength(1);expect(current().mine).toBeUndefined();expect(current().likes).toBe(2);expect(toast).not.toHaveBeenCalled();
});
it('não reenvia automaticamente nem envia outra intenção quando a rede falha',async()=>{
 seed(post());const first=deferred();rpc.mockImplementation((op)=>op==='react'?first.promise:Promise.resolve([post()]));
 reactTo(current(),'gosto');reactTo(current(),'adoro');
 first.reject(Object.assign(new Error('Sem ligação.'),{offline:true}));
 await vi.waitFor(()=>expect(toast).toHaveBeenCalled());expect(reacts()).toHaveLength(1);expect(current().mine).toBeUndefined();expect(current().likes).toBe(2);
});
it('coalesce gestos intermédios e preserva contagem oculta',async()=>{
 seed({...post(),likes:null});const first=deferred(),last=deferred();
 rpc.mockImplementation((op)=>op==='react'?(reacts().length===1?first.promise:last.promise):Promise.resolve([{...post('adoro'),likes:null}]));
 reactTo(current(),'gosto');reactTo(current(),'riso');reactTo(current(),'adoro');
 expect(current().mine).toBe('adoro');expect(current().likes).toBeNull();expect(reacts()).toHaveLength(1);
 first.resolve();await vi.waitFor(()=>expect(reacts()).toHaveLength(2));expect(reacts().map(c=>c[1].kind)).toEqual(['gosto','adoro']);
 last.resolve();await vi.waitFor(()=>expect(current().likes).toBeNull());expect(current().mine).toBe('adoro');
});

it('resultado incerto do proxy impede envio pendente e pede nova confirmação',async()=>{
 seed(post());const first=deferred();rpc.mockImplementation((op)=>op==='react'?first.promise:Promise.resolve([post()]));
 reactTo(current(),'gosto');reactTo(current(),'adoro');
 first.reject(new Fault('Algo correu mal, desculpa. Tenta outra vez.','invalido'));
 await vi.waitFor(()=>expect(toast).toHaveBeenCalled());expect(reacts()).toHaveLength(1);expect(current().mine).toBeUndefined();
});
it('erro sem mensagem não afirma sucesso e mantém feedback compreensível',async()=>{
 seed(post());const first=deferred();rpc.mockImplementation((op)=>op==='react'?first.promise:Promise.resolve([post()]));
 reactTo(current(),'gosto');first.reject('interrupção sintética');
 await vi.waitFor(()=>expect(toast).toHaveBeenCalledWith(expect.stringMatching(/confirmar a reação/i)));expect(current().mine).toBeUndefined();
});
