// @vitest-environment jsdom
import { act,cleanup,render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
const rpc=vi.hoisted(()=>vi.fn().mockResolvedValue({}));
vi.mock('../api/backend',()=>({rpc}));
import {flushSeen,useSeen} from './seen';
let time=1000,state:DocumentVisibilityState='visible';
class Eye{
 static all:Eye[]=[];
 observe=vi.fn();disconnect=vi.fn();
 constructor(private cb:IntersectionObserverCallback){Eye.all.push(this);}
 emit(up:boolean){this.cb([{isIntersecting:up,intersectionRatio:up?0.65:0,intersectionRect:{height:up?200:0},rootBounds:{height:800}} as IntersectionObserverEntry],this as unknown as IntersectionObserver);}
}
const view=()=>{function Card(){const ref=useRef<HTMLElement>(null);useSeen(ref,'post-ficticio');return <article ref={ref}>Fictício</article>;}return render(<Card/>);};
const change=(v:DocumentVisibilityState)=>{state=v;act(()=>document.dispatchEvent(new Event('visibilitychange')));};
const sent=()=>rpc.mock.calls.flatMap(([,args])=>args.list as {id:string;ms:number}[]);
beforeEach(()=>{state='visible';time=1000;Eye.all=[];rpc.mockClear();vi.spyOn(document,'visibilityState','get').mockImplementation(()=>state);vi.spyOn(performance,'now').mockImplementation(()=>time);vi.stubGlobal('IntersectionObserver',Eye);});
afterEach(async()=>{cleanup();await flushSeen();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('fecha o intervalo ao esconder, sem somar o tempo em segundo plano',async()=>{
 const v=view();const first=Eye.all[0]!;first.emit(true);time=2000;change('hidden');
 expect(sent()).toEqual([{id:'post-ficticio',ms:1000}]);expect(first.disconnect).toHaveBeenCalledOnce();
 time=62000;change('visible');const fresh=Eye.all[1]!;fresh.emit(true);time=63100;v.unmount();await flushSeen();
 expect(sent()).toEqual([{id:'post-ficticio',ms:1000},{id:'post-ficticio',ms:1100}]);
});
it('não observa nem conta durante ocultação e exige cruzamento fresco ao regressar',async()=>{
 state='hidden';const v=view();expect(Eye.all).toHaveLength(0);time=15000;change('visible');expect(Eye.all).toHaveLength(1);
 time=16000;v.unmount();await flushSeen();expect(sent()).toEqual([]);
});
it('ignora callbacks antigos depois de recuperar mesmo que indiquem cruzamento',async()=>{
 const v=view();const old=Eye.all[0]!;old.emit(true);time=1300;change('hidden');time=9000;change('visible');
 old.emit(true);time=15000;v.unmount();await flushSeen();expect(sent()).toEqual([]);
});
it('continua a medir cruzamento real durante a sessão visível e evita duplicação no hide',async()=>{
 const v=view();Eye.all[0]!.emit(true);time=1800;Eye.all[0]!.emit(false);time=2000;change('hidden');change('hidden');v.unmount();await flushSeen();
 expect(sent()).toEqual([{id:'post-ficticio',ms:800}]);
});
