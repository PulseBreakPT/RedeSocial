import {localState,sessionState} from './workspaceStorage';
// Dados de formulários e pesquisas da sessão. Sem armazenamento persistente partilhado.
import { past, savedSearches } from './past';
import { clearCommandUsage } from './commandUsage';
import { clearDraftSession } from './sessionDrafts';
import { clearOutboxSession } from './outboxStorage';
import { clearScrollSpot } from './back';
// Rascunhos anónimos só servem para uma breve ida aos textos legais.
// Expiram por inatividade; a aba em edição continua a poder ser usada.
export const FORM_DRAFT_TTL = 15 * 60_000;
type Draft = { value: Record<string, unknown>; until: number; timer: ReturnType<typeof setTimeout> };
const formDrafts = new Map<string, Draft>();
const OLD = ['largo:registo', 'largo:denuncia', 'largo:pesquisas', 'largo:pesquisas-guardadas'];
const forget=(key:string)=>{const entry=formDrafts.get(key);if(entry)clearTimeout(entry.timer);formDrafts.delete(key);};
export const kept = {
  read: <T extends object>(key: string): Partial<T> => {
    const draft=formDrafts.get(key);if(!draft||draft.until<=Date.now()){forget(key);return {};}
    return JSON.parse(JSON.stringify(draft.value)) as Partial<T>;
  },
  write: (key: string, value: Record<string, unknown>) => {
    forget(key);const data=JSON.parse(JSON.stringify(value)) as Record<string,unknown>;
    if(!Object.values(data).some(v=>v!==undefined&&v!==null&&v!==''))return;
    const until=Date.now()+FORM_DRAFT_TTL, timer=setTimeout(()=>{if(formDrafts.get(key)?.until===until)forget(key);},FORM_DRAFT_TTL);
    formDrafts.set(key,{value:data,until,timer});
  },
  drop: (key: string) => { forget(key); try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).removeItem(`largo:${key}`); } catch { /* armazenamento indisponível */ } },
};
// Os dados legados eram globais, sem proprietário verificável; nunca os importar para outra conta.
export function clearPrivateBrowserState(preserveStartupScroll=false) {
  if(!preserveStartupScroll)clearScrollSpot();
  for(const key of formDrafts.keys())forget(key); past.write([]); savedSearches.write([]); clearCommandUsage(); clearDraftSession(); clearOutboxSession(preserveStartupScroll);
  for (const key of OLD) {
    try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).removeItem(key); } catch { /* armazenamento indisponível */ }
    try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).removeItem(key); } catch { /* armazenamento indisponível */ }
  }
}
