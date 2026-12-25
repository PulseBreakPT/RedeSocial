import { useEffect, useRef, useState, type PointerEvent, type MouseEvent, type KeyboardEvent } from 'react';
import { CalendarDays, Clapperboard, Compass, FileText, House, Image, MessageCircle, Plus, Search, UsersRound, X, BarChart3, Bookmark, Bell, Settings, type LucideIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import * as stylex from '@stylexjs/stylex';
import { deckTheme } from '../theme/themes';
import { useMe } from '../api/queries';
import { Avatar, Go, Icon } from '../ui/controls';
import { feel } from '../lib/touch';
import { saving } from '../lib/prefs';
import { toast } from '../ui/toast';
import { still } from '../ui/motion';
import { prefetch } from '../routes';
import { openComposer, type ComposerStart } from './composer-state';
import { adjacentPrimary, primaryIndex, searchText, swipeDirection } from './navigation-gestures';
import './mobile-nav.css';

type Panel = 'create' | 'search' | 'home' | 'video' | 'messages' | 'account';
type Shortcut = { label: string; icon: LucideIcon; to?: string; start?: ComposerStart; story?: boolean };
const CREATE: Shortcut[] = [{label:'Publicação',icon:FileText,start:'texto'},{label:'Fotografia',icon:Image,start:'foto'},{label:'Vídeo',icon:Clapperboard,start:'video'},{label:'Sondagem',icon:BarChart3,start:'sondagem'},{label:'História',icon:Plus,story:true}];
const QUICK: Record<Exclude<Panel,'create'|'search'>, Shortcut[]> = {
  home: [{label:'Explorar',icon:Compass,to:'/explorar'},{label:'Notificações',icon:Bell,to:'/notificacoes'},{label:'Guardados',icon:Bookmark,to:'/guardados'}],
  video: [{label:'Diretos',icon:Clapperboard,to:'/diretos'},{label:'Publicar vídeo',icon:Plus,start:'video'}],
  messages: [{label:'Conversas',icon:MessageCircle,to:'/mensagens'},{label:'Amigos',icon:UsersRound,to:'/amigos'},{label:'Pesquisar mensagens',icon:Search,to:'/pesquisa?ver=mensagens'}],
  account: [{label:'Definições',icon:Settings,to:'/definicoes'},{label:'Notificações',icon:Bell,to:'/notificacoes'},{label:'Eventos',icon:CalendarDays,to:'/eventos'}],
};
const LABEL = {create:'Criar',search:'Pesquisar',home:'Atalhos do início',video:'Atalhos de vídeo',messages:'Atalhos de mensagens',account:'Atalhos da conta'};

export function MobileNav({ hidden, onMenu, messages, requests, drawer }: { hidden:boolean; onMenu:()=>void; messages:number; requests:number; drawer:boolean }) {
  const {pathname}=useLocation(), navigate=useNavigate(), me=useMe(), [small,setSmall]=useState(false), [panel,setPanel]=useState<Panel>(), [query,setQuery]=useState('');
  const dock=useRef<HTMLElement>(null), dialog=useRef<HTMLDialogElement>(null), trigger=useRef<HTMLElement|null>(null), route=useRef(pathname), touch=useRef<{id:number;x:number;y:number;at:number;panel?:Panel;held?:boolean;timer?:ReturnType<typeof setTimeout>}|null>(null), swallow=useRef(0);
  const sheetPull=useRef<{id:number;y:number;x:number}|null>(null);
  const clear=()=>{clearTimeout(touch.current?.timer);touch.current=null;};
  const close=()=>{setPanel(undefined);setQuery('');};
  const open=(p:Panel,el?:HTMLElement)=>{trigger.current=el??document.activeElement as HTMLElement;setPanel(p);setSmall(false);feel('toque');};
  useEffect(()=>{ if(route.current!==pathname){route.current=pathname;close();setSmall(false);clear();} },[pathname]);
  useEffect(()=>{ if(hidden||drawer)close(); },[hidden,drawer]);
  useEffect(()=>{if(saving())return;const timer=setTimeout(()=>{if(document.visibilityState==='visible'){const a=adjacentPrimary(pathname,-1),b=adjacentPrimary(pathname,1);if(a)prefetch(a);if(b)prefetch(b);prefetch('/pesquisa');}},800);return()=>clearTimeout(timer);},[pathname]);
  useEffect(()=>{ if(!panel)return; const el=dialog.current;if(!el)return; if(!el.open)el.showModal();if(panel==='search')el.querySelector('input')?.focus();else el.querySelector<HTMLElement>('[data-action]')?.focus({preventScroll:true});return()=>{if(el.open)el.close();if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true});}; },[panel]);
  useEffect(()=>{let last=scrollY,travel=0,frame=0,host:Element|Document=document,offset=scrollY;const update=()=>{frame=0;const y=offset,delta=y-last;last=y;travel=delta*travel<0?delta:travel+delta;if(y<70||travel<-24){setSmall(false);travel=0;}else if(travel>50){setSmall(true);travel=0;}};const scroll=(e:Event)=>{const el=e.target;if(pathname==='/videos'||el instanceof Element&&(el.closest('dialog,[popover]')||el.scrollHeight<=el.clientHeight+3))return;const target=el instanceof Element?el:document, next=target===document?scrollY:(target as Element).scrollTop;if(target!==host){host=target;last=next;travel=0;}offset=next;frame ||= requestAnimationFrame(update);};window.addEventListener('scroll',scroll,{passive:true,capture:true});return()=>{window.removeEventListener('scroll',scroll,true);cancelAnimationFrame(frame);clear();};},[pathname]);
  const pointerDown=(e:PointerEvent<HTMLElement>)=>{if(e.pointerType!=='touch'||!e.isPrimary||e.button!==0)return;clear();const el=(e.target as Element).closest<HTMLElement>('[data-shortcut]');const p=el?.dataset.shortcut as Panel|undefined;const next={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,panel:p} as NonNullable<typeof touch.current>;touch.current=next;if(p)next.timer=setTimeout(()=>{if(touch.current===next){next.held=true;feel('agarra');el?.setAttribute('data-held','');}},420);};
  const pointerMove=(e:PointerEvent<HTMLElement>)=>{const g=touch.current;if(!g||g.id!==e.pointerId)return;if(Math.hypot(e.clientX-g.x,e.clientY-g.y)>9){clearTimeout(g.timer);g.held=false;dock.current?.querySelector('[data-held]')?.removeAttribute('data-held');}};
  const pointerEnd=(e:PointerEvent<HTMLElement>)=>{const g=touch.current;if(!g||g.id!==e.pointerId)return;clear();dock.current?.querySelector('[data-held]')?.removeAttribute('data-held');if(e.type==='pointercancel')return;if(g.held&&g.panel){swallow.current=performance.now()+500;open(g.panel,dock.current?.querySelector<HTMLElement>(`[data-shortcut=${g.panel}]`)??undefined);return;}const dir=swipeDirection(g,{x:e.clientX,y:e.clientY},e.timeStamp-g.at,48);if(dir){swallow.current=performance.now()+500;const to=adjacentPrimary(pathname,dir);if(to){feel('passo');void navigate(to,{viewTransition:!still()});}}};
  const preventTap=(e:MouseEvent<HTMLElement>)=>{if(e.detail!==0&&performance.now()<swallow.current){e.preventDefault();e.stopPropagation();swallow.current=0;}};
  const key=(e:KeyboardEvent<HTMLElement>)=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){const el=(e.target as Element).closest<HTMLElement>('[data-shortcut]');if(el){e.preventDefault();open(el.dataset.shortcut as Panel,el);}}};
  const tab=(to:string,label:string,icon:LucideIcon,shortcut:Panel,dot=false)=> <Go to={to} data-tab data-shortcut={shortcut} aria-current={(to==='/'?pathname==='/':pathname===to||pathname.startsWith(to+'/'))?'page':undefined} aria-label={label} onContextMenu={e=>{e.preventDefault();if(!touch.current)open(shortcut,e.currentTarget);}}><span className="ln-icon"><Icon as={icon} size={22}/>{dot&&<i aria-hidden className="ln-dot"/>}</span><span className="ln-label">{shortcut==='messages'?<><span className="ln-label-long">{label}</span><span className="ln-label-short" aria-hidden>Chat</span></>:label}</span></Go>;
  const select=(a:Shortcut)=>{close();feel('toque');if(a.to)void navigate(a.to,{viewTransition:!still()});else if(a.story)void import('../features/Stories').then(m=>m.openStoryMaker(),()=>toast('Não foi possível abrir as histórias. Tenta novamente.'));else if(a.start)openComposer(a.start);};
  const search=()=>{const q=searchText(query);close();void navigate(q?`/pesquisa?q=${encodeURIComponent(q)}`:'/pesquisa',{viewTransition:!still()});};
  const active=primaryIndex(pathname), searching=pathname==='/pesquisa', compact=small&&!panel;
  return <>
    <nav ref={dock} aria-label="Acessos principais" className={`largo-dock ${stylex.props(deckTheme).className??''}`} data-compact={compact?'sim':undefined} data-hidden={hidden?'sim':undefined} data-drawer={drawer?'sim':undefined} data-active={active<0?(searching?'search':'menu'):active} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onClickCapture={preventTap} onKeyDown={key} onFocusCapture={()=>setSmall(false)}>
      <div className="ln-pilla" aria-label="Desliza para mudar de separador">
        <span className="ln-indicador" aria-hidden/>
        {tab('/','Início',House,'home')}{tab('/videos','Vídeos',Clapperboard,'video')}
        <button type="button" className="ln-criar" aria-label="Criar publicação" aria-haspopup="dialog" aria-expanded={panel==='create'} onClick={e=>open('create',e.currentTarget)}><span><Icon as={Plus} size={24}/></span></button>
        {tab('/mensagens','Mensagens',MessageCircle,'messages',messages>0)}
        <button type="button" data-tab data-shortcut="account" data-section-active={active<0&&!searching||undefined} aria-label="Menu" aria-haspopup="dialog" onClick={onMenu} onContextMenu={e=>{e.preventDefault();if(!touch.current)open('account',e.currentTarget);}}><span className="ln-icon"><Avatar who={me} size={24}/>{requests>0&&<i aria-hidden className="ln-dot"/>}</span><span className="ln-label">Menu</span></button>
      </div>
      <button type="button" className="ln-search" aria-label="Pesquisar no Largo" aria-current={searching?'page':undefined} aria-haspopup="dialog" aria-expanded={panel==='search'} onPointerEnter={()=>prefetch('/pesquisa')} onClick={e=>open('search',e.currentTarget)}><Icon as={Search} size={23}/></button>
    </nav>
    {panel&&<dialog ref={dialog} className="ln-dialog" data-kind={panel} aria-label={LABEL[panel]} onCancel={e=>{e.preventDefault();close();}} onPointerDown={e=>{if(e.target===e.currentTarget)close();}}><section className="ln-sheet"><header onPointerDown={e=>{if(e.pointerType==='touch'&&e.isPrimary&&!(e.target as Element).closest('button')){sheetPull.current={id:e.pointerId,x:e.clientX,y:e.clientY}; e.currentTarget.setPointerCapture?.(e.pointerId);}}} onPointerUp={e=>{const g=sheetPull.current;sheetPull.current=null;if(g?.id===e.pointerId&&e.clientY-g.y>65&&e.clientY-g.y>Math.abs(e.clientX-g.x)*1.5)close();}} onPointerCancel={()=>{sheetPull.current=null;}}><div><span className="ln-kicker">LARGO</span><h2>{LABEL[panel]}</h2></div><button type="button" className="ln-fechar" aria-label="Fechar atalhos" onClick={close}><Icon as={X} size={20}/></button></header>
      {panel==='search'?<><form onSubmit={e=>{e.preventDefault();search();}} className="ln-query"><Icon as={Search} size={22}/><input aria-label="O que procuras?" placeholder="Pessoas, publicações, comunidades…" type="search" value={query} onChange={e=>setQuery(e.target.value)} maxLength={80} enterKeyHint="search"/><button type="submit" aria-label="Executar pesquisa"><Icon as={Search}/></button></form><div className="ln-hints"><button type="button" onClick={()=>select({label:'Explorar',icon:Compass,to:'/explorar'})}>Explorar o Largo</button><button type="button" onClick={()=>select({label:'Amigos',icon:UsersRound,to:'/amigos'})}>Encontrar amigos</button></div></>:<div className="ln-actions">{(panel==='create'?CREATE:QUICK[panel]).map(a=><button type="button" key={a.label} data-action onClick={()=>select(a)}><span className="ln-action-icon"><Icon as={a.icon} size={21}/></span>{a.label}</button>)}</div>}
    </section></dialog>}
  </>;
}
