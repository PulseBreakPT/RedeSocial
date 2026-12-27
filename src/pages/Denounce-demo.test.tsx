import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import Denounce from './Denounce';
const { auth }=vi.hoisted(()=>({auth:vi.fn()}));
vi.mock('../api/backend',async real=>({...await real<typeof import('../api/backend')>(),DEMO:true,auth}));
vi.mock('../legal/dono',()=>({CHILD_SAFETY_CONTACT:'seguranca-infantil@lusorae.pt',USER_CONTACT:''}));
vi.mock('../legal/Frame',()=>({Frame:({children,lead}:{children:React.ReactNode;lead:string})=><main><p>{lead}</p>{children}</main>}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('a demonstração não recolhe dados nem finge encaminhar denúncias reais, mesmo com parâmetros na ligação',()=>{
 render(<MemoryRouter initialEntries={['/denunciar?motivo=menores&ligacao=%2Fperfil%2Fteste']}><Denounce/></MemoryRouter>);
 expect(screen.getByText('A demonstração não recebe denúncias reais.')).toBeTruthy();
 expect(screen.queryAllByRole('textbox')).toHaveLength(0);expect(screen.queryByRole('button',{name:'Enviar denúncia'})).toBeNull();
 expect(screen.getByRole('link',{name:'seguranca-infantil@lusorae.pt'}).getAttribute('href')).toBe('mailto:seguranca-infantil@lusorae.pt');
 expect(screen.getByRole('link',{name:'formulário do serviço real'}).getAttribute('href')).toBe('https://lusorae.pt/denunciar');
 expect(screen.getByRole('link',{name:'formulário da Linha Internet Segura'}).getAttribute('href')).toBe('https://www.internetsegura.pt/lis/denunciar-conteudo-ilegal');
 expect(auth).not.toHaveBeenCalled();
});
