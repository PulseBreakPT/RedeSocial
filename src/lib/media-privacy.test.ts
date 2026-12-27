import { afterEach, expect, it, vi } from 'vitest';
import { canListen, listen } from './media';
afterEach(() => vi.unstubAllGlobals());

it('never starts recognition when the browser only supports remote/default processing', async () => {
  const start = vi.fn(), construct = vi.fn();
  class Legacy { constructor() { construct(); } start = start; }
  vi.stubGlobal('SpeechRecognition', Legacy);
  expect(canListen()).toBe(false);
  expect(listen(vi.fn())).toBeUndefined();
  expect(start).not.toHaveBeenCalled(); expect(construct).not.toHaveBeenCalled();
});
it('rejects file tracks without constructing recognition, and stays local when explicit mic recognition restarts', () => {
  const started = vi.fn(), stop = vi.fn(); let instance: Local;
  class Local {
    private local = false;
    get processLocally() { return this.local; }
    set processLocally(value: boolean) { this.local = value; }
    onend: (() => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    constructor() { instance = this; }
    start() { started(this.local); }
    stop() { stop(); }
  }
  vi.stubGlobal('SpeechRecognition', Local);
  expect(canListen()).toBe(true);
  const track = {} as MediaStreamTrack;
  expect(listen(vi.fn(), track)).toBeUndefined(); expect(started).not.toHaveBeenCalled(); expect(instance!).toBeUndefined();
  const end = listen(vi.fn());
  expect(started).toHaveBeenCalledWith(true);
  instance!.onend?.(); expect(started).toHaveBeenCalledTimes(2);
  expect(started.mock.calls.every(([local]) => local === true)).toBe(true);
  instance!.onerror?.({ error: 'language-not-supported' }); instance!.onend?.(); expect(started).toHaveBeenCalledTimes(2);
  end?.(); instance!.onend?.(); expect(started).toHaveBeenCalledTimes(2); expect(stop).toHaveBeenCalledOnce();
});
it('never starts recognition when the local-only setting is not honoured', () => {
  const start = vi.fn(); class Fails { get processLocally() { return false; } set processLocally(_value: boolean) {} start = start; }
  vi.stubGlobal('SpeechRecognition', Fails);
  expect(listen(vi.fn())).toBeUndefined(); expect(start).not.toHaveBeenCalled();
});

it('fails closed when the local setter or constructor is broken', () => {
  const start = vi.fn();
  class BadSetter { get processLocally() { return false; } set processLocally(_value: boolean) { throw new Error('not supported'); } start = start; }
  class BadConstructor extends BadSetter { constructor() { super(); throw new Error('not supported'); } }
  for (const M of [BadSetter, BadConstructor]) { vi.stubGlobal('SpeechRecognition', M); expect(listen(vi.fn())).toBeUndefined(); }
  expect(start).not.toHaveBeenCalled();
});
