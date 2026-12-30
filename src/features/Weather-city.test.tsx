// @vitest-environment jsdom
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {cleanup,render,renderHook,screen,waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {useWeather,WeatherNow} from './Weather';
const env=vi.hoisted(()=>({city:'Faro',weather:true,request:vi.fn()}));
vi.mock('../api/queries',()=>({useMe:()=>({city:env.city}),q:(name:string,input:{city?:string})=>({queryKey:[name,input],queryFn:()=>env.request(input.city??env.city)})}));
vi.mock('../lib/prefs',()=>({usePrefs:()=>({weather:env.weather})}));
let client:QueryClient;
const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
beforeEach(()=>{client=new QueryClient({defaultOptions:{queries:{retry:false}}});env.weather=true;env.city='Faro';env.request.mockReset().mockImplementation(async (city:string)=>({city,lost:true}));});
afterEach(()=>{cleanup();client.clear();});
it('usa a cidade do perfil na primeira consulta; mudança de perfil não reutiliza previsão anterior',async()=>{
 const {result,rerender}=renderHook(()=>useWeather(),{wrapper});
 await waitFor(()=>expect(result.current.data?.city).toBe('Faro'));
 env.city='Braga';rerender();expect(result.current.data?.city).not.toBe('Faro');
 await waitFor(()=>expect(result.current.data?.city).toBe('Braga'));
 expect(env.request.mock.calls).toEqual([['Faro'],['Braga']]);
});
it('respeita cidade explícita e preferência de não mostrar meteorologia',async()=>{
 const {result,rerender}=renderHook(()=>useWeather('Évora'),{wrapper});
 await waitFor(()=>expect(result.current.data?.city).toBe('Évora'));expect(env.request).toHaveBeenCalledOnce();
 env.weather=false;env.city='Porto';rerender();expect(env.request).toHaveBeenCalledOnce();
 cleanup();client.clear();env.request.mockClear();
 renderHook(()=>useWeather(),{wrapper});expect(env.request).not.toHaveBeenCalled();
});
it('não consulta sem cidade e mostra a ação legítima para a indicar',()=>{
 env.city='';render(<WeatherNow/>,{wrapper});expect(screen.getByRole('button',{name:'Ver o tempo'})).toBeTruthy();expect(env.request).not.toHaveBeenCalled();
});
it('previsão indisponível deixa ação acessível para consultar ou mudar a cidade',async()=>{
 env.request.mockResolvedValue(null);render(<WeatherNow/>,{wrapper});
 await waitFor(()=>expect(screen.getByRole('button',{name:'Tempo indisponível'})).toBeTruthy());
});
