import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Denounce from './Denounce';
import { kept } from '../lib/view';
const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), DEMO:false, auth }));
vi.mock('../legal/Frame', () => ({ Frame:({children}:{children:React.ReactNode})=><main>{children}</main> }));
const note='Texto neutro e fictício de ensaio.', receipt='TEST-ONLY-2345';
const link=()=>screen.getByRole<HTMLInputElement>('textbox',{name:/Ligação para o conteúdo/});
const description=()=>screen.getByRole<HTMLTextAreaElement>('textbox',{name:/Porque achas que é ilegal/});
const name=()=>screen.getByRole<HTMLInputElement>('textbox',{name:'O teu nome'});
const email=()=>screen.getByRole<HTMLInputElement>('textbox',{name:'O teu email'});
const good=()=>screen.getByRole<HTMLInputElement>('checkbox',{name:/Confirmo, de boa-fé/});
const reason=()=>screen.getByRole<HTMLButtonElement>('button',{name:'Spam'});
const button=()=>screen.getByRole<HTMLButtonElement>('button',{name:/^(Enviar denúncia|É só um instante)/});
const controls=()=>[link(),description(),name(),email(),good(),reason()];
beforeEach(()=>{
 vi.stubGlobal('matchMedia',()=>({ matches:false,addEventListener(){},removeEventListener(){} }));
 vi.stubGlobal('scrollTo',vi.fn());
 kept.drop('denuncia');
});
afterEach(()=>{ cleanup(); kept.drop('denuncia'); vi.resetAllMocks(); vi.unstubAllGlobals(); });
function form(){
 render(<MemoryRouter><Denounce /></MemoryRouter>);
 fireEvent.change(link(),{target:{value:'https://lusorae.pt/p/sintetico'}});
 fireEvent.click(reason());
 fireEvent.change(description(),{target:{value:note}});
 fireEvent.change(name(),{target:{value:'Pessoa Teste'}});
 fireEvent.change(email(),{target:{value:'teste@example.invalid'}});
 fireEvent.click(good());
 return button().closest('form')!;
}
it('bloqueia a edição de todos os campos durante o envio e apresenta recibo só após a confirmação', async()=>{
 let resolve!: (value:unknown)=>void;
 auth.mockReturnValueOnce(new Promise(r=>{resolve=r;}));
 form(); fireEvent.click(button());
 expect(controls().every(el=>el.matches(':disabled'))).toBe(true);
 expect(screen.getByText('A enviar a denúncia. Aguarda a confirmação; os campos ficam temporariamente bloqueados.').closest('[role=status]')).toBeTruthy();
 expect(screen.queryByRole('heading',{name:'Denúncia recebida'})).toBeNull();
 await act(async()=>resolve({code:receipt}));
 expect(await screen.findByRole('heading',{name:'Denúncia recebida'})).toBeTruthy();
 expect(screen.getByRole<HTMLInputElement>('textbox',{name:'Código de acompanhamento'}).value).toBe(receipt);
 expect(auth).toHaveBeenCalledTimes(1);
});
it('ignora uma segunda submissão do mesmo formulário enquanto a primeira está pendente',async()=>{
 let resolve!: (value:unknown)=>void;
 auth.mockReturnValue(new Promise(r=>{resolve=r;}));
 const target=form();
 fireEvent.submit(target); fireEvent.submit(target);
 expect(auth).toHaveBeenCalledTimes(1);
 await act(async()=>resolve({code:receipt}));
 expect(await screen.findByRole('heading',{name:'Denúncia recebida'})).toBeTruthy();
 expect(auth).toHaveBeenCalledTimes(1);
});
it('uma falha mantém o texto e o consentimento e só repete após uma nova decisão',async()=>{
 let reject!: (reason:Error)=>void;
 auth.mockReturnValueOnce(new Promise((_,r)=>{reject=r;}));
 form(); fireEvent.click(button());
 // A tentativa de edição que chega durante o envio não muda o relato que foi confirmado.
 fireEvent.change(description(),{target:{value:'Outro texto de ensaio.'}});
 await act(async()=>reject(new Error('Rede indisponível.')));
 await screen.findByRole('alert');
 await waitFor(()=>expect(controls().every(el=>!el.matches(':disabled'))).toBe(true));
 expect(screen.queryByRole('heading',{name:'Denúncia recebida'})).toBeNull();
 expect(description().value).toBe(note);
 expect(good().checked).toBe(true);
 expect(email().value).toBe('teste@example.invalid');
 expect(auth).toHaveBeenCalledTimes(1);
 fireEvent.change(description(),{target:{value:note+' Revisto.'}});
 auth.mockResolvedValueOnce({code:receipt});
 fireEvent.click(button());
 expect(await screen.findByRole('heading',{name:'Denúncia recebida'})).toBeTruthy();
 expect(auth).toHaveBeenLastCalledWith('denounce',expect.objectContaining({note:note+' Revisto.',good:true}));
 expect(auth).toHaveBeenCalledTimes(2);
 expect(JSON.stringify(kept.read('denuncia'))).not.toContain(receipt);
});
