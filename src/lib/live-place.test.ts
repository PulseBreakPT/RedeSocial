import { afterEach, describe, expect, it, vi } from 'vitest';
const rpc=vi.hoisted(()=>vi.fn(async()=>({})));vi.mock('../api/backend',()=>({rpc}));
import {followPlace,stopPlace} from './live-place';
afterEach(()=>{stopPlace('m1');vi.useRealTimers();vi.restoreAllMocks();rpc.mockClear();});
describe('localização em direto no dispositivo',()=>{
 it('termina o relógio e descarta callbacks após a revogação',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-27T00:00:00Z'));let tick:PositionCallback|undefined;
  const clear=vi.fn(),watch=vi.fn((cb:PositionCallback)=>{tick=cb;return 7;});Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:watch,clearWatch:clear}});
  vi.spyOn(document,'visibilityState','get').mockReturnValue('visible');
  followPlace('m1',Date.now()+1000);expect(watch).toHaveBeenCalledTimes(1);tick!({coords:{latitude:1,longitude:2}} as GeolocationPosition);expect(rpc).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1100);expect(clear).toHaveBeenCalledWith(7);tick!({coords:{latitude:3,longitude:4}} as GeolocationPosition);expect(rpc).toHaveBeenCalledTimes(1);
 });
 it('ocultar a página cancela a captura e pede revogação, sem repetir posteriormente',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-27T00:00:00Z'));const clear=vi.fn(),watch=vi.fn(()=>9);Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:watch,clearWatch:clear}});const state=vi.spyOn(document,'visibilityState','get').mockReturnValue('visible');followPlace('m1',Date.now()+60000);state.mockReturnValue('hidden');document.dispatchEvent(new Event('visibilitychange'));expect(clear).toHaveBeenCalledWith(9);expect(rpc).toHaveBeenCalledWith('movePlace',{id:'m1',stop:true});state.mockReturnValue('visible');document.dispatchEvent(new Event('visibilitychange'));expect(watch).toHaveBeenCalledTimes(1);
 });
});
