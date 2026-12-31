import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Camera from './Camera';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
/** Uma câmara que chega já aproximada, como as que guardam o último zoom. */
function open() {
  const apply = vi.fn(async () => {}), track = { stop() {}, getCapabilities: () => ({ zoom: { min: 0.5, max: 5 } }), getSettings: () => ({ zoom: 2 }), applyConstraints: apply }, ask = vi.fn(async (_: MediaStreamConstraints) => ({ active: true, getTracks: () => [track], getVideoTracks: () => [track] }));
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { mediaDevices: { getUserMedia: ask } })); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  Element.prototype.scrollTo = () => {}; HTMLMediaElement.prototype.play = async () => {};
  render(<Camera onShot={() => {}} onWrite={() => {}} onClose={() => {}} draft={false} onDraft={() => {}} />);
  const seen = (w: number, h: number) => { const v = screen.getByLabelText<HTMLVideoElement>('Imagem da câmara'); Object.defineProperties(v, { videoWidth: { value: w, configurable: true }, videoHeight: { value: h, configurable: true } }); fireEvent.loadedMetadata(v); return v; };
  return { apply, ask, seen };
}
it('pede a imagem sem cortes e abre a 1×', async () => {
  const { apply, ask } = open(); await waitFor(() => expect(apply).toHaveBeenCalledWith({ advanced: [{ zoom: 1 }] }));
  const video = ask.mock.calls[0]![0].video as { width: { ideal: number }; height: { ideal: number }; resizeMode: { ideal: string } };
  expect(video.width.ideal).toBeGreaterThan(video.height.ideal); expect(video.resizeMode.ideal).toBe('none'); expect(screen.getByRole('button', { name: 'Zoom 1×' })).toBeTruthy();
});
it('com a câmara deitada mostra tudo, e as medidas do zoom enchem a tela e voltam a 1×', () => {
  const { seen } = open(), v = seen(1280, 720); expect(v.style.transform).toBe('scale(-1, 1) scale(1)');
  fireEvent.click(screen.getByRole('button', { name: 'Zoom 3,2×' })); expect(v.style.transform).toMatch(/scale\(3\.16/);
  fireEvent.click(screen.getByRole('button', { name: 'Zoom 1×' })); expect(v.style.transform).toBe('scale(-1, 1) scale(1)');
});
it('ao alto enche a tela sem aproximar', () => { const { seen } = open(); expect(seen(1080, 1920).style.transform).toBe('scale(-1, 1) scale(1)'); });

/** Um gravador de faz de conta, para se poder prender e parar. */
const recorder = () => { const made: { state: string }[] = []; vi.stubGlobal('MediaRecorder', class { static isTypeSupported = () => true; state = 'inactive'; mimeType = 'video/webm'; ondataavailable = null; onstop: ((e: Event) => void) | null = null; constructor() { made.push(this); } start() { this.state = 'recording'; } stop() { this.state = 'inactive'; this.onstop?.(new Event('stop')); } pause() {} resume() {} requestData() {} }); return made; };
it('a gravar, deslizar para o lado prende: larga-se o dedo e continua, até se tocar para parar', async () => {
  const made = recorder(), { seen } = open(); seen(1080, 1920); await waitFor(() => expect(screen.queryByText('A ligar a câmara…')).toBeNull()); const b = screen.getByRole('button', { name: /Fotografar/ }); b.setPointerCapture = () => {};
  fireEvent.pointerDown(b, { clientX: 200, clientY: 700, button: 0, pointerId: 1 }); await waitFor(() => expect(made[0]?.state).toBe('recording')); await waitFor(() => expect(document.querySelector('.h-tranca')).toBeTruthy());
  fireEvent.pointerMove(b, { clientX: 150, clientY: 700, pointerId: 1 }); expect(screen.getByText('Mais um pouco para prender')).toBeTruthy();
  fireEvent.pointerMove(b, { clientX: 100, clientY: 700, pointerId: 1 }); fireEvent.pointerUp(b, { pointerId: 1 }); fireEvent.click(b); expect(made[0]!.state).toBe('recording'); expect(document.querySelector('.h-tranca')).toBeNull();
  fireEvent.click(b); await waitFor(() => expect(made[0]!.state).toBe('inactive'));
});
