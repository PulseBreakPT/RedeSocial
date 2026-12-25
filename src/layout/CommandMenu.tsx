import { useState, useRef, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { Search, House, Compass, MessageCircle, Bell, UsersRound, CalendarDays, Bookmark, Settings, Plus, Clapperboard, Moon, Sun, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { show } from '../ui/modal';
import { useMe } from '../api/queries';
import { Icon } from '../ui/controls';
import { fold } from '../lib/util';
import { isDark, setPrefs } from '../lib/prefs';
import { prefetch } from '../routes';
import { openComposer } from './composer-state';
import { searchText } from './navigation-gestures';
import './commands.css';

type Command={label:string;icon:LucideIcon;key?:string;to?:string;run?:()=>void};
function Commands({close}:{close:()=>void}){
 const me=useMe(),navigate=useNavigate(),[text,setText]=useState(''),[selected,setSelected]=useState(0),input=useRef<HTMLInputElement>(null),q=searchText(text),dark=isDark();
 const all:Command[]=[{label:'Início',icon:House,key:'H',to:'/'},{label:'Mensagens',icon:MessageCircle,key:'M',to:'/mensagens'},{label:'Publicar',icon:Plus,key:'N',run:()=>openComposer()},{label:'Pesquisar',icon:Search,key:'/',to:'/pesquisa'},{label:'Notificações',icon:Bell,key:'A',to:'/notificacoes'},{label:'Explorar',icon:Compass,to:'/explorar'},{label:'Vídeos',icon:Clapperboard,to:'/videos'},{label:'Amigos',icon:UsersRound,to:'/amigos'},{label:'Comunidades',icon:UsersRound,to:'/grupos'},{label:'Eventos',icon:CalendarDays,to:'/eventos'},{label:'Guardados',icon:Bookmark,to:'/guardados'},{label:'O meu perfil',icon:UsersRound,to:`/perfil/${me.handle}`},{label:'Definições',icon:Settings,to:'/definicoes'},{label:dark?'Mudar para tema claro':'Mudar para tema escuro',icon:dark?Sun:Moon,run:()=>setPrefs({theme:dark?'light':'dark'})}];
 const rows=q?[...all.filter(c=>fold(c.label).includes(fold(q))),{label:`Pesquisar «${q}»`,icon:Search,to:`/pesquisa?q=${encodeURIComponent(q)}`}]:all;
 const at=Math.min(selected,rows.length-1),choose=(c:Command|undefined)=>{if(!c)return;close();if(c.to)void navigate(c.to);else c.run?.();},move=(e:KeyboardEvent)=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=(at+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;setSelected(n);document.getElementById(`cmd-${n}`)?.scrollIntoView?.({block:'nearest'});}else if(e.key==='Enter'&&e.target===input.current){e.preventDefault();choose(rows[at]);}};
 return <Dialog title="Ir diretamente" onClose={close}><div className="largo-command" onKeyDown={move}><label className="lc-field"><Icon as={Search}/><input ref={input} aria-label="Pesquisar comandos" placeholder="Onde queres ir?" autoFocus autoComplete="off" role="combobox" aria-expanded="true" aria-controls="largo-command-results" aria-activedescendant={`cmd-${at}`} value={text} onChange={e=>{setText(e.target.value);setSelected(0);}} maxLength={80}/></label><div className="lc-list" id="largo-command-results" role="listbox" aria-label="Comandos">{rows.map((c,i)=><button type="button" role="option" aria-selected={at===i} id={`cmd-${i}`} key={c.label} onPointerEnter={()=>{setSelected(i);if(c.to)prefetch(c.to);}} onClick={()=>choose(c)}><Icon as={c.icon} size={20}/><span>{c.label}</span>{c.key?<kbd>{c.key}</kbd>:<Icon as={ArrowUpRight} size={15}/>}</button>)}</div><p className="lc-tip"><kbd>↑</kbd> <kbd>↓</kbd> navegar · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> fechar</p></div></Dialog>;
}
export function openCommands(){show(close=><Commands close={close}/>);}
