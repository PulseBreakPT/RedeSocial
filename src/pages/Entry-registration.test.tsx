import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { authQuery, queryClient } from '../api/queries';
const { auth,tipStart } = vi.hoisted(() => ({ auth: vi.fn(),tipStart:vi.fn() }));
vi.mock('../ui/tip',()=>({startTips:tipStart}));
vi.mock('../api/backend', async real => ({...await real<typeof import('../api/backend')>(), DEMO:false, auth}));
const methods={server:true,adultBetaOnly:true,email:true,sms:true,google:true,apple:true,passkeys:false,ai:false,ice:[],maxUpload:10};
const state=(registrationClosed:boolean,remembered=false)=>({me:undefined,accounts:remembered?[{id:'conta-ficticia',name:'Conta de teste',handle:'ensaio',tone:0,online:false,verified:false,bio:'',friendship:'nenhum' as const,following:false,followsMe:false,close:false,current:false}]:[],methods,registrationClosed});
const notice='As inscrições estão temporariamente fechadas.';
async function draw(path='/entrar',closed=true,remembered=false) {
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));
 queryClient.setQueryData(authQuery.queryKey,state(closed,remembered));
 auth.mockImplementation(async (op)=>op==='state'?state(closed,remembered):op==='tryHandle'?{free:true,ideas:[]}:{});
 const {default:Entry}=await import('./Entry');
 render(<div id="root"><QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}><Entry /></MemoryRouter></QueryClientProvider></div>);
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
 fireEvent.click(screen.getByRole('button',{name:'Já tenho conta'}));
 expect(screen.getByRole('button',{name:'Entrar'})).toBeTruthy();
},45000);
it('quem escreve o nome noutro alfabeto também recebe uma sugestão de nome de utilizador',async()=>{
 await draw('/entrar',false); fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 fireEvent.change(screen.getByLabelText('Nome'),{target:{value:'李小龍'}});
 expect([...document.querySelectorAll('input')].some(x=>/^gente\.\d{4}$/.test(x.value))).toBe(true);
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
 expect(await screen.findByLabelText('Código',{selector:'input'})).toBeTruthy();
 expect(auth.mock.calls.some(([op])=>op==='loginCode')).toBe(false);
},45000);
it('separa o nome da nova palavra-passe das instruções acessíveis de recuperação',async()=>{
 await draw();
 fireEvent.click(screen.getByRole('button',{name:'Esqueci-me da palavra-passe'}));
 const input=screen.getByLabelText('Nova palavra-passe',{exact:true}) as HTMLInputElement;
 const hint=screen.getByText('Pelo menos 15 caracteres. Três ou quatro palavras juntas chegam.');
 expect(input.type).toBe('password');
 expect(input.minLength).toBe(15);
 expect(input.autocomplete).toBe('new-password');
 expect(input.required).toBe(true);
 expect(hint.id).not.toBe('');
 expect(document.getElementById(input.getAttribute('aria-describedby')!)).toBe(hint);
 fireEvent.click(screen.getByRole('button',{name:'Mostrar'}));
 expect(screen.getByRole('textbox',{name:'Nova palavra-passe',description:'Pelo menos 15 caracteres. Três ou quatro palavras juntas chegam.'})).toBe(input);
 fireEvent.click(screen.getByRole('button',{name:'Esconder'}));
 expect(input.type).toBe('password');
 expect(document.getElementById(input.getAttribute('aria-describedby')!)).toBe(hint);
 fireEvent.click(screen.getByRole('button',{name:'Voltar'}));
 const current=screen.getByLabelText('Palavra-passe',{exact:true}) as HTMLInputElement;
 expect(current.getAttribute('aria-describedby')).toBeNull();
 expect(current.autocomplete).toBe('current-password');
 expect(auth.mock.calls.some(([op])=>op==='sendCode'||op==='reset'||op==='login')).toBe(false);
},45000);
it.each(['confirmado@example.invalid','nao-confirmado@example.invalid','desconhecido@example.invalid'])('a recuperação explica contacto confirmado e confirma só o pedido neutro em %s',async contact=>{
 await draw();
 fireEvent.click(screen.getByRole('button',{name:'Esqueci-me da palavra-passe'}));
 expect(screen.getByText('Usa um email ou telemóvel já confirmado na tua conta.')).toBeTruthy();
 expect(screen.getByText(/Se ainda tens uma sessão aberta, não saias:.*Juntar ou confirmar contacto/)).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Email ou telemóvel'),{target:{value:contact}});
 fireEvent.click(screen.getByRole('button',{name:'Enviar código'}));
 expect(await screen.findByText('Se esse contacto estiver confirmado numa conta, tentaremos enviar um código.')).toBeTruthy();
 expect(auth).toHaveBeenCalledWith('sendCode',{to:contact,why:'recuperar'});
 expect(auth.mock.calls.some(([op])=>op==='reset'||op==='logout')).toBe(false);
},45000);
it('a entrada por código explica o requisito e o passo seguinte não afirma que o envio aconteceu',async()=>{
 await draw();
 fireEvent.click(screen.getByRole('button',{name:'Entrar com um código'}));
 expect(screen.getByText('Usa um email ou telemóvel já confirmado na tua conta. O código tem seis números.')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Email ou telemóvel'),{target:{value:'conta@example.invalid'}});
 fireEvent.submit(screen.getByRole('button',{name:'Enviar código'}).closest('form')!);
 await screen.findByRole('heading',{name:'Confirma que és tu'});
 expect(screen.getByText('Se conta@example.invalid estiver confirmado numa conta, tentaremos enviar um código. Vale dez minutos.')).toBeTruthy();
 expect(screen.queryByText(/Mandámos-te um código/)).toBeNull();
 expect(auth).toHaveBeenCalledWith('sendCode',{to:'conta@example.invalid',why:'entrar'});
},45000);
it('seleciona uma cidade pelo teclado, envia apenas o id canónico, e não exige localidade',async()=>{
 await draw('/entrar',false);fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 const city=await screen.findByRole('combobox',{name:'Cidade ou localidade (opcional)'},{timeout:20000});city.focus();fireEvent.change(city,{target:{value:'Almancil'}});
 const row=await screen.findByRole('option',{name:/Almancil/},{timeout:20000});expect(row.textContent).toContain('Loulé');
 const loaded=screen.getByRole('combobox',{name:'Cidade ou localidade (opcional)'});expect(document.activeElement).toBe(loaded);expect((loaded as HTMLInputElement).value).toBe('Almancil');fireEvent.keyDown(loaded,{key:'ArrowDown'});expect(loaded.getAttribute('aria-activedescendant')).toBe(row.id);fireEvent.keyDown(loaded,{key:'Enter'});
 expect((loaded as HTMLInputElement).value).toBe('Almancil');expect(screen.queryByRole('listbox')).toBeNull();
 fireEvent.submit(screen.getByRole('button',{name:'Criar conta'}).closest('form')!);
 await waitFor(()=>expect(auth).toHaveBeenCalledWith('register',expect.objectContaining({localityId:'a:g2271947'})));
 auth.mockClear();loaded.focus();fireEvent.change(loaded,{target:{value:''}});fireEvent.blur(loaded);
 fireEvent.submit(screen.getByRole('button',{name:'Criar conta'}).closest('form')!);
 await waitFor(()=>expect(auth).toHaveBeenCalledWith('register',expect.not.objectContaining({localityId:expect.anything()})));
},45000);
it('não carrega o seletor antes da interação e não recupera o foco se a pessoa avança para outro campo',async()=>{
 await draw('/entrar',false);fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 const city=screen.getByRole('combobox',{name:'Cidade ou localidade (opcional)'});expect(screen.queryByText('GeoNames')).toBeNull();
 city.focus();const next=screen.getByLabelText('Nome');next.focus();
 await screen.findByText('GeoNames',{}, {timeout:20000});expect(document.activeElement).toBe(next);expect(screen.queryByRole('listbox')).toBeNull();
},45000);
it('uma seleção por toque/clique conserva o valor canónico sem submeter o formulário',async()=>{
 await draw('/entrar',false);fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 const idle=screen.getByRole('combobox',{name:'Cidade ou localidade (opcional)'});idle.focus();fireEvent.change(idle,{target:{value:'Funchal'}});
 const options=await screen.findAllByRole('option',{name:/Funchal/},{timeout:20000}),option=options.find(o=>o.querySelector('strong')?.textContent==='Funchal')!;expect(option).toBeDefined();
 fireEvent.pointerDown(option,{pointerType:'touch'});fireEvent.mouseDown(option);fireEvent.click(option);
 const live=screen.getByRole('combobox',{name:'Cidade ou localidade (opcional)'});expect((live as HTMLInputElement).value).toBe('Funchal');expect(screen.queryByRole('listbox')).toBeNull();expect(auth.mock.calls.some(([op])=>op==='register')).toBe(false);
},45000);

it('a entrada mantém contas recordadas e adia dicas até existir um alvo real',async()=>{
 await draw('/entrar',false,true);expect(screen.getByText('Conta de teste')).toBeTruthy();expect(tipStart).not.toHaveBeenCalled();
 const el=document.createElement('button');el.dataset.dica='Dica sintética';document.getElementById('root')!.append(el);
 await waitFor(()=>expect(tipStart).toHaveBeenCalledWith(true));const another=document.createElement('button');another.dataset.dica='Outra';document.getElementById('root')!.append(another);expect(tipStart).toHaveBeenCalledTimes(1);el.remove();another.remove();
},45000);

it('sem os Termos aceites nada é enviado: o botão diz o que falta e leva lá',async()=>{
 await draw('/entrar',false);fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 const fill=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
 fill('Nome','Pessoa Fictícia');fireEvent.change(screen.getByRole('textbox',{name:/Data de nascimento/}),{target:{value:'01/01/1990'}});fill('Email ou telemóvel','ficticia@example.invalid');fill('Palavra-passe','quatro palavras soltas');
 const yes=screen.getByRole<HTMLButtonElement>('button',{name:'Criar conta'}),box=screen.getByRole('checkbox',{name:/Aceito os Termos/});
 expect(yes.disabled).toBe(false);fireEvent.click(yes);
 expect(await screen.findByText('Só falta aceitares os Termos e as Regras.')).toBeTruthy();expect(document.activeElement).toBe(box);
 expect(auth.mock.calls.some(([op])=>op==='register')).toBe(false);
 fireEvent.click(box);expect(screen.queryByText('Só falta aceitares os Termos e as Regras.')).toBeNull();fireEvent.click(yes);
 await waitFor(()=>expect(auth).toHaveBeenCalledWith('register',expect.objectContaining({name:'Pessoa Fictícia',termsVersion:expect.any(String)})));
},45000);
it('a palavra-passe conta o que falta, sem julgar enquanto se escreve',async()=>{
 await draw('/entrar',false);fireEvent.click(screen.getByRole('button',{name:'Criar conta'}));
 const pass=screen.getByLabelText('Palavra-passe');fireEvent.change(pass,{target:{value:'nove+tres'}});expect(screen.getByText('Mais 6 e já chega')).toBeTruthy();
 fireEvent.change(pass,{target:{value:'gaivota lenta bule azul'}});expect(screen.queryByText(/já chega/)).toBeNull();
},45000);
