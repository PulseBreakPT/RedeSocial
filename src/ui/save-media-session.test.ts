// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearDraftSession } from '../lib/sessionDrafts';
import { saveMedia } from './save-media';

const mocks = vi.hoisted(() => ({ url: vi.fn(), fetch: vi.fn(), blob: vi.fn(), create: vi.fn(), revoke: vi.fn(), click: vi.fn() }));
vi.mock('../api/backend', () => ({ backend: () => ({ url: mocks.url }) }));
const fictitious = 'https://example.test/ficheiro-ficticio';
const file = () => new Blob(['ficheiro fictício'], { type: 'image/png' });
function later() { let resolve!: (v: unknown) => void, reject!: (e: Error) => void; const promise = new Promise((ok, no) => { resolve = ok; reject = no; }); return { promise, resolve, reject }; }
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', mocks.fetch);
  vi.stubGlobal('URL', class extends URL { static createObjectURL = mocks.create; static revokeObjectURL = mocks.revoke; });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(mocks.click);
  mocks.url.mockResolvedValue(fictitious); mocks.fetch.mockResolvedValue({ blob: mocks.blob }); mocks.blob.mockResolvedValue(file()); mocks.create.mockReturnValue('blob:ficheiro-ficticio');
});
afterEach(() => { vi.runOnlyPendingTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.resetAllMocks(); vi.unstubAllGlobals(); clearDraftSession(false); });

it('descarta URL tardia de outra sessão sem pedir conteúdo', async () => {
  const pending = later(); mocks.url.mockReturnValueOnce(pending.promise);
  const work = saveMedia('media-ficticia'); clearDraftSession(false); pending.resolve(fictitious); await work;
  expect(mocks.fetch).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.click).not.toHaveBeenCalled();
});
it('não lê o corpo nem descarrega se a sessão mudar enquanto aguarda resposta', async () => {
  const pending = later(); mocks.fetch.mockReturnValueOnce(pending.promise);
  const work = saveMedia('media-ficticia'); await Promise.resolve(); expect(mocks.fetch).toHaveBeenCalledTimes(1);
  clearDraftSession(false); pending.resolve({ blob: mocks.blob }); await work;
  expect(mocks.blob).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.click).not.toHaveBeenCalled();
});
it('descarta conteúdo já solicitado quando chega numa sessão diferente', async () => {
  const pending = later(); mocks.blob.mockReturnValueOnce(pending.promise);
  const work = saveMedia('blob:ficheiro-local'); await Promise.resolve(); expect(mocks.blob).toHaveBeenCalledTimes(1);
  clearDraftSession(false); pending.resolve(file()); await work;
  expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.click).not.toHaveBeenCalled();
});
it('não propaga a falha obsoleta ao componente da nova sessão', async () => {
  const pending = later(); mocks.url.mockReturnValueOnce(pending.promise);
  const work = saveMedia('media-ficticia'); clearDraftSession(false); pending.reject(new Error('Erro fictício')); await expect(work).resolves.toBeUndefined();
  expect(mocks.click).not.toHaveBeenCalled();
});
it('mantém descarga normal e revogação de URL temporária na mesma sessão', async () => {
  await saveMedia('media-ficticia'); expect(mocks.fetch).toHaveBeenCalledWith(fictitious); expect(mocks.create).toHaveBeenCalledOnce(); expect(mocks.click).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(5000); expect(mocks.revoke).toHaveBeenCalledExactlyOnceWith('blob:ficheiro-ficticio');
});
it('propaga a falha real na mesma sessão sem iniciar descarga', async () => {
  mocks.fetch.mockRejectedValueOnce(new Error('Rede fictícia indisponível'));
  await expect(saveMedia('media-ficticia')).rejects.toThrow('Rede fictícia indisponível'); expect(mocks.click).not.toHaveBeenCalled();
});
