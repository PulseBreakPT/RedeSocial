// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {CityPicker} from './CityPicker';
const search=vi.hoisted(()=>vi.fn());
vi.mock('../../core/localidades',()=>({searchLocalities:search}));
vi.mock('../lib/localityDescription',()=>({description:()=>undefined}));
let online=true;
const town={id:'a:g2271947',name:'Almancil',municipality:'Loulé',region:'Faro',lat:37.09,lng:-8.03,priority:1};
beforeEach(()=>{online=true;vi.spyOn(navigator,'onLine','get').mockImplementation(()=>online);search.mockReset().mockResolvedValue([town]);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const reconnect=()=>{online=true;fireEvent(window,new Event('online'));};
const setup=()=>{const choose=vi.fn();render(<CityPicker onChange={choose}/>);const input=screen.getByRole('combobox',{name:'Cidade ou localidade (opcional)'});input.focus();fireEvent.change(input,{target:{value:'Almancil'}});return {input,choose};};
it('falha sem rede preserva a consulta e recupera quando volta',async()=>{
 online=false;search.mockRejectedValueOnce(Error('fixture'));const {input,choose}=setup();
 await screen.findByText('Sem ligação. A aguardar rede para procurar localidades…');expect(search).toHaveBeenCalledTimes(1);
 reconnect();const option=await screen.findByRole('option',{name:/Almancil/});expect(search).toHaveBeenCalledTimes(2);
 expect((input as HTMLInputElement).value).toBe('Almancil');expect(document.activeElement).toBe(input);
 fireEvent.click(option);expect(choose).toHaveBeenLastCalledWith(town);
});
it('uma consulta já falhada recupera no evento online sem escrever de novo nem repetir enquanto bem-sucedida',async()=>{
 search.mockRejectedValueOnce(Error('fixture'));const {input}=setup();
 await screen.findByText('Não foi possível carregar as localidades. Volta a escrever para tentar outra vez.');expect(search).toHaveBeenCalledTimes(1);
 reconnect();await screen.findByRole('option',{name:/Almancil/});expect(search).toHaveBeenCalledTimes(2);
 reconnect();expect(search).toHaveBeenCalledTimes(2);expect((input as HTMLInputElement).value).toBe('Almancil');
});
it('abandonar o campo durante falha não dispara pesquisa nem recupera foco',async()=>{
 online=false;search.mockRejectedValueOnce(Error('fixture'));const {input}=setup();await screen.findByText('Sem ligação. A aguardar rede para procurar localidades…');fireEvent.blur(input);reconnect();
 expect(search).toHaveBeenCalledOnce();expect(screen.queryByRole('listbox')).toBeNull();
});
it('mantém pesquisa disponível offline quando catálogo já pode responder da cache',async()=>{
 online=false;setup();
 expect(await screen.findByRole('option',{name:/Almancil/})).toBeTruthy();expect(search).toHaveBeenCalledOnce();
});
