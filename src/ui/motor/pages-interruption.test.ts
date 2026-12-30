// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('../motion',()=>({still:()=>true}));
vi.mock('./nav',()=>({shrink:vi.fn(),unfold:vi.fn()}));
vi.mock('../../lib/touch',()=>({feel:vi.fn()}));
import {peek,startPages} from './pages';
const pointer=(type:string,x:number,id=7)=>Object.assign(new Event(type,{bubbles:true}),{isPrimary:true,button:0,pointerId:id,clientX:x,clientY:100}) as unknown as PointerEvent;
let hidden=false, child:HTMLElement,edge:HTMLElement;
beforeEach(()=>{
 hidden=false;vi.spyOn(document,'hidden','get').mockImplementation(()=>hidden);
 vi.stubGlobal('matchMedia',()=>({matches:false}));
 vi.stubGlobal('ResizeObserver',class{observe(){}});
 vi.stubGlobal('innerWidth',360);
 vi.stubGlobal('scrollY',0);
 Object.defineProperty(HTMLElement.prototype,'setPointerCapture',{configurable:true,value:vi.fn()});
 Object.defineProperty(HTMLElement.prototype,'hasPointerCapture',{configurable:true,value:vi.fn(()=>false)});
 document.body.innerHTML='<main id="conteudo"><section>Conteúdo fictício</section></main>';
 child=document.querySelector('section')!;
 startPages();edge=document.querySelector('.m-borda')!;
 vi.spyOn(history,'back').mockImplementation(()=>{});
});
afterEach(()=>{
 window.dispatchEvent(pointer('pointercancel',200));document.body.innerHTML='';
 delete document.documentElement.dataset.puxar;vi.restoreAllMocks();vi.unstubAllGlobals();
});
function drag(){
 peek(pointer('pointerdown',0));window.dispatchEvent(pointer('pointermove',200));
 expect(document.querySelector('.m-atras')).not.toBeNull();expect(child.style.translate).toMatch(/^200px(?: 0(?:px)?)?$/);
}
function interrupted(){
 const overlay=document.querySelector('.m-atras'),translate=child.style.translate,pulling=document.documentElement.hasAttribute('data-puxar');
 window.dispatchEvent(pointer('pointerup',250));expect(history.back).not.toHaveBeenCalled();
 expect(overlay).toBeNull();expect(translate).toBe('');expect(pulling).toBe(false);
}
it('cancela gesto e pointerup tardio ao ocultar a aplicação',()=>{
 drag();hidden=true;document.dispatchEvent(new Event('visibilitychange'));hidden=false;document.dispatchEvent(new Event('visibilitychange'));interrupted();
});
it('cancela gesto ao perder foco',()=>{drag();window.dispatchEvent(new Event('blur'));interrupted();});
it('cancela gesto quando a sua captura é perdida, mas não outra captura',()=>{
 drag();edge.dispatchEvent(pointer('lostpointercapture',200,9));expect(document.querySelector('.m-atras')).not.toBeNull();
 edge.dispatchEvent(pointer('lostpointercapture',200));interrupted();
});
it('pointercancel continua sem confirmar e permite um novo gesto',()=>{
 drag();window.dispatchEvent(pointer('pointercancel',200));interrupted();
 drag();window.dispatchEvent(pointer('pointerup',250));expect(history.back).toHaveBeenCalledOnce();
});
