import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../api/backend', () => ({ DEMO: false, rpc }));
vi.mock('../api/queries', () => ({ queryClient: { invalidateQueries: vi.fn().mockResolvedValue(undefined) }, touch: vi.fn() }));
vi.mock('./ring', () => ({ ring: vi.fn() }));

const input = { chat: 'conversa', text: 'Chego às oito' };
/** Fechar a app e voltar a abri-la: a memória perde-se, o que está no aparelho fica. */
const reopen = async () => { vi.resetModules(); const box = await import('./outbox'), vault = await import('./outboxVault'), { clearOutboxSession } = await import('./outboxStorage'); clearOutboxSession(true); return { ...box, vault, clearOutboxSession }; };
const raw = async () => { const { openIdb } = await import('./idb'), db = await openIdb('largo-fila', ['chaves', 'mensagens']); return { rows: await db.all<{ user: string; data: ArrayBuffer }>('mensagens'), keys: await db.all<CryptoKey>('chaves') }; };
beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()); rpc.mockReset(); rpc.mockRejectedValue({ offline: true }); vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false); });

describe('mensagens escritas sem rede', () => {
  it('sobrevivem a fechar a app e seguem com a mesma chave quando há rede', async () => {
    const a = await reopen(); a.sendLater('ana', input); const key = a.outbox.get()[0]!.key; await vi.waitFor(async () => expect((await raw()).rows).toHaveLength(1));
    const b = await reopen(); expect(b.outbox.get()).toEqual([]); rpc.mockReset(); rpc.mockResolvedValue({ id: 'm1' }); void b.flushOutbox('ana');
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(1)); expect(rpc).toHaveBeenCalledWith('sendMessage', { ...input, key, actor: 'ana' }); await vi.waitFor(async () => expect((await raw()).rows).toEqual([])); expect(b.outbox.get()).toEqual([]);
  });
  it('ficam cifradas, com uma chave que não sai do aparelho', async () => {
    const a = await reopen(); a.sendLater('ana', input); await vi.waitFor(async () => expect((await raw()).rows).toHaveLength(1)); const { rows, keys } = await raw();
    expect(new TextDecoder().decode(rows[0]![1].data)).not.toContain('Chego'); expect(JSON.stringify(rows)).not.toContain('Chego'); expect(keys[0]![1].extractable).toBe(false);
  });
  it('sair da conta apaga tudo, e outra conta nunca as recebe', async () => {
    const a = await reopen(); a.sendLater('ana', input); await vi.waitFor(async () => expect((await raw()).rows).toHaveLength(1)); a.clearOutboxSession(); await vi.waitFor(async () => expect(await raw()).toEqual({ rows: [], keys: [] }));
    const b = await reopen(); b.sendLater('ana', input); await vi.waitFor(async () => expect((await raw()).rows).toHaveLength(1));
    const c = await reopen(); expect(await c.vault.load('rui')).toEqual([]); expect((await raw()).rows).toEqual([]); expect((await raw()).keys).toEqual([]);
  });
  it('passadas 24 horas já não seguem, e apagar à mão tira-as do aparelho', async () => {
    const a = await reopen(); a.sendLater('ana', input); await vi.waitFor(async () => expect((await raw()).rows).toHaveLength(1)); const now = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(now + 25 * 36e5);
    expect(await (await reopen()).vault.load('ana')).toEqual([]); expect((await raw()).rows).toEqual([]); vi.mocked(Date.now).mockRestore();
    const b = await reopen(); b.sendLater('ana', input); await vi.waitFor(async () => expect((await raw()).rows).toHaveLength(1)); b.discard(b.outbox.get()[0]!.key); await vi.waitFor(async () => expect((await raw()).rows).toEqual([]));
  });
  it('uma localização nunca se guarda', async () => {
    const a = await reopen(); await a.vault.put({ key: 'k', user: 'ana', at: Date.now(), input: { ...input, place: { lat: 1, lng: 1 } } } as never); expect((await raw()).rows).toEqual([]);
  });
});
