import {localState} from './workspaceStorage';
// Nunca reimportar mensagens privadas legadas em produção: apagar sem ler.
export const OUTBOX_KEY = 'largo:porenviar';
export function readLegacyOutbox<T>(demo: boolean, getStorage: () => Pick<Storage, 'getItem' | 'removeItem'> = () => (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage)): T[] {
  try {
    const storage = getStorage();
    if (!demo) {
      storage.removeItem(OUTBOX_KEY);
      return [];
    }
    const raw: unknown = JSON.parse(storage.getItem(OUTBOX_KEY) ?? '[]');
    return Array.isArray(raw) ? raw as T[] : [];
  } catch {
    // Com armazenamento bloqueado não há recuperação de mensagens antigas.
    return [];
  }
}

// Independent session boundary; avoids a dependency on the backend in privateBrowser.
let resetQueue: ((starting: boolean) => void) | undefined;
export function registerOutboxReset(reset: (starting: boolean) => void) { resetQueue = reset; }
/** `starting`: a app acaba de abrir e ainda não há sessão nenhuma para limpar; o que ficou por enviar espera pela conta certa. */
export function clearOutboxSession(starting = false) { resetQueue?.(starting); }
