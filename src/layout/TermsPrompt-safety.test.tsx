import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { TERMS } from '../../core/termsVersion';
import { ONLINE_SAFETY_REMINDER } from '../legal/onlineSafety';
import TermsPrompt from './TermsPrompt';
const { accept }=vi.hoisted(()=>({accept:vi.fn()}));
vi.mock('../api/queries',()=>({useDo:()=>({mutate:accept,isPending:false})}));
beforeEach(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  HTMLDialogElement.prototype.close=function(){this.open=false;};
});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('aviso visível antes de aceitar; aceitar exige ação deliberada e usa versão atual',()=>{
  render(<MemoryRouter><TermsPrompt version={TERMS} online/></MemoryRouter>);
  expect(screen.getByText(ONLINE_SAFETY_REMINDER,{exact:false})).toBeTruthy();
  const button=screen.getByRole<HTMLButtonElement>('button',{name:'Aceitar e continuar a publicar'});
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByText('Aceito os Termos e as Regras da comunidade.'));
  expect(button.disabled).toBe(false);expect(accept).not.toHaveBeenCalled();
  fireEvent.click(button);expect(accept).toHaveBeenCalledWith({version:TERMS,accepted:true});
});
it('offline mantém informação e não permite aceitar',()=>{
  render(<MemoryRouter><TermsPrompt version={TERMS} online={false}/></MemoryRouter>);
  expect(screen.getByText(ONLINE_SAFETY_REMINDER,{exact:false})).toBeTruthy();
  fireEvent.click(screen.getByText('Aceito os Termos e as Regras da comunidade.'));
  expect(screen.getByRole<HTMLButtonElement>('button',{name:'Aceitar e continuar a publicar'}).disabled).toBe(true);
});
it('versão desatualizada mantém os documentos acessíveis e não oferece aceitação prematura',()=>{
  render(<MemoryRouter><TermsPrompt version="2026-12-27.0000000000000000" previous="2026-12-27.f69ab59ce7fe9a21" online/></MemoryRouter>);
  expect(screen.getByRole('heading',{name:'Atualização dos termos e regras'})).toBeTruthy();
  expect(screen.getByRole('link',{name:'Ver o que mudou'}).getAttribute('href')).toBe('/termos?desde=2026-12-27.f69ab59ce7fe9a21#alteracoes');
  expect(screen.getByRole('link',{name:'Ler as regras'}).getAttribute('href')).toBe('/regras');
  expect(screen.getByText(ONLINE_SAFETY_REMINDER,{exact:false})).toBeTruthy();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.getByRole('button',{name:'Atualizar para ler a versão em vigor'})).toBeTruthy();
  expect(accept).not.toHaveBeenCalled();
});
it('não fecha por toque exterior nem Escape, mas preserva consulta sem aceitar e reabertura',()=>{
  render(<MemoryRouter><TermsPrompt version={TERMS} online/></MemoryRouter>);
  const dialog=screen.getByRole('dialog') as HTMLDialogElement;
  expect(dialog.open).toBe(true);
  fireEvent.pointerDown(dialog);
  const event=new Event('cancel',{bubbles:true,cancelable:true});
  dialog.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);expect(dialog.open).toBe(true);
  expect(screen.queryByRole('button',{name:'Fechar'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Continuar apenas a consultar'}));
  expect(screen.queryByRole('dialog')).toBeNull();expect(accept).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Rever alterações'}));
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>('button',{name:'Aceitar e continuar a publicar'}).disabled).toBe(true);
});
it('direitos permanecem acessíveis sem confirmação',()=>{
  render(<MemoryRouter initialEntries={['/definicoes/dados']}><TermsPrompt version={TERMS} online/></MemoryRouter>);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button',{name:'Rever alterações'})).toBeTruthy();
  expect(accept).not.toHaveBeenCalled();
});
