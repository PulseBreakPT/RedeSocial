import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Camera, { galleryVideo } from './Camera';
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as mediaLib from '../../lib/media';
import { shades } from './Studio';

const revoke = vi.fn(), create = vi.fn(() => 'blob:synthetic-story');
const NativeURL = URL;
const file = new File(['synthetic'], 'story.webm', { type: 'video/webm' });
type EventName = 'loadedmetadata' | 'loadeddata' | 'error' | 'abort';
class Media {
  onloadedmetadata: (() => void) | null = null;
  onloadeddata: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  preload = ''; muted = false; videoWidth = 640; videoHeight = 360; duration = 4;
  private source = '';
  constructor(private event?: EventName) {}
  set src(value: string) { this.source = value; if (this.event) this['on'+this.event as 'onloadedmetadata']?.(); }
  get src() { return this.source; }
  removeAttribute = vi.fn((name: string) => { if (name === 'src') this.source = ''; });
  load = vi.fn();
}
beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks();
  vi.stubGlobal('URL', class extends NativeURL { static createObjectURL = create; static revokeObjectURL = revoke; });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllTimers(); vi.useRealTimers(); });
function setup(event?: EventName, drawFails = false) {
  const media = new Media(event), draw = vi.fn(() => { if (drawFails) throw Error('synthetic'); });
  const canvas = { width: 0, height: 0, getContext: () => ({drawImage: draw, getImageData: () => ({data: [100, 150, 200, 255, 200, 150, 100, 255]})})};
  vi.spyOn(document, 'createElement').mockImplementation((tag) => (tag === 'video' ? media : canvas) as unknown as HTMLElement);
  return { media, draw };
}
function watch<T>(p: Promise<T>) {
  const result: { status: string; value?: T } = {status: 'pending'};
  void p.then(value => {result.status='ok';result.value=value;}, () => {result.status='error';});
  return result;
}
function released(media: Media) {
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:synthetic-story');
  expect(media.src).toBe('');
  expect(media.load).toHaveBeenCalledOnce();
  expect(media.onloadedmetadata).toBeNull(); expect(media.onloadeddata).toBeNull();
  expect(media.onerror).toBeNull(); expect(media.onabort).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
}
it('recupera dimensões antes de libertar o vídeo da galeria', async () => {
  const {media}=setup('loadedmetadata');
  expect(await galleryVideo(file)).toEqual({file,w:640,h:360,dur:4}); released(media);
});
it.each(['error','abort',undefined] as const)('liberta vídeo da galeria sem metadados: %s', async event => {
  const {media}=setup(event), result=watch(galleryVideo(file));
  await vi.advanceTimersByTimeAsync(20_000);
  expect(result.status).toBe('error'); released(media);
});
it('mantém as duas cores calculadas e liberta o descodificador após desenho', async () => {
  const {media,draw}=setup('loadeddata');
  expect(await shades({file})).toEqual(['#486c90','#906c48']); expect(draw).toHaveBeenCalledOnce(); released(media);
});
it.each(['error','abort',undefined] as const)('a amostragem opcional sem imagem liberta o vídeo: %s', async event => {
  const {media}=setup(event), result=watch(shades({file}));
  await vi.advanceTimersByTimeAsync(4000);
  expect(result).toEqual({status:'ok',value:undefined}); released(media);
});
it('liberta vídeo quando o canvas não consegue ler o fotograma', async () => {
  const {media}=setup('loadeddata',true);
  expect(await shades({file})).toBeUndefined(); released(media);
});
it('fecha bitmap fotográfico depois de amostrar cores', async () => {
  setup(); const close=vi.fn(); vi.stubGlobal('createImageBitmap', vi.fn(async () => ({close})));
  expect(await shades({file: new File(['image'], 'photo.jpg', {type:'image/jpeg'})})).toEqual(['#486c90','#906c48']);
  expect(close).toHaveBeenCalledOnce(); expect(revoke).not.toHaveBeenCalled();
});
it('cancelar a leitura da galeria liberta imediatamente o vídeo; evento tardio não volta a concluir', async () => {
  const {media}=setup(), controller = new AbortController(), result=watch(galleryVideo(file, controller.signal));
  const later=media.onloadedmetadata;
  controller.abort(); await vi.advanceTimersByTimeAsync(0);
  expect(result.status).toBe('error'); released(media);
  later?.(); await vi.advanceTimersByTimeAsync(20_000);
  expect(result.status).toBe('error'); released(media);
});
it('um segundo evento tardio não duplica a libertação depois de amostrar a cor', async () => {
  const {media}=setup(), result=watch(shades({file}));
  const succeeded=media.onloadeddata, failed=media.onerror;
  succeeded?.(); await vi.advanceTimersByTimeAsync(0);
  expect(result.value).toEqual(['#486c90','#906c48']); released(media);
  failed?.(); succeeded?.(); await vi.advanceTimersByTimeAsync(5000);
  expect(result.value).toEqual(['#486c90','#906c48']); released(media);
});

it('fechar a câmara com uma leitura em curso não entrega fotografia/vídeo ao editor', async () => {
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), {mediaDevices: undefined}));
  vi.stubGlobal('matchMedia', () => ({matches:false}));
  const originalScroll = Element.prototype.scrollTo; Element.prototype.scrollTo = () => {};
  vi.spyOn(mediaLib,'pick').mockResolvedValue([file]);
  const onShot = vi.fn(), opened = render(createElement(Camera,{onShot,onWrite:()=>{},onClose:()=>{},draft:false,onDraft:()=>{}}));
  const {media}=setup();
  await act(async () => { fireEvent.click(screen.getByRole('button',{name:'Galeria'})); });
  const later=media.onloadedmetadata; expect(later).not.toBeNull();
  opened.unmount(); Element.prototype.scrollTo = originalScroll; await vi.advanceTimersByTimeAsync(0);
  expect(onShot).not.toHaveBeenCalled(); released(media);
  later?.(); await vi.advanceTimersByTimeAsync(20_000);
  expect(onShot).not.toHaveBeenCalled(); released(media);
});
