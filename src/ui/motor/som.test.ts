import { afterEach, expect, it, vi } from 'vitest';
import { setPrefs, START } from '../../lib/prefs';
import { sound } from './som';

afterEach(() => { vi.unstubAllGlobals(); setPrefs({ sound: false }); });
it('os sons vêm desligados e só tocam a quem os liga', () => {
  const start = vi.fn(), node = () => ({ connect(x: unknown) { return x; }, start, stop() {}, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} } });
  vi.stubGlobal('AudioContext', class { currentTime = 0; state = 'running'; destination = {}; createOscillator = node; createGain = node; });
  expect(START.sound).toBeFalsy(); sound('toque'); expect(start).not.toHaveBeenCalled();
  setPrefs({ sound: true }); sound('certo'); expect(start).toHaveBeenCalledTimes(2); sound('passo'); expect(start).toHaveBeenCalledTimes(2);
});
