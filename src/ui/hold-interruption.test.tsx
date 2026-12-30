// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {HoldButton} from './HoldButton';
vi.mock('./motion',async(importOriginal)=>({...await importOriginal<typeof import('./motion')>(),still:()=>false}));
vi.mock('../lib/touch',()=>({feel:vi.fn()}));
let now=10,hidden=false,next:FrameRequestCallback|undefined;
beforeEach(()=>{
 now=10;hidden=false;next=undefined;
 vi.spyOn(performance,'now').mockImplementation(()=>now);
 vi.spyOn(document,'hidden','get').mockImplementation(()=>hidden);
 vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{next=fn;return 1;});
 vi.stubGlobal('cancelAnimationFrame',()=>{next=undefined;});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
const setup=()=>{const done=vi.fn();render(<HoldButton onDone={done}>Confirmar</HoldButton>);return {done,el:screen.getByRole('button',{name:'Confirmar'})};};
const advance=()=>{now+=1000;const cb=next;next=undefined;cb?.(now);};
describe('manter premido durante interrupção da aplicação',()=>{
 it('cancela ao entrar em segundo plano, não retoma ao regressar e exige novo gesto',()=>{
  const {done,el}=setup();fireEvent.keyDown(el,{key:'Enter'});expect(next).toBeDefined();
  hidden=true;fireEvent(document,new Event('visibilitychange'));hidden=false;fireEvent(document,new Event('visibilitychange'));advance();expect(done).not.toHaveBeenCalled();
  fireEvent.keyDown(el,{key:'Enter',repeat:true});advance();expect(done).not.toHaveBeenCalled();
  fireEvent.keyUp(el,{key:'Enter'});fireEvent.keyDown(el,{key:'Enter'});advance();expect(done).toHaveBeenCalledOnce();
 });
 it('cancela ao perder foco da janela mesmo sem mudança de visibilidade',()=>{
  const {done,el}=setup();fireEvent.keyDown(el,{key:' '});fireEvent(window,new Event('blur'));advance();expect(done).not.toHaveBeenCalled();
  fireEvent.keyUp(el,{key:' '});fireEvent.keyDown(el,{key:' '});advance();expect(done).toHaveBeenCalledOnce();
 });
 it('não confirma pelo frame atrasado quando o documento está oculto',()=>{
  const {done,el}=setup();fireEvent.keyDown(el,{key:'Enter'});hidden=true;advance();expect(done).not.toHaveBeenCalled();
 });
 it('cancela pressão iniciada por toque e uma nova pressão completa confirma',()=>{
  const {done,el}=setup();
  const down=()=>fireEvent(el,new MouseEvent('pointerdown',{button:0,bubbles:true}));
  down();expect(next).toBeDefined();
  hidden=true;fireEvent(document,new Event('visibilitychange'));hidden=false;fireEvent(document,new Event('visibilitychange'));
  advance();expect(done).not.toHaveBeenCalled();
  down();advance();expect(done).toHaveBeenCalledOnce();
 });
});
