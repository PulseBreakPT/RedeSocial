// @vitest-environment jsdom
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { act,cleanup,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
import type { Group } from '../../core/types';
import { rpc } from '../api/backend';
import { GroupForm } from './group-form';
vi.mock('../api/backend',async original=>({...await original<typeof import('../api/backend')>(),rpc:vi.fn()}));
vi.mock('./FloorPicker',()=>({Mold:()=>null}));
vi.mock('../ui/toast',()=>({toast:vi.fn()}));
const group={id:'grupo-sintetico',name:'Comunidade de teste',about:'Descrição inicial',privacy:'privado',askJoin:true,rules:[],tone:0} as unknown as Group;
const name=()=>screen.getByLabelText<HTMLInputElement>('Nome');
const form=()=>document.querySelector<HTMLFormElement>('form#grupo')!;
const submit=()=>fireEvent.submit(form());
/** Criar tem três passos; só o último envia. */
const toLast=()=>{submit();submit();screen.getByRole('button',{name:'Criar comunidade'});};
beforeEach(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
  vi.stubGlobal('matchMedia',vi.fn().mockReturnValue({matches:false}));
});
afterEach(()=>{cleanup();vi.resetAllMocks();vi.unstubAllGlobals();});
function open(edit:boolean){
 const close=vi.fn(),done=vi.fn(),client=new QueryClient();
 render(<QueryClientProvider client={client}><GroupForm g={edit?group:undefined} name="Comunidade de teste" done={done} onClose={close}/></QueryClientProvider>);
 return {close,done};
}
it('não cria duas comunidades quando o formulário é submetido duas vezes seguidas',async()=>{
 let finish!:(v:unknown)=>void;
 vi.mocked(rpc).mockReturnValue(new Promise(resolve=>{finish=resolve;}) as never);
 const {close,done}=open(false);
 toLast();expect(rpc).not.toHaveBeenCalled();
 submit();submit();
 await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));
 expect(screen.getByLabelText(/^Boas-vindas/).matches(':disabled')).toBe(true);
 expect(close).not.toHaveBeenCalled();
 await act(async()=>finish({id:'novo-grupo-sintetico'}));
 await waitFor(()=>expect(close).toHaveBeenCalledTimes(1));
 expect(done).toHaveBeenCalledWith('novo-grupo-sintetico');
});
it('mantém as opções escolhidas e não aceita alterações concorrentes durante a gravação',async()=>{
 let fail!:(e:Error)=>void;
 vi.mocked(rpc).mockReturnValueOnce(new Promise((_,reject)=>{fail=reject;}) as never);
 const {close}=open(true);
 fireEvent.change(name(),{target:{value:'Novo nome'}});
 submit();
 await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));
 expect(name().matches(':disabled')).toBe(true);
 expect(screen.getByRole('switch',{name:'Aprovar as publicações antes de aparecerem'}).matches(':disabled')).toBe(true);
 fireEvent.change(name(),{target:{value:'Alteração inesperada'}});
 expect(close).not.toHaveBeenCalled();
 await act(async()=>fail(new Error('Sem ligação.')));
 await screen.findByText('Sem ligação.');
 expect(name().value).toBe('Novo nome');expect(name().matches(':disabled')).toBe(false);
 expect(close).not.toHaveBeenCalled();
 vi.mocked(rpc).mockResolvedValueOnce(group as never);
 submit();await waitFor(()=>expect(close).toHaveBeenCalledTimes(1));
 expect(rpc).toHaveBeenCalledTimes(2);
 expect(vi.mocked(rpc).mock.calls[1]).toEqual(['updateGroup',expect.objectContaining({id:group.id,name:'Novo nome',privacy:'privado',askJoin:true})]);
});

it('permite sair durante ligação lenta, sem reenviar nem abrir outra página após resposta tardia',async()=>{
 let finish!:(v:unknown)=>void;
 vi.mocked(rpc).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}) as never);
 const {close,done}=open(false);
 toLast();submit();await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));
 const exit=await screen.findByRole<HTMLButtonElement>('button',{name:'Sair'});
 expect(exit.disabled).toBe(false);expect(screen.getByText('A aguardar confirmação. O pedido continua mesmo que saias.').getAttribute('role')).toBe('status');
 fireEvent.click(exit);expect(close).toHaveBeenCalledTimes(1);
 submit();expect(rpc).toHaveBeenCalledTimes(1);
 await act(async()=>finish({id:'novo-grupo-sintetico'}));
 expect(close).toHaveBeenCalledTimes(1);expect(done).not.toHaveBeenCalled();
});
it('leva pelos três passos, guarda o que se escolheu e só envia no fim',async()=>{
 vi.mocked(rpc).mockResolvedValue({id:'novo'} as never);open(false);
 fireEvent.click(screen.getByRole('button',{name:'Livros'}));expect(screen.getByLabelText<HTMLTextAreaElement>('Sobre o que é').value).toContain('ler');
 submit();expect(document.activeElement).toBe(screen.getByRole('heading',{name:'Quem pode entrar?'}));
 expect(screen.getByText('Entra quem quiser, sem pedir')).toBeTruthy();
 fireEvent.click(screen.getByRole('radio',{name:/^Privada/}));expect(screen.getByText('Quem cuida da casa aceita cada pedido')).toBeTruthy();expect(screen.queryByRole('switch',{name:'Aprovar quem quer entrar'})).toBeNull();
 submit();fireEvent.click(screen.getByRole('button',{name:'Avisa antes de contares o fim.'}));fireEvent.click(screen.getByRole('button',{name:'Usar'}));
 fireEvent.click(screen.getByRole('button',{name:'Voltar'}));fireEvent.click(screen.getByRole('button',{name:'O assunto'}));expect(name().value).toBe('Comunidade de teste');
 submit();submit();expect(rpc).not.toHaveBeenCalled();submit();
 await waitFor(()=>expect(rpc).toHaveBeenCalledWith('createGroup',expect.objectContaining({name:'Comunidade de teste',topic:'Livros',privacy:'privado',askJoin:true,rules:['Avisa antes de contares o fim.'],welcome:'Que andas a ler? Conta sem revelar o fim.'})));
});
it('espreitar uma comunidade secreta e voltar à pública não deixa a porta fechada',async()=>{
 vi.mocked(rpc).mockResolvedValue({id:'novo'} as never);open(false);submit();
 fireEvent.click(screen.getByRole('radio',{name:/^Secreta/}));fireEvent.click(screen.getByRole('radio',{name:/^Pública/}));
 submit();submit();await waitFor(()=>expect(rpc).toHaveBeenCalledWith('createGroup',expect.objectContaining({privacy:'publico',askJoin:false})));
});
