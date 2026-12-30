import {QueryClientProvider} from '@tanstack/react-query';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,useLocation} from 'react-router';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import * as backend from '../api/backend';
import {authQuery,q,queryClient} from '../api/queries';
import {postDraft,saveMessageDraft,sessionDraftEpoch,messageDrafts,clearDraftSession} from '../lib/sessionDrafts';
import {AskHost} from '../ui/AskHost';
import {Account} from './Shell';
const wait={timeout:15000};
beforeEach(async()=>{
 vi.stubGlobal('IntersectionObserver',class{observe(){} disconnect(){} unobserve(){}});vi.stubGlobal('ResizeObserver',class{observe(){} disconnect(){} unobserve(){}});vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));vi.stubGlobal('scrollTo',()=>{});Element.prototype.scrollTo=()=>{};Element.prototype.scrollIntoView=()=>{};
 HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
 localStorage.clear();sessionStorage.clear();queryClient.clear();clearDraftSession();await backend.connect();
});
afterEach(()=>{cleanup();queryClient.clear();clearDraftSession(false);vi.restoreAllMocks();vi.unstubAllGlobals();});
function RouteProbe(){const l=useLocation();return <output aria-label="Destino">{l.pathname+l.search}</output>;}
async function draw(){
 const a=await backend.auth('register',{name:'Primeira pessoa fictícia',handle:'primeira.t',birth:'1990-05-01'}),b=await backend.auth('register',{name:'Segunda pessoa fictícia',handle:'segunda.t',birth:'1990-05-01'});
 await queryClient.fetchQuery(authQuery);await queryClient.fetchQuery(q('getMe'));
 render(<QueryClientProvider client={queryClient}><MemoryRouter><Account onSignOut={()=>{}}/><AskHost/><RouteProbe/><button type="button">Outro foco</button></MemoryRouter></QueryClientProvider>);
 return {a:a.user,b:b.user};
}
async function switchMenu(){fireEvent.click(screen.getByRole('button',{name:'A tua conta'}));const entry=await screen.findByText('Primeira pessoa fictícia',{},wait);fireEvent.click(entry.closest('button')!);}
it('avisa antes de trocar conta com rascunho local; cancelar mantém sessão e texto',async()=>{
 const {b}=await draw(),epoch=sessionDraftEpoch();postDraft.write(epoch,b,{text:'Rascunho sintético'});saveMessageDraft(epoch,`${b}:conversa-teste`,'Mensagem sintética');
 await switchMenu();
 const dialog=await screen.findByRole('dialog',{name:'Mudar de conta?'},{timeout:2000});expect(dialog.textContent).not.toContain('Mensagem sintética');expect((await backend.auth('state')).me).toBe(b);
 fireEvent.click(screen.getByRole('button',{name:'Continuar nesta conta'}));await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Mudar de conta?'})).toBeNull());expect((await backend.auth('state')).me).toBe(b);expect(postDraft.read(b).text).toBe('Rascunho sintético');expect(messageDrafts.get()[`${b}:conversa-teste`]).toBe('Mensagem sintética');
},45000);
it('confirma uma troca real de conta fictícia e só então limpa o rascunho de publicação',async()=>{
 const {a,b}=await draw(),epoch=sessionDraftEpoch(),invalidate=vi.spyOn(queryClient,'invalidateQueries');postDraft.write(epoch,b,{text:'Trabalho local'});await switchMenu();await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);
 expect(postDraft.read(b).text).toBe('Trabalho local');fireEvent.click(screen.getByRole('button',{name:'Mudar de conta'}));
 await waitFor(async()=>expect((await backend.auth('state')).me).toBe(a),wait);expect(postDraft.read(b).text).toBe('');expect(sessionDraftEpoch()).toBeGreaterThan(epoch);expect(invalidate).toHaveBeenCalledWith({queryKey:['auth']});expect(invalidate).toHaveBeenCalledWith({queryKey:['seguranca']});
},45000);
it('erro de troca não apaga o trabalho local',async()=>{
 const {b}=await draw(),{switchSavedAccount}=await import('../lib/accountDraftGuard'),invalidate=vi.spyOn(queryClient,'invalidateQueries'),notices=await import('../ui/toast'),notice=vi.spyOn(notices,'toast');postDraft.write(sessionDraftEpoch(),b,{text:'Não perder'});
 let result:Promise<void>;await act(async()=>{result=switchSavedAccount(b,'conta-inexistente');});await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);fireEvent.click(screen.getByRole('button',{name:'Mudar de conta'}));await result!;
 expect((await backend.auth('state')).me).toBe(b);expect(postDraft.read(b).text).toBe('Não perder');expect(invalidate).not.toHaveBeenCalledWith({queryKey:['auth']});expect(notice).toHaveBeenCalled();
},45000);
it('recusa toque duplicado e volta a confirmar se o rascunho mudou durante a pergunta',async()=>{
 const {b}=await draw(),{confirmAccountChange}=await import('../lib/accountDraftGuard'),run=vi.fn();postDraft.write(sessionDraftEpoch(),b,{text:'Antes'});let pending:Promise<void>;
 await act(async()=>{pending=confirmAccountChange(b,run);void confirmAccountChange(b,run);});await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);postDraft.write(sessionDraftEpoch(),b,{text:'Depois'});fireEvent.click(screen.getByRole('button',{name:'Mudar de conta'}));
 await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);expect(run).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Continuar nesta conta'}));await pending!;expect(run).not.toHaveBeenCalled();expect(postDraft.read(b).text).toBe('Depois');
},45000);
it('sessão alterada durante confirmação cancela o pedido antigo sem restaurar dados',async()=>{
 const {b}=await draw(),{confirmAccountChange}=await import('../lib/accountDraftGuard'),run=vi.fn();postDraft.write(sessionDraftEpoch(),b,{text:'Antigo'});let pending:Promise<void>;
 await act(async()=>{pending=confirmAccountChange(b,run);});await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);clearDraftSession(false);fireEvent.click(screen.getByRole('button',{name:'Mudar de conta'}));await pending!;expect(run).not.toHaveBeenCalled();expect(postDraft.read(b).text).toBe('');
},45000);
it('reconhece texto em edição ainda antes do debounce, sem guardar conteúdo, nem confundir outra conta',async()=>{
 const {a,b}=await draw(),{confirmAccountChange,markDraftActivity}=await import('../lib/accountDraftGuard'),run=vi.fn(),token=Symbol();const epoch=sessionDraftEpoch();
 postDraft.write(epoch,a,{text:'Outra conta'});markDraftActivity(epoch,token,b,true);let pending:Promise<void>;
 await act(async()=>{pending=confirmAccountChange(b,run);});await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);expect(messageDrafts.get()).toEqual({});fireEvent.click(screen.getByRole('button',{name:'Continuar nesta conta'}));await pending!;expect(run).not.toHaveBeenCalled();markDraftActivity(epoch,token,b,false);
 await confirmAccountChange(b,run);expect(run).toHaveBeenCalledTimes(1);expect(screen.queryByRole('dialog',{name:'Mudar de conta?'})).toBeNull();
},45000);

