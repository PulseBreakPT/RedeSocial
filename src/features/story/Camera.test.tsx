import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Camera from './Camera';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
/** Uma câmara que chega já aproximada, como as que guardam o último zoom. */
function open() {
  const apply = vi.fn(async () => {}), track = { stop() {}, getCapabilities: () => ({ zoom: { min: 0.5, max: 5 } }), getSettings: () => ({ zoom: 2 }), applyConstraints: apply }, ask = vi.fn(async (_: MediaStreamConstraints) => ({ getTracks: () => [track], getVideoTracks: () => [track] }));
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
it('com a câmara deitada mostra tudo, e o botão enche a tela e volta a 1×', () => {
  const { seen } = open(), v = seen(1280, 720); expect(v.style.transform).toBe('scale(-1, 1) scale(1)');
  fireEvent.click(screen.getByRole('button', { name: 'Zoom 1×' })); expect(v.style.transform).toMatch(/scale\(3\.16/);
  fireEvent.click(screen.getByRole('button', { name: 'Zoom 3,2×' })); expect(v.style.transform).toBe('scale(-1, 1) scale(1)');
});
it('ao alto enche a tela sem aproximar', () => { const { seen } = open(); expect(seen(1080, 1920).style.transform).toBe('scale(-1, 1) scale(1)'); });
