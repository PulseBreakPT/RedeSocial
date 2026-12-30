import {expect,it} from 'vitest';
import {CITY_DESCRIPTIONS} from './cityDescriptions';
import {aliases,description} from './localityDescription';
import {lookupWeatherCity} from '../../core/localidades';
it('todas as descrições verificadas correspondem a uma localidade canónica',async()=>{
 const byName=new Map(Object.entries(aliases).map(([label,name])=>[name,label]));
 expect(Object.keys(CITY_DESCRIPTIONS)).toHaveLength(174);
 for(const name of Object.keys(CITY_DESCRIPTIONS)){const label=byName.get(name)??name;expect(await lookupWeatherCity(label),label).toBeDefined();expect(description(label),label).toBe(CITY_DESCRIPTIONS[name]);}
 expect(description('Fiães (Melgaço, Viana do Castelo)')).toBeUndefined();expect(description('Rio Tinto (Esposende, Braga)')).toBeUndefined();
});
