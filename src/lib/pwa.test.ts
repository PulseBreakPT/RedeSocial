import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({auth:vi.fn(async(..._args:unknown[])=>({on:false})),registration:vi.fn(),notification:vi.fn(async()=>'granted')}));
vi.mock('../api/backend',()=>({DEMO:false,auth:mock.auth}));
vi.mock('../api/queries',()=>({authQuery:{},queryClient:{}}));
vi.mock('./storyDrafts',()=>({pruneStoryDrafts:vi.fn()}));
import {check,newer,pushState,setPush} from './pwa';
const endpoint='https://fcm.googleapis.com/fcm/send/synthetic';
const sub={endpoint,unsubscribe:vi.fn(async()=>true)};
beforeEach(()=>{
 mock.auth.mockClear();mock.registration.mockClear();mock.notification.mockClear();sub.unsubscribe.mockClear();
 vi.stubEnv('PROD',true);
 vi.stubGlobal('PushManager',class {});
 vi.stubGlobal('Notification',{requestPermission:mock.notification});
 mock.registration.mockResolvedValue({pushManager:{getSubscription:async()=>sub}});
 Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:mock.registration}});
});
afterEach(()=>{vi.useRealTimers();Reflect.deleteProperty(navigator,'serviceWorker');vi.unstubAllEnvs();vi.unstubAllGlobals();});
it('subscrição presente no navegador não é autorização de todas as contas',async()=>{
 expect(await pushState()).toBe(false);expect(mock.auth).toHaveBeenCalledWith('pushStatus',{endpoint});
 mock.auth.mockResolvedValueOnce({on:true});
 expect(await pushState()).toBe(true);
});
it('não pede permissões ou afirma que ativou avisos num navegador não suportado',async()=>{
 Reflect.deleteProperty(navigator,'serviceWorker');expect(await setPush(true,'chave')).toBe(false);
 expect(mock.auth).not.toHaveBeenCalled();expect(mock.notification).not.toHaveBeenCalled();
});

const pendingReady=(existing=false)=>{
  const subscribe=vi.fn(async()=>sub),getSubscription=vi.fn(async()=>existing?sub:null);
  const readyRegistration={pushManager:{subscribe,getSubscription}};
  let resolve!: (value:typeof readyRegistration)=>void;
  const ready=new Promise<typeof readyRegistration>(r=>{resolve=r;});
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:mock.registration,ready}});
  return {resolve:()=>resolve(readyRegistration),subscribe,getSubscription};
};
it('desbloqueia ativação sem worker ativo e ignora uma prontidão tardia',async()=>{
  vi.useFakeTimers();const ready=pendingReady();
  let error:Error|undefined;
  const task=setPush(true,'AQID').catch(e=>{error=e;});
  await vi.advanceTimersByTimeAsync(8000);
  expect(error).toBeInstanceOf(Error);expect(error?.message).toContain('Tenta novamente');
  await task;
  ready.resolve();await vi.advanceTimersByTimeAsync(0);
  expect(ready.getSubscription).not.toHaveBeenCalled();expect(ready.subscribe).not.toHaveBeenCalled();expect(mock.auth).not.toHaveBeenCalled();
  expect(await setPush(true,'AQID')).toBe(true);
  expect(ready.subscribe).toHaveBeenCalledOnce();expect(mock.auth).toHaveBeenCalledWith('pushOn',{sub:JSON.stringify(sub)});
});
it('desbloqueia desativação sem simular sucesso nem apagar a subscrição tardiamente',async()=>{
  vi.useFakeTimers();const ready=pendingReady(true);
  let error:Error|undefined;
  const task=setPush(false,'AQID').catch(e=>{error=e;});
  await vi.advanceTimersByTimeAsync(8000);
  expect(error).toBeInstanceOf(Error);expect(error?.message).toContain('Tenta novamente');
  await task;
  ready.resolve();await vi.advanceTimersByTimeAsync(0);
  expect(ready.getSubscription).not.toHaveBeenCalled();expect(sub.unsubscribe).not.toHaveBeenCalled();expect(mock.auth).not.toHaveBeenCalled();
  expect(mock.notification).not.toHaveBeenCalled();
});
it('não limita a decisão do utilizador sobre a permissão nem deixa um timer após sucesso',async()=>{
  vi.useFakeTimers();const ready=pendingReady();ready.resolve();
  let grant!:(value:string)=>void;
  mock.notification.mockImplementationOnce(()=>new Promise<string>(r=>{grant=r;}));
  let done=false;
  const task=setPush(true,'AQID').then(r=>{done=true;return r;});
  await vi.advanceTimersByTimeAsync(30000);
  expect(done).toBe(false);expect(ready.getSubscription).not.toHaveBeenCalled();
  grant('granted');expect(await task).toBe(true);
  expect(ready.subscribe).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);
});
it('desativação continua a esperar a confirmação do servidor antes de remover a subscrição',async()=>{
  const getSubscription=vi.fn(async()=>sub);
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{ready:Promise.resolve({pushManager:{getSubscription}})}});
  let confirm!:(value:{on:boolean})=>void;
  mock.auth.mockImplementationOnce(()=>new Promise<{on:boolean}>(r=>{confirm=r;}));
  const task=setPush(false,'AQID');
  await vi.waitFor(()=>expect(mock.auth).toHaveBeenCalledWith('pushOff',{endpoint}));
  expect(sub.unsubscribe).not.toHaveBeenCalled();
  confirm({on:false});expect(await task).toBe(false);
  expect(sub.unsubscribe).toHaveBeenCalledOnce();
});

