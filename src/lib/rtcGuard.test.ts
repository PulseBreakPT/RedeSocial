import { describe,expect,it } from 'vitest';
import type { Live,Room } from '../../core/types';
import { ACCESS_MAX_AGE_MS,ACCESS_POLL_MS,accessExpired, signalFor,ownRoomSeat } from './rtcGuard';
describe('integridade de sessão audiovisual',()=>{
 it('ignora envelopes de outra sala, outro destino ou próprio remetente',()=>{
  const e={t:'sinal',room:'sala-a',to:'p1',from:'p2',data:{}} as const;
  expect(signalFor(e,'sala-a','p1')).toBe(true);
  expect(signalFor(e,'sala-b','p1')).toBe(false);expect(signalFor(e,'sala-a','p3')).toBe(false);
  expect(signalFor({...e,from:'p1'},'sala-a','p1')).toBe(false);
  expect(signalFor({t:'parou',room:'sala-a'} as Live,'sala-a','p1')).toBe(false);
 });
 it('um lugar próprio é único e fica inválido quando termina ou desaparece',()=>{
  const m={peer:'p1',role:'orador'} as Room['members'][number];
  const r={id:'sala-a',mine:'orador',ended:false,members:[m]} as Room;
  expect(ownRoomSeat(r,'p1')).toBe(m);
  expect(ownRoomSeat({...r,members:[m,m]},'p1')).toBeUndefined();
  expect(ownRoomSeat({...r,members:[]},'p1')).toBeUndefined();
  expect(ownRoomSeat({...r,ended:true},'p1')).toBeUndefined();
  expect(ownRoomSeat({...r,mine:undefined},'p1')).toBeUndefined();
 });
});

it('a verificação de acesso não se prolonga indefinidamente sem resposta',()=>{expect(ACCESS_POLL_MS).toBeLessThan(ACCESS_MAX_AGE_MS);expect(accessExpired(1000,1000+ACCESS_MAX_AGE_MS)).toBe(false);expect(accessExpired(1000,1001+ACCESS_MAX_AGE_MS)).toBe(true);});
