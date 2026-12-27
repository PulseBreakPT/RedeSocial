import {useEffect,useState} from 'react';
import {DEMO} from '../api/backend';

/** O campo e os filtros locais continuam imediatos. Durante a espera nenhum
 * termo antigo deve poder iniciar novos pedidos nem apresentar resultados. */
export function useRemoteTerm(value:string,remote=!DEMO):string|undefined{
 const [settled,setSettled]=useState(value);
 useEffect(()=>{
  if(!remote||!value){setSettled(value);return;}
  const timer=setTimeout(()=>setSettled(value),300);
  return ()=>clearTimeout(timer);
 },[value,remote]);
 return !remote||!value||settled===value?value:undefined;
}
