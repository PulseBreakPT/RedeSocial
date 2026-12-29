import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { authQuery, queryClient } from '../api/queries';
const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock('../api/backend', async real => ({...await real<typeof import('../api/backend')>(), DEMO:false, auth}));
const methods={server:true,adultBetaOnly:true,email:true,sms:true,google:true,apple:true,passkeys:false,ai:false,ice:[],maxUpload:10};
const state=(registrationClosed:boolean)=>({me:undefined,accounts:[],methods,registrationClosed});
const notice='As inscrições estão temporariamente fechadas.';
async function draw(path='/entrar',closed=true) {
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));
 queryClient.setQueryData(authQuery.queryKey,state(closed));
 auth.mockImplementation(async (op)=>op==='state'?state(closed):op==='tryHandle'?{free:true,ideas:[]}:{});
 const {default:Entry}=await import('./Entry');
 render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}><Entry /></MemoryRouter></QueryClientProvider>);
 await screen.findByRole('heading',{name:'Que bom ver-te outra vez'});
}
afterEach(()=>{cleanup();queryClient.clear();vi.clearAllMocks();vi.unstubAllGlobals();});
it('indica inscrições suspensas antes de recolher dados; mantém login e recuperação',async()=>{
 await draw();
 expect(screen.getByText(notice)).toBeTruthy();
 expect(screen.queryByRole('button',{name:'Criar conta'})).toBeNull();
 expect(screen.queryByLabelText('Data de nascimento')).toBeNull();
 expect(screen.getByRole('link',{name:'Continuar com Google'})).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Email, telemóvel ou nome de utilizador'),{target:{value:'conta-ficticia'}});
 fireEvent.change(screen.getByLabelText('Palavra-passe'),{target:{value:'synthetic-password'}});
 fireEvent.submit(screen.getByRole('button',{name:'Entrar'}).closest('form')!);
 await waitFor(()=>expect(auth).toHaveBeenCalledWith('login',{who:'conta-ficticia',password:'synthetic-password'}));
 expect(screen.getByRole('button',{name:'Esqueci-me da palavra-passe'})).toBeTruthy();
},45000);
it.each(['/entrar?novo=fluxo-ficticio&nome=Fixture','/entrar?convite=ficticio'])('não recolhe dados de inscrição em %s durante a pausa',async path=>{
 await draw(path);
 expect(screen.getByText(notice)).toBeTruthy();
 expect(screen.queryByLabelText('Data de nascimento')).toBeNull();
 expect(screen.queryByRole('button',{name:'Criar conta'})).toBeNull();
 expect(screen.getByRole('button',{name:'Entrar'})).toBeTruthy();
 expect(auth.mock.calls.some(([op])=>op==='register')).toBe(false);
},45000);
it('sem pausa conserva a opção de inscrição, e uma atualização do servidor não deixa o formulário aberto',async()=>{
 await draw('/entrar',false);
 expect(screen.queryByText(notice)).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 expect(screen.getByLabelText('Nome')).toBeTruthy();
 await act(async()=>{queryClient.setQueryData(authQuery.queryKey,state(true));});
 await screen.findByText(notice);
 expect(screen.queryByLabelText('Nome')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Já sou de cá, quero entrar'}));
 expect(screen.getByRole('button',{name:'Entrar'})).toBeTruthy();
},45000);
it('a entrada destinada ao apagamento não oferece nova conta e mantém o login',async()=>{
 await draw('/entrar?apagar=1');
 expect(screen.getByRole('button',{name:'Entrar'})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'Criar conta'})).toBeNull();
},45000);
it('mantém contexto de teclado ao abrir a recuperação, escrever e voltar',async()=>{
 await draw();
 const recover=screen.getByRole('button',{name:'Esqueci-me da palavra-passe'});
 expect(document.activeElement).not.toBe(screen.getByRole('heading',{name:'Que bom ver-te outra vez'}));
 recover.focus();fireEvent.click(recover);
 const heading=screen.getByRole('heading',{name:'Recuperar a palavra-passe'});
 expect(document.activeElement).toBe(heading);
 expect(heading.getAttribute('tabindex')).toBe('-1');
 const contact=screen.getByLabelText('Email ou telemóvel');
 contact.focus();fireEvent.change(contact,{target:{value:'conta@example.invalid'}});
 expect(document.activeElement).toBe(contact);
 expect(auth.mock.calls.some(([op])=>op==='sendCode'||op==='reset')).toBe(false);
 const back=screen.getByRole('button',{name:'Voltar'});back.focus();fireEvent.click(back);
 expect(document.activeElement).toBe(screen.getByRole('heading',{name:'Que bom ver-te outra vez'}));
},45000);
it('move o foco para o passo seguinte só após a confirmação sintética de envio',async()=>{
 await draw();
 const start=screen.getByRole('button',{name:'Entrar com um código'});start.focus();fireEvent.click(start);
 expect(document.activeElement).toBe(screen.getByRole('heading',{name:'Entrar com um código'}));
 const contact=screen.getByLabelText('Email ou telemóvel');fireEvent.change(contact,{target:{value:'conta@example.invalid'}});
 fireEvent.submit(screen.getByRole('button',{name:'Enviar código'}).closest('form')!);
 const confirmed=await screen.findByRole('heading',{name:'Confirma que és tu'});
 expect(auth).toHaveBeenCalledWith('sendCode',{to:'conta@example.invalid',why:'entrar'});
 expect(document.activeElement).toBe(confirmed);
 expect(screen.getByLabelText('Código')).toBeTruthy();
 expect(auth.mock.calls.some(([op])=>op==='loginCode')).toBe(false);
},45000);
