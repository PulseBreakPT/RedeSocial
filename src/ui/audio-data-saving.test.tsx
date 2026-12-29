// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {Audio} from './media';
const env=vi.hoisted(()=>({save:false,ready:true,toast:vi.fn()}));
vi.mock('../lib/prefs',()=>({usePrefs:()=>({}),saving:()=>env.save}));
vi.mock('./media-url',()=>({useMediaUrl:(id:string)=>env.ready?id:undefined}));
vi.mock('./toast',()=>({toast:env.toast}));
afterEach(()=>{cleanup();vi.restoreAllMocks();env.save=false;env.ready=true;env.toast.mockClear();});
const m={id:'https://example.test/voz',kind:'audio' as const,dur:40};
describe('mensagens de voz em ligações limitadas',()=>{
 it('não pede pré-carregamento de voz remota com poupança ativa',()=>{
  env.save=true;const {container}=render(<Audio m={m}/>);
  expect(container.querySelector('audio')?.preload).toBe('none');
  expect(screen.getByRole('slider').getAttribute('max')).toBe('40');
 });
 it('mantém metadata no modo normal, e para áudio aberto voluntariamente ou local',()=>{
  const {container,rerender}=render(<Audio m={m}/>);
  expect(container.querySelector('audio')?.preload).toBe('metadata');
  env.save=true;rerender(<Audio m={m} auto/>);
  expect(container.querySelector('audio')?.preload).toBe('metadata');
  expect(container.querySelector('audio')?.autoplay).toBe(true);
  rerender(<Audio m={{...m,id:'blob:fixture'}}/>);
  expect(container.querySelector('audio')?.preload).toBe('metadata');
 });
 it('não oferece botão inoperante antes de receber URL e permite tocar depois',async()=>{
  env.save=true;env.ready=false;const {container,rerender}=render(<Audio m={m}/>);
  expect((screen.getByRole('button',{name:'Ouvir'}) as HTMLButtonElement).disabled).toBe(true);
  env.ready=true;rerender(<Audio m={m}/>);
  const audio=container.querySelector('audio')!,play=vi.spyOn(audio,'play').mockResolvedValue();
  expect(audio.preload).toBe('none');
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Ouvir'})));
  expect(play).toHaveBeenCalledTimes(1);fireEvent.play(audio);
  expect(screen.getByRole('button',{name:'Pausa'})).toBeTruthy();
 });
 it('trata recusa de reprodução sem fingir sucesso nem repetir automaticamente',async()=>{
  const {container}=render(<Audio m={m}/>);
  const audio=container.querySelector('audio')!,play=vi.spyOn(audio,'play').mockRejectedValue(new DOMException('fixture','NotAllowedError'));
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Ouvir'})));
  expect(play).toHaveBeenCalledTimes(1);expect(env.toast).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button',{name:'Ouvir'})).toBeTruthy();
  play.mockResolvedValue();await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Ouvir'})));
  expect(play).toHaveBeenCalledTimes(2);fireEvent.play(audio);
  expect(screen.getByRole('button',{name:'Pausa'})).toBeTruthy();
 });
 it('não mostra falha após desmontagem ou cancelamento do pedido',async()=>{
  const {container,unmount}=render(<Audio m={m}/>);
  const audio=container.querySelector('audio')!,play=vi.spyOn(audio,'play').mockRejectedValue(new DOMException('fixture','AbortError'));
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Ouvir'})));
  expect(env.toast).not.toHaveBeenCalled();
  let reject!:(error:DOMException)=>void;
  play.mockReturnValue(new Promise<void>((_,no)=>{reject=no;}));
  fireEvent.click(screen.getByRole('button',{name:'Ouvir'}));unmount();
  await act(async()=>reject(new DOMException('fixture','NotAllowedError')));
  expect(env.toast).not.toHaveBeenCalled();
 });
});
