// @vitest-environment jsdom
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
vi.mock('../motion',()=>({still:()=>true}));
vi.mock('./pages',()=>({cover:vi.fn(),goBack:()=>false,peek:vi.fn()}));
const {feel,quick,composer}=vi.hoisted(()=>({feel:vi.fn(),quick:vi.fn(),composer:vi.fn()}));
vi.mock('../../lib/touch',()=>({feel}));
vi.mock('../../layout/Quick',()=>({openQuick:quick}));
vi.mock('../../layout/composer-state',()=>({openComposer:composer}));
import {press} from './nav';
let hidden=false,nav:HTMLElement,buttons:HTMLElement[];
const click=vi.fn<()=>void>();
const event=(type:string,x:number,id=7)=>Object.assign(new Event(type,{bubbles:true}),{isPrimary:true,button:0,pointerId:id,pointerType:'touch',clientX:x,clientY:100}) as unknown as PointerEvent;
beforeEach(()=>{
 hidden=false;vi.useFakeTimers();vi.spyOn(document,'hidden','get').mockImplementation(()=>hidden);
 document.body.innerHTML='<nav data-abas><button>Início</button><button>Vídeos</button><button>Criar</button><button>Mensagens</button><button>Menu</button></nav>';
 nav=document.querySelector('nav')!;buttons=[...nav.children] as HTMLElement[];
 nav.addEventListener('pointerdown',press);
 buttons.forEach((b,i)=>vi.spyOn(b,'getBoundingClientRect').mockReturnValue({left:i*80,right:(i+1)*80,top:80,bottom:120,width:80,height:40,x:i*80,y:80,toJSON:()=>({})} as DOMRect));
 vi.spyOn(nav,'getBoundingClientRect').mockReturnValue({left:0,right:400,top:80,bottom:120,width:400,height:40,x:0,y:80,toJSON:()=>({})} as DOMRect);
 click.mockClear();buttons[1]!.addEventListener('click',()=>click());feel.mockClear();quick.mockClear();composer.mockClear();
});
afterEach(async()=>{window.dispatchEvent(event('pointercancel',0));await vi.runOnlyPendingTimersAsync();document.body.innerHTML='';vi.useRealTimers();vi.restoreAllMocks();});
const down=(i=0)=>buttons[i]!.dispatchEvent(event('pointerdown',i*80+20));
const hide=()=>{hidden=true;document.dispatchEvent(new Event('visibilitychange'));};
const show=()=>{hidden=false;document.dispatchEvent(new Event('visibilitychange'));};
const finish=async(x=20)=>{window.dispatchEvent(event('pointerup',x));await vi.runOnlyPendingTimersAsync();await vi.dynamicImportSettled();};
it('interrupção antes do hold evita vibração e abertura tardia do atalho',async()=>{
 down();hide();await vi.advanceTimersByTimeAsync(500);show();await finish();expect(feel).not.toHaveBeenCalled();expect(quick).not.toHaveBeenCalled();
});
it('perda de foco depois do hold impede abrir Criar ao voltar',async()=>{
 down(2);await vi.advanceTimersByTimeAsync(500);expect(feel).toHaveBeenCalledOnce();window.dispatchEvent(new Event('blur'));await finish(180);expect(composer).not.toHaveBeenCalled();
});
it('perda de captura limpa seleção horizontal e impede clique tardio',async()=>{
 down();window.dispatchEvent(event('pointermove',100));expect(buttons[1]!.hasAttribute('data-mira')).toBe(true);
 buttons[0]!.dispatchEvent(event('lostpointercapture',100,8));expect(buttons[1]!.hasAttribute('data-mira')).toBe(true);
 buttons[0]!.dispatchEvent(event('lostpointercapture',100));const marked=buttons[1]!.hasAttribute('data-mira');await finish(100);
 expect(click).not.toHaveBeenCalled();expect(marked).toBe(false);
});
it('não executa troca confirmada entretanto oculta durante a espera pelo clique',async()=>{
 down();window.dispatchEvent(event('pointermove',100));window.dispatchEvent(event('pointerup',100));hide();await vi.advanceTimersByTimeAsync(500);expect(click).not.toHaveBeenCalled();
});
it('pointercancel e gestos normais conservados',async()=>{
 down();window.dispatchEvent(event('pointermove',100));window.dispatchEvent(event('pointercancel',100));expect(buttons[1]!.hasAttribute('data-mira')).toBe(false);expect(click).not.toHaveBeenCalled();
 down();window.dispatchEvent(event('pointermove',100));await finish(100);expect(click).toHaveBeenCalledOnce();
 down(2);await vi.advanceTimersByTimeAsync(500);await finish(180);expect(composer).toHaveBeenCalledOnce();
});

it.each(['hide-show','blur'])('revoga troca atrasada se %s ocorrer entre largar e clique',async(kind)=>{
 down();window.dispatchEvent(event('pointermove',100));window.dispatchEvent(event('pointerup',100));
 if(kind==='hide-show'){hide();show();}else window.dispatchEvent(new Event('blur'));
 await vi.advanceTimersByTimeAsync(500);expect(click).not.toHaveBeenCalled();
 // Uma nova interação explícita continua válida depois da anterior revogada.
 down();window.dispatchEvent(event('pointermove',100));await finish(100);expect(click).toHaveBeenCalledOnce();
});
it.each(['hide-show','blur'])('revoga atalho pendente se %s ocorrer após largar, antes da importação',async(kind)=>{
 down();await vi.advanceTimersByTimeAsync(500);window.dispatchEvent(event('pointerup',20));
 if(kind==='hide-show'){hide();show();}else window.dispatchEvent(new Event('blur'));
 await vi.dynamicImportSettled();expect(quick).not.toHaveBeenCalled();
 await vi.advanceTimersByTimeAsync(500);
 down();await vi.advanceTimersByTimeAsync(500);await finish();expect(quick).toHaveBeenCalledOnce();
});
it('revoga Criar pendente após largar e ocultar-regressar',async()=>{
 down(2);await vi.advanceTimersByTimeAsync(500);window.dispatchEvent(event('pointerup',180));hide();show();
 await vi.dynamicImportSettled();expect(composer).not.toHaveBeenCalled();
});

it('um clique sem gesto de ponteiro (ativação por teclado) continua normal',()=>{
 buttons[1]!.click();expect(click).toHaveBeenCalledOnce();expect(feel).not.toHaveBeenCalled();expect(quick).not.toHaveBeenCalled();expect(composer).not.toHaveBeenCalled();
});