const releaseCheck=(src:string,base='/')=>{
 vi.stubEnv('BASE_URL',base);
 const script=document.createElement('script');script.type='module';script.src=src;script.dataset.testRelease='';document.head.append(script);
 const json=vi.fn<()=>Promise<unknown>>();
 const fetchMock=vi.fn(async()=>({ok:true,json}));
 vi.stubGlobal('fetch',fetchMock);
 return {json,fetchMock};
};
afterEach(()=>{newer.set(false);document.querySelectorAll('script[data-test-release]').forEach(s=>s.remove());});
it.each([
 ['só fontes',['fonts/inter.woff2']],
 ['só fragmentos',['assets/feed-abc.js','favicon.svg']],
 ['elemento inválido',['assets/index-new.js',null]],
 ['duas entradas ambíguas',['assets/index-new.js','assets/index-other.js']],
])('ignora inventário sem versão inequívoca (%s)',async(_label,list)=>{
 const {json}=releaseCheck('/assets/index-current.js');
 json.mockResolvedValue(list);
 await check();expect(newer.get()).toBe(false);
});
it('mantém a versão atual mesmo que o URL do módulo tenha parâmetros e a app viva numa subpasta',async()=>{
 const {json}=releaseCheck('/RedeSocial/assets/index-current.js?version=1','/RedeSocial/');
 json.mockResolvedValue(['assets/index-current.js','assets/feed-abc.js','fonts/inter.woff2']);
 await check();expect(newer.get()).toBe(false);
});
it('um inventário incompleto não impede reconhecer uma versão válida mais tarde',async()=>{
 const {json,fetchMock}=releaseCheck('/assets/index-current.js');
 json.mockResolvedValueOnce(['fonts/inter.woff2']).mockResolvedValueOnce(['assets/index-new.js','assets/feed-abc.js','favicon.svg']);
 await check();expect(newer.get()).toBe(false);
 await check();expect(newer.get()).toBe(true);
 expect(fetchMock).toHaveBeenCalledTimes(2);
});
it('não consulta versões usando um módulo de outra origem',async()=>{
 const {json,fetchMock}=releaseCheck('https://example.invalid/assets/index-current.js');
 json.mockResolvedValue(['assets/index-new.js']);
 await check();expect(newer.get()).toBe(false);
 expect(fetchMock).not.toHaveBeenCalled();
});