it('juntar outra conta também pede confirmação antes de abandonar o trabalho',async()=>{
 const {b}=await draw();postDraft.write(sessionDraftEpoch(),b,{text:'Continuar aqui'});fireEvent.click(screen.getByRole('button',{name:'A tua conta'}));const entry=await screen.findByText('Juntar outra conta',{},wait);fireEvent.click(entry.closest('button')!);await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);expect(screen.getByLabelText('Destino').textContent).toBe('/');fireEvent.click(screen.getByRole('button',{name:'Continuar nesta conta'}));await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Mudar de conta?'})).toBeNull());expect(screen.getByLabelText('Destino').textContent).toBe('/');expect(postDraft.read(b).text).toBe('Continuar aqui');
},45000);
it('uma confirmação antiga não bloqueia uma nova sessão legítima',async()=>{
 const {a,b}=await draw(),{confirmAccountChange}=await import('../lib/accountDraftGuard'),old=vi.fn(),fresh=vi.fn();postDraft.write(sessionDraftEpoch(),b,{text:'Sessão anterior'});let pending:Promise<void>;
 await act(async()=>{pending=confirmAccountChange(b,old);});await screen.findByRole('dialog',{name:'Mudar de conta?'},wait);
 await backend.auth('switchTo',{user:a});await queryClient.fetchQuery({...authQuery,staleTime:0});await confirmAccountChange(a,fresh);expect(fresh).toHaveBeenCalledTimes(1);fireEvent.click(screen.getByRole('button',{name:'Continuar nesta conta'}));await pending!;expect(old).not.toHaveBeenCalled();
},45000);
it('o primeiro toque ou foco no avatar abre todos os itens sem um menu vazio',async()=>{
 await draw();const trigger=screen.getByRole('button',{name:'A tua conta'});trigger.focus();expect(trigger.getAttribute('aria-expanded')).toBe('false');fireEvent.pointerDown(trigger,{pointerType:'touch'});fireEvent.click(trigger);await screen.findByText('Primeira pessoa fictícia',{},wait);expect(trigger.getAttribute('aria-expanded')).toBe('true');expect(screen.getByText('Definições')).toBeTruthy();expect(screen.getByText('Juntar outra conta')).toBeTruthy();expect(screen.getByText('Sair')).toBeTruthy();
},45000);

it('carregamento do menu não recupera o foco perdido durante a importação',async()=>{
 await draw();const trigger=screen.getByRole('button',{name:'A tua conta'}),other=screen.getByRole('button',{name:'Outro foco'});trigger.focus();fireEvent.click(trigger);other.focus();await act(async()=>{await import('../lib/accountDraftGuard');});expect(document.activeElement).toBe(other);expect(trigger.getAttribute('aria-expanded')).toBe('false');
 fireEvent.click(trigger);await screen.findByText('Primeira pessoa fictícia',{},wait);expect(trigger.getAttribute('aria-expanded')).toBe('true');
},45000);
