import {useEffect,useId,useLayoutEffect,useState} from 'react';
import {Field} from '../ui/controls';
import {Text} from '../ui/kit';
import type {Locality} from '../../core/localidades';
import * as stylex from '@stylexjs/stylex';
import {c} from '../theme/tokens.stylex';
import {description} from '../lib/localityDescription';
const styles=stylex.create({list:{maxHeight:280,overflowY:'auto',borderWidth:1,borderStyle:'solid',borderColor:c.rule,borderRadius:12},item:{padding:'10px 12px',cursor:'pointer'},active:{backgroundColor:c.hover}});
export function CityPicker({value,onChange,initial}:{value?:Locality;onChange:(p?:Locality)=>void;initial?:{query:string;focus:boolean;start:number|null;end:number|null}}) {
  const [query,setQuery]=useState(initial?.query??value?.name??''),[open,setOpen]=useState(initial?.focus===true),[items,setItems]=useState<Locality[]>([]),[index,setIndex]=useState(-1),[status,setStatus]=useState(''),id=useId();
  useLayoutEffect(()=>{if(initial?.focus){const field=document.getElementById(`${id}-input`) as HTMLInputElement|null;field?.focus();if(initial.start!==null&&initial.end!==null)field?.setSelectionRange(initial.start,initial.end);}},[id,initial]);
  useEffect(()=>{
    setItems([]);setIndex(-1);
    if(!open || !query.trim() || value?.name===query){setStatus('');return;}
    let alive=true,failed=false,generation=0;
    const run=()=>{
      failed=false;
      const started=generation;
      setStatus('A procurar localidades…');
      void import('../../core/localidades').then(m=>m.searchLocalities(query)).then(result=>{if(alive){setItems(result);setStatus(result.length?(result.length===1?'1 sugestão disponível.':`${result.length} sugestões disponíveis.`):'Não encontrámos esta localidade. Podes deixar o campo em branco.');}},()=>{if(alive){if(started!==generation&&navigator.onLine!==false){run();return;}failed=true;setStatus(navigator.onLine===false?'Sem ligação. A aguardar rede para procurar localidades…':'Não foi possível carregar as localidades. Volta a escrever para tentar outra vez.');}});
    };
    const online=()=>{generation++;if(failed)run();};
    window.addEventListener('online',online);run();
    return()=>{alive=false;window.removeEventListener('online',online);};
  },[query,open,value]);
  useEffect(()=>{if(open&&index>=0&&items[index])document.getElementById(`${id}-${items[index]!.id}`)?.scrollIntoView?.({block:'nearest'});},[open,index,items,id]);
  const choose=(p:Locality)=>{onChange(p);setQuery(p.name);setOpen(false);setIndex(-1);};
  return <div>
    <Field id={`${id}-input`} label="Cidade ou localidade (opcional)" aria-label="Cidade ou localidade (opcional)" role="combobox" autoComplete="off" maxLength={60} aria-autocomplete="list" aria-expanded={open&&items.length>0} aria-controls={open&&items.length?id:undefined} aria-activedescendant={open&&index>=0&&items[index]?`${id}-${items[index]!.id}`:undefined} value={query} aria-describedby={`${id}-hint`} hintId={`${id}-hint`} hint="Usamos a localidade para o tempo. Não aparece no perfil sem mudares a sua visibilidade." onFocus={()=>setOpen(true)} onBlur={()=>{setOpen(false);if(!value)setQuery('');}} onChange={e=>{onChange(undefined);setQuery(e.target.value);setOpen(true);}} onKeyDown={e=>{
      if(e.nativeEvent.isComposing)return;
      if(e.key==='Escape'){setOpen(false);return;}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!items.length)return;e.preventDefault();setOpen(true);setIndex(i=>e.key==='ArrowDown'?(i+1)%items.length:(i<=0?items.length-1:i-1));}
      if(e.key==='Enter'&&open&&items.length){e.preventDefault();choose(items[index<0?0:index]!);}
    }}/>
    {open&&items.length>0&&<div role="listbox" aria-label="Localidades em Portugal" id={id} {...stylex.props(styles.list)}>{items.map((p,i)=><div id={`${id}-${p.id}`} key={p.id} role="option" aria-selected={i===index} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(p)} {...stylex.props(styles.item,i===index&&styles.active)}><strong>{p.name}</strong><Text kind="small">{[p.municipality,p.region].filter((v,j,a)=>v&&a.indexOf(v)===j).join(' · ')}</Text>{description(p.name)&&<Text kind="small">{description(p.name)}</Text>}</div>)}</div>}
    {value&&description(value.name)&&<Text kind="small">{description(value.name)}</Text>}
    <span role="status" aria-live="polite">{open&&<Text as="span" kind="small">{status}</Text>}</span>
    <Text kind="small">Localidades: <a href="https://www.geonames.org/">GeoNames</a> e <a href="https://www.dgterritorio.gov.pt/dados-abertos">DGT</a>, CC BY 4.0.</Text>
  </div>;
}
