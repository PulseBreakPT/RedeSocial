import { describe, expect, it, vi } from 'vitest';
import { OUTBOX_KEY, readLegacyOutbox } from './outboxStorage';

describe('fila privada de mensagens legadas', () => {
  it.each(['[{"user":"conta-teste","input":{"chat":"chat-teste","text":"mensagem sintética"}}]', 'null', '{json inválido'])('produção elimina sem interpretar: %s', (raw) => {
    const storage = { getItem: vi.fn(() => raw), removeItem: vi.fn() };
    expect(readLegacyOutbox(false, () => storage)).toEqual([]);
    expect(storage.removeItem).toHaveBeenCalledOnce();
    expect(storage.removeItem).toHaveBeenCalledWith(OUTBOX_KEY);
    expect(storage.getItem).not.toHaveBeenCalled();
  });
  it('produção falha fechada quando não consegue apagar', () => {
    const storage = { getItem: vi.fn(() => '[1]'), removeItem: vi.fn(() => { throw Error('bloqueado'); }) };
    expect(readLegacyOutbox(false, () => storage)).toEqual([]);
    expect(storage.getItem).not.toHaveBeenCalled();
  });
  it('continua a recuperar a fila fictícia na demonstração', () => {
    const queue = [{ key: 'demo', user: 'ficticio', input: { chat: 'demo' } }];
    const storage = { getItem: vi.fn(() => JSON.stringify(queue)), removeItem: vi.fn() };
    expect(readLegacyOutbox(true, () => storage)).toEqual(queue);
    expect(storage.getItem).toHaveBeenCalledWith(OUTBOX_KEY);
    expect(storage.removeItem).not.toHaveBeenCalled();
  });
  it.each(['null', '{json inválido'])('ignora dados de demonstração inválidos: %s', raw => {
    const storage = { getItem: vi.fn(() => raw), removeItem: vi.fn() };
    expect(readLegacyOutbox(true, () => storage)).toEqual([]);
  });
  it('não reintroduz dados se o próprio acesso ao armazenamento falhar', () => {
    expect(readLegacyOutbox(false, () => { throw Error('bloqueado'); })).toEqual([]);
  });
});
