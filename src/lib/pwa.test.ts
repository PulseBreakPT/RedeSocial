import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({auth:vi.fn(async(..._args:unknown[])=>({on:false})),registration:vi.fn(),notification:vi.fn(async()=>'granted')}));
vi.mock('../api/backend',()=>({DEMO:false,auth:mock.auth}));
vi.mock('../api/queries',()=>({authQuery:{},queryClient:{}}));
vi.mock('./storyDrafts',()=>({pruneStoryDrafts:vi.fn()}));
import {pushState,setPush} from './pwa';
const endpoint='https://fcm.googleapis.com/fcm/send/synthetic';
const sub={endpoint,unsubscribe:vi.fn(async()=>true)};
beforeEach(()=>{
 mock.auth.mockClear();mock.registration.mockClear();mock.notification.mockClear();
 vi.stubEnv('PROD',true);
 vi.stubGlobal('PushManager',class {});
 vi.stubGlobal('Notification',{requestPermission:mock.notification});
 mock.registration.mockResolvedValue({pushManager:{getSubscription:async()=>sub}});
 Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:mock.registration}});
});
afterEach(()=>{Reflect.deleteProperty(navigator,'serviceWorker');vi.unstubAllEnvs();vi.unstubAllGlobals();});
it('subscrição presente no navegador não é autorização de todas as contas',async()=>{
 expect(await pushState()).toBe(false);expect(mock.auth).toHaveBeenCalledWith('pushStatus',{endpoint});
 mock.auth.mockResolvedValueOnce({on:true});
 expect(await pushState()).toBe(true);
});
it('não pede permissões ou afirma que ativou avisos num navegador não suportado',async()=>{
 Reflect.deleteProperty(navigator,'serviceWorker');expect(await setPush(true,'chave')).toBe(false);
 expect(mock.auth).not.toHaveBeenCalled();expect(mock.notification).not.toHaveBeenCalled();
});
