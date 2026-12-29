import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { remote } from './remote';

class Socket {
  static CLOSED=3;
  static CONNECTING=0;
  static OPEN=1;
  static sockets:Socket[]=[];
  static fail=false;
  readyState=Socket.CONNECTING;
  onopen:(()=>void)|null=null;
  onmessage:((e:{data:string})=>void)|null=null;
  onclose:((e:{code:number})=>void)|null=null;
  close=vi.fn(()=>{this.readyState=Socket.CLOSED;});
  constructor(_url:string){
    if(Socket.fail)throw new Error('socket unavailable');
    Socket.sockets.push(this);
  }
  opened(){this.readyState=Socket.OPEN;this.onopen?.();}
  closed(code:number){this.readyState=Socket.CLOSED;this.onclose?.({code});}
}
const stops:(()=>void)[]=[];
beforeEach(()=>{
  vi.useFakeTimers();vi.spyOn(Math,'random').mockReturnValue(0.5);
  Socket.sockets=[];Socket.fail=false;
  vi.stubGlobal('BroadcastChannel',undefined);vi.stubGlobal('WebSocket',Socket);
});
afterEach(()=>{while(stops.length)stops.pop()?.();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();});
const start=()=>{const on=vi.fn(),connected=vi.fn();const stop=remote().listen(on,connected);stops.push(stop);return {on,connected,stop};};

it('recupera uma abertura que nunca recebe open nem close; ignora os eventos tardios',()=>{
  const {on,connected}=start(), first=Socket.sockets[0]!;
  const lateOpen=first.onopen,lateMessage=first.onmessage,lateClose=first.onclose;
  vi.advanceTimersByTime(10000);
  expect(first.close).toHaveBeenCalledOnce();
  expect(connected).toHaveBeenLastCalledWith(false);
  vi.advanceTimersByTime(500);
  expect(Socket.sockets).toHaveLength(2);
  lateOpen?.();lateMessage?.({data:'{"t":"saiu"}'});lateClose?.({code:4001});
  expect(on).not.toHaveBeenCalled();
  expect(connected).toHaveBeenLastCalledWith(false);
  Socket.sockets[1]!.opened();
  expect(connected).toHaveBeenLastCalledWith(true);
});
it('uma falha síncrona ao criar o socket também recupera com backoff',()=>{
  Socket.fail=true;
  const {connected}=start();
  expect(connected).toHaveBeenLastCalledWith(false);
  Socket.fail=false;
  vi.advanceTimersByTime(500);
  expect(Socket.sockets).toHaveLength(1);
  Socket.sockets[0]!.opened();
  expect(connected).toHaveBeenLastCalledWith(true);
});
it('encerramento 4001 mantém sessão terminada mesmo após voltar a ter rede',()=>{
  const {on}=start();
  Socket.sockets[0]!.opened();
  Socket.sockets[0]!.closed(4001);
  expect(on).toHaveBeenCalledWith({t:'saiu'});
  dispatchEvent(new Event('online'));
  document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(30000);
  expect(Socket.sockets).toHaveLength(1);
});
it('cleanup durante uma abertura cancela prazos e ignora callbacks tardios',()=>{
  const {on,connected,stop}=start(),first=Socket.sockets[0]!;
  const lateOpen=first.onopen,lateMessage=first.onmessage,lateClose=first.onclose;
  stop();
  lateOpen?.();lateMessage?.({data:'{"t":"saiu"}'});lateClose?.({code:4001});
  vi.advanceTimersByTime(30000);
  expect(first.close).toHaveBeenCalledOnce();
  expect(Socket.sockets).toHaveLength(1);
  expect(on).not.toHaveBeenCalled();
  expect(connected).not.toHaveBeenCalled();
});
it('reconexão após fecho tem atraso progressivo, sem duplicação por eventos de rede',()=>{
  const {on,connected}=start();
  Socket.sockets[0]!.closed(1006);
  dispatchEvent(new Event('online'));
  document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(499);
  expect(Socket.sockets).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(Socket.sockets).toHaveLength(2);
  Socket.sockets[1]!.closed(1006);
  dispatchEvent(new Event('online'));
  vi.advanceTimersByTime(999);
  expect(Socket.sockets).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(Socket.sockets).toHaveLength(3);
  Socket.sockets[2]!.opened();
  Socket.sockets[2]!.onmessage?.({data:'{"t":"saiu"}'});
  expect(on).toHaveBeenCalledOnce();expect(connected).toHaveBeenLastCalledWith(true);
  vi.advanceTimersByTime(10000);
  expect(Socket.sockets[2]!.close).not.toHaveBeenCalled();
  Socket.sockets[2]!.closed(1006);
  vi.advanceTimersByTime(500);
  expect(Socket.sockets).toHaveLength(4);
});
