import {QueryClientProvider} from '@tanstack/react-query';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router';
import {afterEach,expect,it,vi} from 'vitest';
import {auth,connect} from '../api/backend';
import {authQuery,q,queryClient} from '../api/queries';
import {Account} from './Shell';
const {toast}=vi.hoisted(()=>({toast:vi.fn()}));
vi.mock('../ui/toast',async real=>({...await real<typeof import('../ui/toast')>(),toast}));
vi.mock('../lib/accountDraftGuard',()=>{throw Error('Importação sintética indisponível');});
afterEach(()=>{cleanup();queryClient.clear();localStorage.clear();sessionStorage.clear();vi.unstubAllGlobals();});
it('falha de importação deixa o botão disponível, sem menu vazio ou mudança de conta',async()=>{
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));localStorage.clear();sessionStorage.clear();await connect();const me=await auth('register',{name:'Conta fictícia',handle:'conta.teste',birth:'1990-05-01'});await queryClient.fetchQuery(authQuery);await queryClient.fetchQuery(q('getMe'));
 render(<QueryClientProvider client={queryClient}><MemoryRouter><Account onSignOut={()=>{}}/></MemoryRouter></QueryClientProvider>);const trigger=screen.getByRole('button',{name:'A tua conta'});fireEvent.click(trigger);
 await waitFor(()=>expect(toast).toHaveBeenCalledWith('Não foi possível abrir o menu da conta. Tenta outra vez.'),{timeout:15000});expect(trigger.getAttribute('aria-expanded')).toBe('false');expect(screen.queryByText('Juntar outra conta')).toBeNull();expect((await auth('state')).me).toBe(me.user);
},45000);
