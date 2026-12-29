import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { send } from './media';

const { upload } = vi.hoisted(() => ({ upload: vi.fn(async (_file: Blob, _info: Record<string,unknown>) => ({ id: 'synthetic-media' })) }));
vi.mock('../api/backend', () => ({ backend: () => ({ upload }) }));
vi.mock('./prefs', () => ({ getPrefs: () => ({ send: 'normal' }) }));
vi.mock('./i18n', () => ({ locale: 'pt-PT', t: (text: string) => text }));

type Mode = 'normal' | 'synchronous' | 'silence' | 'error' | 'abort' | 'seek' | 'seek-silence';
class ProbeMedia extends EventTarget {
  duration = 4.2;
  videoWidth = 640;
  videoHeight = 360;
  preload = '';
  muted = false;
  private source = '';
  constructor(readonly mode: Mode) { super(); if (mode.startsWith('seek')) this.duration = Infinity; }
  set src(value: string) {
    this.source = value;
    if (this.mode === 'silence') return;
    if (this.mode === 'synchronous') this.dispatchEvent(new Event('loadedmetadata'));
    else queueMicrotask(() => this.dispatchEvent(new Event(this.mode === 'error' ? 'error' : this.mode === 'abort' ? 'abort' : 'loadedmetadata')));
  }
  get src() { return this.source; }
  set currentTime(_value: number) {
    if (this.mode === 'seek') { this.duration = 8.73; this.dispatchEvent(new Event('durationchange')); }
  }
  removeAttribute = vi.fn((name: string) => { if (name === 'src') this.source = ''; });
  load = vi.fn();
}
const create = vi.fn(() => 'blob:synthetic-probe'), revoke = vi.fn();
const NativeURL = URL;
beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks();
  vi.stubGlobal('URL', class extends NativeURL { static createObjectURL = create; static revokeObjectURL = revoke; });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
function probe(mode: Mode) {
  const media = new ProbeMedia(mode);
  vi.spyOn(media, 'addEventListener');vi.spyOn(media, 'removeEventListener');
  vi.spyOn(document, 'createElement').mockReturnValue(media as unknown as HTMLElement);
  return media;
}
const file = (type = 'video/webm') => new File(['synthetic'], 'fixture.webm', { type });
function outcome(p: Promise<unknown>) {
  const result: { state: 'pending' | 'fulfilled' | 'rejected'; error?: unknown } = { state: 'pending' };
  void p.then(() => { result.state = 'fulfilled'; }, error => { result.state = 'rejected'; result.error = error; });
  return result;
}
function released(media: ProbeMedia) {
  expect(revoke).toHaveBeenCalledTimes(1); expect(revoke).toHaveBeenCalledWith('blob:synthetic-probe');
  expect(media.removeAttribute).toHaveBeenCalledWith('src'); expect(media.load).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
  for(const [name,listener] of vi.mocked(media.addEventListener).mock.calls)expect(media.removeEventListener).toHaveBeenCalledWith(name,listener);
}

it('lê metadados e largura/altura sem manter o ficheiro local ligado ao descodificador', async () => {
  const media = probe('normal'), input = file(), result = outcome(send(input));
  await vi.advanceTimersByTimeAsync(0);
  expect(result.state).toBe('fulfilled');
  expect(upload).toHaveBeenCalledOnce();
  expect(upload).toHaveBeenCalledWith(input, expect.objectContaining({ name: 'video', dur: 4.2, w: 640, h: 360 }));
  released(media);
});
it('não perde loadedmetadata quando o navegador termina a leitura imediatamente', async () => {
  const media = probe('synchronous'), result = outcome(send(file()));
  await vi.advanceTimersByTimeAsync(0);
  expect(result.state).toBe('fulfilled'); expect(upload).toHaveBeenCalledOnce(); released(media);
});
it('uma leitura sem resposta termina com erro recuperável, não envia nem prende o blob', async () => {
  const media = probe('silence'), result = outcome(send(file()));
  await vi.advanceTimersByTimeAsync(20_000);
  expect(result.state).toBe('rejected'); expect(String(result.error)).toMatch(/demorou|demorar/);
  expect(upload).not.toHaveBeenCalled(); released(media);
  media.dispatchEvent(new Event('loadedmetadata')); await vi.advanceTimersByTimeAsync(0); expect(upload).not.toHaveBeenCalled();
});
it.each(['error','abort'] as const)('uma leitura interrompida (%s) liberta recursos e não envia', async mode => {
  const media=probe(mode), result=outcome(send(file('audio/webm')));
  await vi.advanceTimersByTimeAsync(0);
  expect(result.state).toBe('rejected'); expect(upload).not.toHaveBeenCalled(); released(media);
});
it('gravação sem duração inicial pode obter a duração ao procurar o fim imediatamente', async () => {
  const media=probe('seek'), input=file(), result=outcome(send(input));
  await vi.advanceTimersByTimeAsync(0);
  expect(result.state).toBe('fulfilled'); expect(upload).toHaveBeenCalledWith(input,expect.objectContaining({dur:8.7,w:640,h:360})); released(media);
});
it('duração que nunca fica disponível não bloqueia a operação nem inventa uma duração', async()=>{
  const media=probe('seek-silence'), result=outcome(send(file()));
  await vi.advanceTimersByTimeAsync(6000);
  expect(result.state).toBe('rejected');expect(String(result.error)).toMatch(/duração/);expect(upload).not.toHaveBeenCalled();released(media);
});
it('enviar como ficheiro continua a dispensar inspeção de metadados', async()=>{
  const input=file(), result=outcome(send(input,{asFile:true}));
  await vi.advanceTimersByTimeAsync(0);expect(result.state).toBe('fulfilled');expect(upload).toHaveBeenCalledWith(input,expect.objectContaining({asFile:true}));expect(create).not.toHaveBeenCalled();expect(revoke).not.toHaveBeenCalled();
});
it('não aceita duração infinita num evento intermédio, espera só até chegar a duração real',async()=>{
  const media=probe('seek-silence'),input=file(),result=outcome(send(input));
  await vi.advanceTimersByTimeAsync(0);media.dispatchEvent(new Event('durationchange'));
  await vi.advanceTimersByTimeAsync(0);expect(result.state).toBe('pending');expect(upload).not.toHaveBeenCalled();
  media.duration=6.45;media.dispatchEvent(new Event('durationchange'));
  await vi.advanceTimersByTimeAsync(0);expect(result.state).toBe('fulfilled');
  expect(upload).toHaveBeenCalledWith(input,expect.objectContaining({dur:6.5}));released(media);
});
it('gravação de voz válida conserva duração sem inventar dimensões de vídeo',async()=>{
  const media=probe('normal');Reflect.deleteProperty(media,'videoWidth');Reflect.deleteProperty(media,'videoHeight');
  const input=file('audio/webm'),result=outcome(send(input));await vi.advanceTimersByTimeAsync(0);
  expect(result.state).toBe('fulfilled');expect(upload).toHaveBeenCalledWith(input,expect.objectContaining({name:'audio',dur:4.2}));
  expect(upload.mock.calls[0]?.[1]).not.toHaveProperty('w');expect(upload.mock.calls[0]?.[1]).not.toHaveProperty('h');released(media);
});
