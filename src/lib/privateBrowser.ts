// Dados de formulários e pesquisas da sessão. Sem armazenamento persistente partilhado.
import { past, savedSearches } from './past';
import { clearCommandUsage } from './commandUsage';
const formDrafts = new Map<string, Record<string, unknown>>();
const OLD = ['largo:registo', 'largo:denuncia', 'largo:pesquisas', 'largo:pesquisas-guardadas'];
export const kept = {
  read: <T extends object>(key: string): Partial<T> => (formDrafts.get(key) ?? {}) as Partial<T>,
  write: (key: string, value: Record<string, unknown>) => { formDrafts.set(key, JSON.parse(JSON.stringify(value))); },
  drop: (key: string) => { formDrafts.delete(key); try { sessionStorage.removeItem(`largo:${key}`); } catch { /* armazenamento indisponível */ } },
};
// Os dados legados eram globais, sem proprietário verificável; nunca os importar para outra conta.
export function clearPrivateBrowserState() {
  formDrafts.clear(); past.write([]); savedSearches.write([]); clearCommandUsage();
  for (const key of OLD) {
    try { localStorage.removeItem(key); } catch { /* armazenamento indisponível */ }
    try { sessionStorage.removeItem(key); } catch { /* armazenamento indisponível */ }
  }
}
