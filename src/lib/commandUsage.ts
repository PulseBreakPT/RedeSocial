import {localState,sessionState} from './workspaceStorage';
// Preferência transitória, não um histórico de utilização persistente no aparelho.
const scores = new Map<string, number>();
/** O que se deixou para depois, e até quando. */
const asleep = new Map<string, number>();
const OLD_KEY = 'largo:usos';
export function clearCommandUsage() {
  scores.clear(); asleep.clear();
  // O registo anterior não tinha proprietário verificável; não o importar.
  try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).removeItem(OLD_KEY); } catch { /* armazenamento indisponível */ }
  try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).removeItem(OLD_KEY); } catch { /* armazenamento indisponível */ }
}
export function used(id: string) {
  for (const [k,v] of scores) scores.set(k,Math.round(v*95)/100);
  scores.set(id,(scores.get(id)??0)+1);
}
export function commandScore(id:string){return scores.get(id)??0;}

export const rest = (id: string, until: number) => void asleep.set(id, until);
export const resting = (id: string, now = Date.now()) => (asleep.get(id) ?? 0) > now;
