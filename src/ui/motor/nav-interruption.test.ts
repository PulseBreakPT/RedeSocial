// @vitest-environment jsdom
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
vi.mock('../motion',()=>({still:()=>true}));
vi.mock('./pages',()=>({cover:vi.fn(),goBack:()=>false,peek:vi.fn()}));
vi.mock('../../lib/touch',()=>({feel:vi.fn()}));
import {sideways} from './nav';
let hidden=false,content:HTMLElement,body:HTMLElement;
const click=vi.fn<()=>void>();
const event=(type:string,x:number,id=7)=>Object.assign(new Event(type,{bubbles:true}),{isPrimary:true,button:0,pointerId:id,pointerType:'touch',clientX:x,clientY:100}) as unknown as PointerEvent;
beforeEach(()=>{
 hidden=false;vi.spyOn(document,'hidden','get').mockImplementation(()=>hidden);
 document.body.innerHTML='<main id="conteudo"><header><div data-separadores><button aria-pressed="true">A</button><button aria-pressed="false">B</button></div></header><section data-corpo><p>Conteúdo fictício</p></section></main>';
 content=document.querySelector('p')!;body=document.querySelector('[data-corpo]')!;
 Object.defineProperty(body,'setPointerCapture',{value:vi.fn()});
 Object.defineProperty(body,'hasPointerCapture',{value:vi.fn(()=>false)});
 click.mockClear();document.querySelectorAll('button')[1]!.addEventListener('click',()=>click());
 content.addEventListener('pointerdown',sideways);
});
afterEach(()=>{window.dispatchEvent(event('pointercancel',0));document.body.innerHTML='';vi.restoreAllMocks();});
const begin=()=>content.dispatchEvent(event('pointerdown',200));
const drag=()=>{begin();window.dispatchEvent(event('pointermove',80));expect(body.style.translate).not.toBe('');};
const stopped=()=>{const translated=body.style.translate;window.dispatchEvent(event('pointerup',70));expect(click).not.toHaveBeenCalled();expect(translated).toBe('');};
it('interrompe a mudança de separador quando a aplicação fica oculta',()=>{drag();hidden=true;document.dispatchEvent(new Event('visibilitychange'));hidden=false;document.dispatchEvent(new Event('visibilitychange'));stopped();});
it('interrompe a mudança de separador ao perder foco',()=>{drag();window.dispatchEvent(new Event('blur'));stopped();});
it('interrompe a mudança de separador ao perder captura do toque, mas não outra captura',()=>{drag();body.dispatchEvent(event('lostpointercapture',80,8));expect(body.style.translate).not.toBe('');body.dispatchEvent(event('lostpointercapture',80));stopped();});
it('interrupção antes de determinar separador impede gesto tardio',()=>{begin();window.dispatchEvent(new Event('blur'));window.dispatchEvent(event('pointermove',80));stopped();});
it('pointercancel continua sem confirmar e permite novo gesto normal',()=>{drag();window.dispatchEvent(event('pointercancel',80));stopped();drag();window.dispatchEvent(event('pointerup',70));expect(click).toHaveBeenCalledOnce();expect(body.style.translate).toBe('');});
it('ao passar o dedo para a página, o sítio de onde ele saiu também avisa, e isso não interrompe',()=>{drag();const child=document.createElement('p');body.append(child);child.dispatchEvent(event('lostpointercapture',80));expect(body.style.translate).not.toBe('');window.dispatchEvent(event('pointerup',70));expect(click).toHaveBeenCalledOnce();child.remove();});
