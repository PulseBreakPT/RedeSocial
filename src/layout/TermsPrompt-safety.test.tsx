import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { TERMS } from '../../core/termsVersion';
import { ONLINE_SAFETY_REMINDER } from '../legal/onlineSafety';
import TermsPrompt from './TermsPrompt';
const { accept }=vi.hoisted(()=>({accept:vi.fn()}));
vi.mock('../api/queries',()=>({useDo:()=>({mutate:accept,isPending:false})}));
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
  const {container}=render(<MemoryRouter><TermsPrompt version="2026-12-27.0000000000000000" online/></MemoryRouter>);
  expect(screen.getByRole('heading',{name:'Atualização dos termos e regras'})).toBeTruthy();
  expect(screen.getByRole('link',{name:'Ler os termos'}).getAttribute('href')).toBe('/termos');
  expect(screen.getByRole('link',{name:'Ler as regras'}).getAttribute('href')).toBe('/regras');
  expect(screen.getByText(ONLINE_SAFETY_REMINDER,{exact:false})).toBeTruthy();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByRole('button',{name:'Aceitar e continuar a publicar'})).toBeNull();
  expect(screen.getByRole('button',{name:'Atualizar para ler a versão em vigor'})).toBeTruthy();
  expect(container.querySelector('section > div:first-child')?.textContent).toContain('2026-12-27.0000000000000000');
  expect(accept).not.toHaveBeenCalled();
});
