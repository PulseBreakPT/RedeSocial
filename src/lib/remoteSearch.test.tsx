// @vitest-environment jsdom
import {act,renderHook} from '@testing-library/react';
import {QueryClient,QueryClientProvider,useQuery} from '@tanstack/react-query';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import type {ReactNode} from 'react';
import {useRemoteTerm} from './remoteSearch';

beforeEach(()=>vi.useFakeTimers());
afterEach(()=>vi.useRealTimers());
it('dez teclas próximas produzem somente um termo remoto, após 300 ms',()=>{
 const {result,rerender,unmount}=renderHook(({q})=>useRemoteTerm(q,true),{initialProps:{q:''}});
 for(let n=1;n<=10;n++){rerender({q:'x'.repeat(n)});expect(result.current).toBeUndefined();act(()=>vi.advanceTimersByTime(20));}
 act(()=>vi.advanceTimersByTime(279));expect(result.current).toBeUndefined();
 act(()=>vi.advanceTimersByTime(1));expect(result.current).toBe('xxxxxxxxxx');
 rerender({q:'nova'});expect(result.current).toBeUndefined();
 rerender({q:''});expect(result.current).toBe('');
 rerender({q:'sai'});unmount();expect(vi.getTimerCount()).toBe(0);
});
it('modo local nunca espera e pesquisa inicial por ligação não é atrasada',()=>{
 const {result,rerender}=renderHook(({q,remote})=>useRemoteTerm(q,remote),{initialProps:{q:'ligação',remote:true}});
 expect(result.current).toBe('ligação');rerender({q:'local',remote:false});expect(result.current).toBe('local');
});
it('a resposta de consulta anterior não aparece no termo recém-digitado',async()=>{
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
 const pending=new Map<string,(v:string)=>void>(),fetch=vi.fn((q:string)=>new Promise<string>(resolve=>pending.set(q,resolve)));
 const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
 const {result,rerender,unmount}=renderHook(({q})=>{
  const term=useRemoteTerm(q,true),query=useQuery({queryKey:['search',term??''],enabled:!!term,queryFn:()=>fetch(term!)});
  return term?query.data:undefined;
 },{initialProps:{q:'antigo'},wrapper});
 expect(fetch).toHaveBeenCalledWith('antigo');
 rerender({q:'novo'});expect(result.current).toBeUndefined();
 await act(async()=>{pending.get('antigo')!('conteúdo antigo');await vi.advanceTimersByTimeAsync(299);});
 expect(result.current).toBeUndefined();expect(fetch).toHaveBeenCalledTimes(1);
 await act(async()=>{await vi.advanceTimersByTimeAsync(1);});
 expect(fetch).toHaveBeenCalledWith('novo');expect(result.current).toBeUndefined();
 await act(async()=>{pending.get('novo')!('conteúdo novo');await vi.advanceTimersByTimeAsync(10);});
 expect(result.current).toBe('conteúdo novo');unmount();client.clear();
});
