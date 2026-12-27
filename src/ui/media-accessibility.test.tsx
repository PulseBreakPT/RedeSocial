// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {Audio,Gallery,Photo} from './media';
const pref=vi.hoisted(()=>({save:false}));
vi.mock('../lib/prefs',()=>({usePrefs:()=>({}),saving:()=>pref.save}));
vi.mock('./media-url',()=>({useMediaUrl:(id?:string)=>id?'https://example.test/media/'+id:undefined}));
afterEach(()=>{cleanup();pref.save=false;});
describe('acessibilidade de multimédia',()=>{
 it('inclui descrição do autor no nome acessível de cada botão de galeria',()=>{
  render(<Gallery media={[{id:'p1',kind:'foto',alt:'Barco no Tejo'},{id:'p2',kind:'foto'}]}/>);
  expect(screen.getByRole('button',{name:/Barco no Tejo/})).toBeTruthy();
  expect(screen.getByRole('button',{name:/Fotografia sem descrição/})).toBeTruthy();
 });
 it('usa botão nativo para carregar imagem com poupança, nunca botão dentro de botão',()=>{
  pref.save=true;
  const {container}=render(<Gallery media={[{id:'p3',kind:'foto',alt:'Serra verde'}]}/>);
  const button=screen.getByRole('button',{name:/Carregar fotografia: Serra verde/});
  expect(container.querySelector('button button')).toBeNull();
  fireEvent.click(button);expect(screen.getByRole('button',{name:/Ampliar fotografia: Serra verde/})).toBe(button);
  cleanup();render(<Photo id="p4" alt="Vista da praia" tap/>);
  const load=screen.getByRole('button',{name:/Carregar fotografia: Vista da praia/});
  fireEvent.click(load);expect(screen.getByRole('img',{name:'Vista da praia'})).toBeTruthy();
 });
 it('usa slider nativo acessível, com limites, foco e controlo da reprodução',()=>{
  const {container}=render(<Audio m={{id:'a1',kind:'audio',dur:40}}/>);
  const slider=screen.getByRole('slider',{name:'Posição do áudio'}), audio=container.querySelector('audio')!;
  slider.focus();expect(document.activeElement).toBe(slider);
  expect(slider).toBeInstanceOf(HTMLInputElement);expect(slider.getAttribute('type')).toBe('range');
  expect(slider.getAttribute('min')).toBe('0');expect(slider.getAttribute('max')).toBe('40');
  fireEvent.change(slider,{target:{value:'5'}});expect(audio.currentTime).toBe(5);expect(slider.getAttribute('aria-valuetext')).toBe('0:05 / 0:40');
  fireEvent.change(slider,{target:{value:'40'}});expect(audio.currentTime).toBe(40);
  fireEvent.change(slider,{target:{value:'0'}});expect(audio.currentTime).toBe(0);
 });
});
