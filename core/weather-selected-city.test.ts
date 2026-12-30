import {expect,it,vi} from 'vitest';
import {forecaster} from './weather';
const T0=Date.UTC(2026,11,30,9), HOUR=3600000;
const met=()=>({properties:{timeseries:Array.from({length:60},(_,i)=>({time:new Date(T0+i*HOUR).toISOString(),data:{instant:{details:{air_temperature:15,relative_humidity:60,wind_speed:3}},next_1_hours:{summary:{symbol_code:'fair_day'}}}}))}});
const provider=()=>vi.fn(async (u:string)=>new Response(JSON.stringify(u.includes('geocoding')?{}:met())));
it('resolve diretamente as duas Lagoas distintas e envia apenas coordenadas aproximadas da terra',async()=>{
 const get=provider(),ask=forecaster({get});
 expect(await ask('Lagoa (Açores)',T0)).toMatchObject({city:'Lagoa (Açores)',place:'Lagoa (Açores), Portugal'});
 expect(await ask('Lagoa',T0)).toMatchObject({city:'Lagoa',place:'Lagoa, Portugal'});
 expect(get.mock.calls.map(([url])=>url)).toEqual([
  'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.74&lon=-25.57',
  'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.14&lon=-8.45'
 ]);
});
it('não usa uma resolução antiga errada para uma cidade agora canónica',async()=>{
 const get=provider(),keep={get:()=>JSON.stringify({spots:[['lagoa (acores)',{name:'Lagoa, Portugal',lat:37.14,lng:-8.45}]]}),set:vi.fn()};
 expect(await forecaster({get,keep})('Lagoa (Açores)',T0)).toMatchObject({city:'Lagoa (Açores)',place:'Lagoa (Açores), Portugal'});
 expect(get.mock.calls.map(([url])=>url)).toEqual(['https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.74&lon=-25.57']);
});
