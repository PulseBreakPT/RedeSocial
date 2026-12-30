import {expect,it} from 'vitest';
import {searchLocalities,localityById,lookupWeatherCity} from './localidades';
it('encontra terras de Portugal continental e ilhas sem depender dos acentos',async()=>{
 for(const name of ['Évora','Funchal','Ponta Delgada','Almancil','Mogadouro']){const query=name.normalize('NFD').replace(/\p{M}/gu,'');const found=(await searchLocalities(query)).find(p=>p.name===name);expect(found,name).toBeDefined();expect(await localityById(found!.id)).toEqual(found);expect(await lookupWeatherCity(name)).toMatchObject({name,lat:found!.lat,lng:found!.lng});}
});
it('desambigua Lagoa no Algarve e Açores e limita sugestões',async()=>{
 const a=await lookupWeatherCity('Lagoa'),b=await lookupWeatherCity('Lagoa (Açores)');expect(a?.lng).toBeGreaterThan(-10);expect(b?.lng).toBeLessThan(-20);expect((await searchLocalities('Lagoa')).map(p=>p.name)).toContain('Lagoa (Açores)');expect((await searchLocalities('Vila')).length).toBeLessThanOrEqual(12);expect(await localityById('l:g999999999999')).toBeUndefined();
});
