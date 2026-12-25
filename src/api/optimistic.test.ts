import {expect,it} from 'vitest';
import {OptimisticLane} from './optimistic';
it('aplica imediatamente, conserva o último estado confirmado e reverte apenas a intenção que falhar',async()=>{
 let shown=false, errors=0;const lane=new OptimisticLane(false);let release!:()=>void;
 const a=lane.enqueue(true,()=>new Promise<void>(ok=>release=ok),v=>shown=v,()=>errors++,()=>{});expect(shown).toBe(true);
 const b=lane.enqueue(false,()=>Promise.reject(new Error('teste')),v=>shown=v,()=>errors++,()=>{});expect(shown).toBe(false);await Promise.resolve();release();await a;await b;expect(shown).toBe(true);expect(errors).toBe(1);
});
it('uma falha antiga não substitui a intenção mais recente',async()=>{let shown=0;const lane=new OptimisticLane(0);const a=lane.enqueue(1,()=>Promise.reject('erro'),v=>shown=v,()=>{},()=>{});const b=lane.enqueue(2,()=>Promise.resolve(),v=>shown=v,()=>{},()=>{});await a;await b;expect(shown).toBe(2);});
