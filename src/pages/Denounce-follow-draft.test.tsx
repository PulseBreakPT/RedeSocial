import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import Denounce from './Denounce';
import { kept } from '../lib/view';
const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock('../api/backend', async real => ({ ...await real<typeof import('../api/backend')>(), DEMO:false, auth }));
vi.mock('../legal/Frame', () => ({ Frame:({children}:{children:React.ReactNode})=><main>{children}</main> }));
const status={state:'aberta',reason:'spam',at:1,acted:false};
const text='Informação de ensaio que ainda não foi enviada.';
beforeEach(()=>{ vi.stubGlobal('matchMedia',()=>({ matches:false,addEventListener(){},removeEventListener(){} })); kept.drop('denuncia'); });
afterEach(()=>{ cleanup(); kept.drop('denuncia'); vi.resetAllMocks(); vi.unstubAllGlobals(); });
const code=()=>screen.getByRole<HTMLInputElement>('textbox',{name:/Código da denúncia/});
const lookup=()=>fireEvent.click(screen.getByRole('button',{name:'Ver o estado'}));
const info=()=>screen.getByRole<HTMLTextAreaElement>('textbox',{name:/Juntar informação/});
async function opened(){
 auth.mockResolvedValueOnce(status);
 render(<MemoryRouter><Denounce /></MemoryRouter>);
 fireEvent.change(code(),{target:{value:'TEST-ONLY-2345'}});
 lookup();
 await screen.findByText('Em análise');
 fireEvent.change(info(),{target:{value:text}});
}
it('não perde informação não enviada ao falhar a atualização do estado da mesma denúncia',async()=>{
 await opened();
 auth.mockRejectedValueOnce(new Error('Rede indisponível.'));
 lookup();
 await screen.findByText('Rede indisponível.');
 expect(screen.getByText('O texto que ainda não enviaste continua nesta página. Volta a verificar o estado para continuar.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'Juntar'})).toBeNull();
 auth.mockResolvedValueOnce(status);
 lookup();
 await screen.findByText('Em análise');
 expect(info().value).toBe(text);
 expect(auth.mock.calls.map(([op])=>op)).toEqual(['denounced','denounced','denounced']);
 expect(JSON.stringify(kept.read('denuncia'))).not.toContain(text);
});
it('não perde texto numa atualização bem-sucedida e não o envia por si só',async()=>{
 await opened();
 auth.mockResolvedValueOnce(status);
 lookup();
 await waitFor(()=>expect(info().value).toBe(text));
 expect(auth.mock.calls.map(([op])=>op)).toEqual(['denounced','denounced']);
});
it('não transfere a explicação local para um código diferente',async()=>{
 await opened();
 auth.mockResolvedValueOnce(status);
 fireEvent.change(code(),{target:{value:'TEST-NEXT-2345'}});
 lookup();
 await screen.findByText('Em análise');
 expect(info().value).toBe('');
 expect(auth.mock.calls.map(([op])=>op)).toEqual(['denounced','denounced']);
});
it('conserva informação após falha do envio e consulta apenas o estado sem a reenviar',async()=>{
 await opened();
 auth.mockRejectedValueOnce(new Error('Rede indisponível.'));
 fireEvent.click(screen.getByRole('button',{name:'Juntar'}));
 await screen.findByText('Rede indisponível.');
 expect(info().value).toBe(text);
 expect(screen.queryByText('Junto à denúncia.')).toBeNull();
 auth.mockResolvedValueOnce(status);
 lookup();
 await screen.findByText('Em análise');
 expect(info().value).toBe(text);
 expect(auth.mock.calls.map(([op])=>op)).toEqual(['denounced','denounceMore','denounced']);
 expect(JSON.stringify(kept.read('denuncia'))).not.toContain(text);
});
