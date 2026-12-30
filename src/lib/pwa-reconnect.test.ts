// @vitest-environment jsdom
import { afterAll,afterEach,beforeAll,beforeEach,expect,it,vi } from 'vitest';
vi.mock('../api/backend',()=>({DEMO:false}));
vi.mock('../api/queries',()=>({authQuery:{},queryClient:{}}));
vi.mock('./storyDrafts',()=>({pruneStoryDrafts:vi.fn()}));
import {check,newer,startPwa} from './pwa';
const current='assets/index-current.js',next='assets/index-new.js';
const response=(list:unknown)=>({ok:true,json:async()=>list});
const fetchMock=vi.fn<()=>Promise<ReturnType<typeof response>>>();
let script:HTMLScriptElement,online=true,visibility:DocumentVisibilityState='visible';
beforeAll(()=>{vi.useFakeTimers();vi.stubEnv('PROD',true);startPwa();});
afterAll(()=>{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllEnvs();});
beforeEach(async()=>{
 online=true;visibility='visible';newer.set(false);
 script=document.createElement('script');script.type='module';script.src='/'+current;document.head.append(script);
 vi.spyOn(navigator,'onLine','get').mockImplementation(()=>online);vi.spyOn(document,'visibilityState','get').mockImplementation(()=>visibility);
 fetchMock.mockReset().mockResolvedValue(response([current]));vi.stubGlobal('fetch',fetchMock);
 await check();fetchMock.mockClear();
});
afterEach(()=>{script.remove();vi.restoreAllMocks();vi.unstubAllGlobals();});
const preloadError=()=>window.dispatchEvent(new Event('vite:preloadError'));
const reconnected=()=>{online=true;window.dispatchEvent(new Event('online'));};
const settle=()=>vi.advanceTimersByTimeAsync(0);
it('reconsulta inventário quando retorna rede após falha do preload offline',async()=>{
 online=false;preloadError();expect(fetchMock).not.toHaveBeenCalled();
 fetchMock.mockResolvedValueOnce(response([next]));reconnected();await settle();
 expect(fetchMock).toHaveBeenCalledOnce();expect(newer.get()).toBe(true);
 reconnected();expect(fetchMock).toHaveBeenCalledOnce();
});
it('reconexão antes de rejeição pendente repete uma vez, sem pedido concorrente nem loop',async()=>{
 let reject!:(error:Error)=>void;
 fetchMock.mockImplementationOnce(()=>new Promise((_,no)=>{reject=no;})).mockRejectedValueOnce(Error('fixture retry'));
 preloadError();expect(fetchMock).toHaveBeenCalledOnce();reconnected();reconnected();expect(fetchMock).toHaveBeenCalledOnce();
 reject(Error('fixture prior'));await settle();expect(fetchMock).toHaveBeenCalledTimes(2);expect(newer.get()).toBe(false);
 await vi.advanceTimersByTimeAsync(9000);expect(fetchMock).toHaveBeenCalledTimes(2);
 fetchMock.mockResolvedValueOnce(response([next]));reconnected();await settle();expect(fetchMock).toHaveBeenCalledTimes(3);expect(newer.get()).toBe(true);
});
it('sucesso pendente não refetch mesmo que receba evento online',async()=>{
 let resolve!:(r:ReturnType<typeof response>)=>void;
 fetchMock.mockImplementationOnce(()=>new Promise(ok=>{resolve=ok;}));preloadError();reconnected();
 resolve(response([current]));await settle();expect(newer.get()).toBe(false);expect(fetchMock).toHaveBeenCalledOnce();
 reconnected();await settle();expect(fetchMock).toHaveBeenCalledOnce();
});
it('inventário inválido não sinaliza atualização; evento posterior pode recuperar',async()=>{
 fetchMock.mockResolvedValueOnce(response(['fonts/x.woff2']));preloadError();await settle();expect(newer.get()).toBe(false);
 fetchMock.mockResolvedValueOnce(response([next]));reconnected();await settle();expect(fetchMock).toHaveBeenCalledTimes(2);expect(newer.get()).toBe(true);
});
it('online sem verificação falhada não gera pedido',async()=>{reconnected();await settle();expect(fetchMock).not.toHaveBeenCalled();});

it('adia recuperação enquanto app oculta e verifica no próximo regresso visível, sem novo evento online',async()=>{
 online=false;preloadError();visibility='hidden';document.dispatchEvent(new Event('visibilitychange'));
 fetchMock.mockResolvedValueOnce(response([next]));reconnected();await settle();expect(fetchMock).not.toHaveBeenCalled();expect(newer.get()).toBe(false);
 visibility='visible';document.dispatchEvent(new Event('visibilitychange'));await settle();expect(fetchMock).toHaveBeenCalledOnce();expect(newer.get()).toBe(true);
});
