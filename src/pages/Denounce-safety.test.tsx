import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import Denounce from './Denounce';
import { kept } from '../lib/view';
const { auth }=vi.hoisted(()=>({auth:vi.fn()}));
vi.mock('../api/backend',async real=>({...await real<typeof import('../api/backend')>(),DEMO:false,auth}));
vi.mock('../legal/Frame',()=>({Frame:({children}:{children:React.ReactNode})=><main>{children}</main>}));
afterEach(()=>{cleanup();kept.drop('denuncia');vi.clearAllMocks();});
it('mostra o aviso de proteção infantil antes de juntar informação a uma denúncia anónima',async()=>{
 auth.mockImplementation(async (op:string)=>op==='denounced'?{state:'aberta',reason:'menores',at:1,acted:false}:{ok:true});
 render(<MemoryRouter><Denounce/></MemoryRouter>);
 fireEvent.change(screen.getByRole('textbox',{name:/Código da denúncia/}),{target:{value:'ABCD-EFGH-2345'}});
 fireEvent.click(screen.getByRole('button',{name:'Ver o estado'}));
 expect(await screen.findByText(/Não copies, descarregues/)).toBeTruthy();
 fireEvent.change(screen.getByRole('textbox',{name:/Juntar informação/}),{target:{value:'Informação adicional sintética'}});
 fireEvent.click(screen.getByRole('button',{name:'Juntar'}));
 await waitFor(()=>expect(auth).toHaveBeenCalledWith('denounceMore',{code:'ABCD-EFGH-2345',text:'Informação adicional sintética'}));
});
