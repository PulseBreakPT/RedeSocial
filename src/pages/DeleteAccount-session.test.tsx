import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { authQuery, queryClient } from '../api/queries';
const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock('../api/backend', async real => ({...await real<typeof import('../api/backend')>(),DEMO:false,auth}));
const state={me:undefined,accounts:[],registrationClosed:true,methods:{server:true,adultBetaOnly:true,email:false,sms:false,google:false,apple:false,passkeys:false,ai:false,ice:[],maxUpload:10}};
const active={...state,me:'conta-ficticia',accounts:[{id:'conta-ficticia',handle:'conta.ficticia'}]};
const calls=()=>auth.mock.calls.filter(([op])=>op==='state');
const login=()=>screen.queryByRole('link',{name:'Entrar para apagar a conta'});
async function draw() {
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));
 const {default:DeleteAccount}=await import('./DeleteAccount');
 render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/apagar-conta']}><DeleteAccount /></MemoryRouter></QueryClientProvider>);
 await screen.findByRole('heading',{name:'Apagar conta e dados — Lusorae',level:1});
}
afterEach(()=>{cleanup();queryClient.clear();vi.clearAllMocks();vi.unstubAllGlobals();});
it('não pede novo login enquanto o servidor ainda está a confirmar a sessão',async()=>{
 let finish!: (value:unknown)=>void;
 auth.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
 await draw();
 await waitFor(()=>expect(calls()).toHaveLength(1));
 expect(screen.getByRole('status').textContent).toContain('A confirmar a sessão');
 expect(login()).toBeNull();
 await act(async()=>finish(state));
 expect(await screen.findByRole('link',{name:'Entrar para apagar a conta'})).toBeTruthy();
},45000);
it('falha inicial apresenta erro e retry da sessão; após recuperar, mantém a conta já autenticada',async()=>{
 let attempt=0;
 auth.mockImplementation(async op=>{if(op==='state'){if(!attempt++)throw new Error('Rede indisponível.');return active;}if(op==='security')return {password:true};throw Error('Operação inesperada');});
 await draw();
 expect((await screen.findByRole('alert')).textContent).toContain('Não conseguimos confirmar a sessão');
 expect(login()).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Tentar novamente'}));
 await screen.findByLabelText('Nome de utilizador a apagar');
 expect(screen.getByText('Conta ativa: @conta.ficticia. Confirma que é a conta que queres apagar.')).toBeTruthy();
 expect(screen.getByLabelText('Palavra-passe atual')).toBeTruthy();
 expect(calls()).toHaveLength(2);
 expect(auth.mock.calls.some(([op])=>op==='deleteAccount')).toBe(false);
},45000);
it('uma sessão anónima em cache não é apresentada como confirmada após falha de atualização',async()=>{
 auth.mockImplementation(async op=>{if(op!=='state')throw Error('Operação inesperada');throw Error('Atualização indisponível.');});
 queryClient.setQueryData(authQuery.queryKey,state);
 await draw();
 expect(login()).toBeTruthy();
 await act(async()=>{await queryClient.refetchQueries({queryKey:authQuery.queryKey});});
 await screen.findByRole('alert');
 expect(login()).toBeNull();
 expect(screen.getByRole('link',{name:'Entrar'})).toBeTruthy();
 expect(screen.getByRole('heading',{name:'O que acontece aos dados'})).toBeTruthy();
},45000);
it('durante nova consulta de sessão anónima em cache aguarda resultado em vez de pedir login',async()=>{
 let finish!: (value:unknown)=>void;
 auth.mockImplementation(op=>op==='state'?new Promise(resolve=>{finish=resolve;}):Promise.resolve({password:true}));
 queryClient.setQueryData(authQuery.queryKey,state);
 await draw();
 expect(login()).toBeTruthy();
 act(()=>{void queryClient.refetchQueries({queryKey:authQuery.queryKey});});
 await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('A confirmar a sessão'));
 expect(login()).toBeNull();
 await act(async()=>finish(active));
 await screen.findByLabelText('Nome de utilizador a apagar');
 expect(login()).toBeNull();
},45000);
