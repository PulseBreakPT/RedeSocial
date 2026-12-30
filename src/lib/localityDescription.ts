import {CITY_DESCRIPTIONS} from './cityDescriptions';
export const aliases:Record<string,string>={'Gandra (Paredes, Porto)':'Gandra','Rio Tinto (Gondomar, Porto)':'Rio Tinto','Fiães (Santa Maria da Feira, Aveiro)':'Fiães','Lordelo (Paredes, Porto)':'Lordelo','Lourosa (Santa Maria da Feira, Aveiro)':'Lourosa','Rebordosa (Paredes, Porto)':'Rebordosa','Valbom (Gondomar, Porto)':'Valbom'};
export const description=(name:string)=>CITY_DESCRIPTIONS[aliases[name]??name];
