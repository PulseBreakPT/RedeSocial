// Menu de ações. Vive sozinho porque a moldura o usa logo no arranque, e o resto das peças não.
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { Check, EllipsisVertical, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { c, ease } from '../theme/tokens.stylex';
import { Go, Icon, IconButton } from './controls';
import { towardSubmenu } from './menu-aim';

const pop = stylex.keyframes({ from: { opacity: 0, transform: 'scale(.82)' } });
const s = stylex.create({
  quick: { display: 'flex', gap: 2, padding: 4 },
  quickOne: { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: '50%', color: { default: c.second, ':hover': c.like }, backgroundColor: { default: 'transparent', ':hover': c.hover }, transitionProperty: 'scale', transitionDuration: '120ms', scale: { default: null, ':hover': 1.14 }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  quickOn: { color: c.like, backgroundColor: c.hover },
  menu: { pointerEvents: 'auto', position: 'fixed', inset: 'auto', margin: 0, padding: 6, minWidth: 232, maxWidth: 'min(340px, calc(100vw - 16px))', maxHeight: 'min(70dvh, 560px)', overflowY: 'auto', borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 16, backgroundColor: c.paper, color: c.ink, boxShadow: c.float, animationName: pop, animationDuration: '190ms', animationTimingFunction: ease.out },
  two:{display:'grid',gridTemplateColumns:{default:'minmax(0,1fr) minmax(0,1fr)',["@media (max-width:640px)"]:'1fr'},gap:4},
  room:{maxWidth:'min(490px, calc(100vw - 16px))',width:'min(490px, calc(100vw - 16px))'},
  sub:{borderLeftWidth:{default:1,"@media (max-width:640px)":0},borderLeftStyle:'solid',borderLeftColor:c.edge,paddingInlineStart:4},
  item: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, paddingInline: 12, borderRadius: 8, fontSize: 16, fontWeight: 500, textAlign: 'left', color: c.ink, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  itemRed: { color: c.danger },
  itemNote: { display: 'block', fontSize: 13, fontWeight: 400, color: c.muted, lineHeight: 1.35, paddingBottom: 3 },
  at: (left: number, top: number, transformOrigin: string) => ({ left, top, transformOrigin }),
  grow: { flexGrow: 1 },
});

export interface Item { label: string; icon?: LucideIcon; note?: string; run?: () => void; to?: string; danger?: boolean; on?: boolean; children?: Item[] }
export type Items = (Item | false | undefined | null | '' | 0)[];
/** Menu de ações. Cresce a partir do botão que o abriu e fecha com Esc, com um clique fora ou ao escolher. */
export function Menu({ label, icon = EllipsisVertical, items, quick, trigger, size, style }: { label: string; icon?: LucideIcon; items: Items | (() => Items); /** Só ícones, em fila, por cima do resto. */ quick?: { label: string; icon: LucideIcon; on: boolean; run: () => void }[] | false; trigger?: (open: () => void, on: boolean) => ReactNode; size?: number; style?: StyleXStyles }) {
  const [sub,setSub]=useState<string>(), aim=useRef<{x:number;y:number}|undefined>(undefined), prior=useRef<{x:number;y:number}|undefined>(undefined), timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined), panel=useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number }>(), anchor = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null), [pos, setPos] = useState<[number, number, string]>([-9999, 0, '0 0']);
  const open = () => { const r = anchor.current!.getBoundingClientRect(); setAt({ x: r.left, y: r.top, w: r.width, h: r.height }); }, close = () => { clearTimeout(timer.current);setSub(undefined);setAt(undefined); setPos([-9999, 0, '0 0']); };
  useEffect(() => { const el = box.current; if (!at || !el) return; if(el.showPopover && !el.matches(':popover-open'))el.showPopover(); const w = el.offsetWidth, h = el.offsetHeight, left = Math.max(8, Math.min(at.x + at.w - w, innerWidth - w - 8)), top = at.y + at.h + 4 + h > innerHeight - 8 ? Math.max(8, at.y - h - 4) : at.y + at.h + 4; setPos([left, top, `${at.x + at.w / 2 - left}px ${at.y + at.h / 2 - top}px`]); if(!sub)el.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }); }, [at,sub]);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const list = at ? (typeof items === 'function' ? items() : items).filter((i): i is Item => !!i) : [];
  const selected=list.find(i=>i.label===sub), hover=(i:Item,e:React.PointerEvent)=>{if(e.pointerType!=='mouse'||!matchMedia('(hover:hover) and (min-width:641px)').matches)return;clearTimeout(timer.current);const r=panel.current?.getBoundingClientRect();const from=prior.current,to={x:e.clientX,y:e.clientY},wait=sub&&r&&from&&towardSubmenu(from,to,r);const run=()=>setSub(i.children?i.label:undefined);if(wait)timer.current=setTimeout(run,230);else run();};
  const move = (e: React.KeyboardEvent) => { if(e.key==='ArrowRight'){const el=document.activeElement as HTMLElement;const label=el.dataset.submenu;if(label){e.preventDefault();setSub(label);setTimeout(()=>panel.current?.querySelector<HTMLElement>('button,a')?.focus(),0);return;}}if(e.key==='ArrowLeft'&&sub){e.preventDefault();setSub(undefined);return;}const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.current!.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length]?.focus(); };
  return (
    <span ref={anchor} style={{ display: 'inline-flex' }}>
      {trigger ? trigger(open, !!at) : <IconButton label={label} icon={icon} size={size} style={style} aria-haspopup="menu" aria-expanded={!!at} onClick={open} />}
      {at && (
        <div ref={box} popover="auto" role="menu" aria-label={label} onToggle={(e) => { if (e.newState === 'closed') close(); }} onKeyDown={move} onPointerMove={e=>{prior.current=aim.current;aim.current={x:e.clientX,y:e.clientY};}} {...stylex.props(s.menu, selected&&s.room, s.at(selected?Math.max(8,Math.min(pos[0],innerWidth-Math.min(490,innerWidth-16)-8)):pos[0],pos[1],pos[2]))}>
          {quick && <div role="group" aria-label={t('Reagir')} {...stylex.props(s.quick)}>{quick.map((q) => <button key={q.label} type="button" role="menuitemradio" aria-checked={q.on} aria-label={q.label} data-dica={q.label} onClick={() => { close(); q.run(); }} {...stylex.props(s.quickOne, q.on && s.quickOn)}><Icon as={q.icon} size={24} /></button>)}</div>}
          <div {...stylex.props(!!selected&&s.two)}><div>{list.map((i) => { const inner = <>{i.icon && <Icon as={i.icon} size={19} />}<span {...stylex.props(s.grow)}>{i.label}{i.note && <span {...stylex.props(s.itemNote)}>{i.note}</span>}</span>{i.on && <Icon as={Check} size={18} />}</>; return i.children ? <button key={i.label} type="button" role="menuitem" data-submenu={i.label} aria-haspopup="menu" aria-expanded={sub===i.label} onPointerEnter={e=>hover(i,e)} onClick={()=>setSub(sub===i.label?undefined:i.label)} {...stylex.props(s.item)}>{inner}<span aria-hidden>›</span></button> : i.to ? <Go onPointerEnter={e=>hover(i,e)} key={i.label} to={i.to} role="menuitem" onClick={close} style={s.item}>{inner}</Go> : <button key={i.label} type="button" role="menuitem" onPointerEnter={e=>hover(i,e)} onClick={() => { close(); i.run?.(); }} {...stylex.props(s.item, i.danger && s.itemRed)}>{inner}</button>; })}</div>{selected?.children&&<div ref={panel} role="menu" aria-label={selected.label} onPointerEnter={()=>clearTimeout(timer.current)} {...stylex.props(s.sub)}>{selected.children.map(i=>i.to?<Go key={i.label} to={i.to} role="menuitem" onClick={close} style={s.item}>{i.icon&&<Icon as={i.icon} size={19}/>}<span>{i.label}</span></Go>:<button key={i.label} type="button" role="menuitem" onClick={()=>{close();i.run?.();}} {...stylex.props(s.item)}>{i.icon&&<Icon as={i.icon} size={19}/>}<span>{i.label}</span></button>)}</div>}</div>
        </div>
      )}
    </span>
  );
}
