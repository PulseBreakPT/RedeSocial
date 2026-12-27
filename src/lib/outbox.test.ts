import { beforeEach, describe, expect, it, vi } from 'vitest';
const { rpc, invalidate, touch } = vi.hoisted(() => ({rpc:vi.fn(),invalidate:vi.fn(),touch:vi.fn()}));
vi.mock('../api/backend',()=>({DEMO:false,rpc}));
vi.mock('../api/queries',()=>({queryClient:{invalidateQueries:invalidate},touch}));
vi.mock('./ring',()=>({ring:vi.fn()}));
import { outbox, sendLater, flushOutbox } from './outbox';
import { clearOutboxSession } from './outboxStorage';
const input = {chat:'chat-test',text:'texto sintético'};
describe('fila e fronteira de sessão',()=>{
  beforeEach(()=>{clearOutboxSession();rpc.mockReset();invalidate.mockReset();touch.mockReset();invalidate.mockResolvedValue(undefined);});
  it('não envia pendentes da sessão anterior depois de sair',async()=>{
    rpc.mockRejectedValue({offline:true});
    sendLater('A',input);
    await vi.waitFor(()=>expect(touch).toHaveBeenCalled());
    expect(outbox.get()).toHaveLength(1);
    clearOutboxSession();
    await flushOutbox();
    expect(outbox.get()).toEqual([]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it('não deixa uma resposta antiga afetar ou desbloquear o envio da conta nova',async()=>{
    let finishA!:(v:{id:string})=>void, finishB!:(v:{id:string})=>void;
    rpc.mockImplementationOnce(()=>new Promise(r=>{finishA=r;})).mockImplementationOnce(()=>new Promise(r=>{finishB=r;}));
    sendLater('A',input); clearOutboxSession();sendLater('B',input);
    finishA({id:'msg-a'}); await Promise.resolve(); await Promise.resolve();
    expect(invalidate).not.toHaveBeenCalled();expect(outbox.get().map(w=>w.user)).toEqual(['B']);
    await flushOutbox('B'); expect(rpc).toHaveBeenCalledTimes(2);
    finishB({id:'msg-b'});await vi.waitFor(()=>expect(outbox.get()).toEqual([]));
    expect(invalidate).toHaveBeenCalledTimes(1);
  });
  it('mantém a tentativa legítima na mesma sessão após perda de rede',async()=>{
    rpc.mockRejectedValueOnce({offline:true}).mockResolvedValueOnce({id:'msg'});
    sendLater('A',input);await vi.waitFor(()=>expect(touch).toHaveBeenCalled());
    const key=outbox.get()[0].key;await flushOutbox('A');
    expect(rpc.mock.calls.map(c=>c[1].key)).toEqual([key,key]);expect(outbox.get()).toEqual([]);
  });
});
