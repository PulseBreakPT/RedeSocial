import {afterEach,expect,it,vi} from 'vitest';
import {outside} from './live';
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
it('review não usa Notification da origem partilhada mesmo quando a permissão já está granted',()=>{
 const construct=vi.fn();
 class MockNotification{static permission='granted';onclick:unknown;constructor(...args:unknown[]){construct(...args);}close(){}}
 vi.stubGlobal('Notification',MockNotification);vi.spyOn(document,'visibilityState','get').mockReturnValue('hidden');
 outside('Synthetic','Fixture','/avisos','fixture',true);expect(construct).not.toHaveBeenCalled();
 outside('Normal fixture','Normal body','/avisos','normal-fixture',false);expect(construct).toHaveBeenCalledOnce();
});
