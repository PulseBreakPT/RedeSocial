import {localState,sessionState} from './workspaceStorage';
// Preferência transitória, não um histórico de utilização persistente no aparelho.
const scores = new Map<string, number>();
const OLD_KEY = 'largo:usos';
export function clearCommandUsage() {
  scores.clear();
  // O registo anterior não tinha proprietário verificável; não o importar.
  try { localState().removeItem(OLD_KEY); } catch { /* armazenamento indisponível */ }
  try { sessionState().removeItem(OLD_KEY); } catch { /* armazenamento indisponível */ }
}
export function used(id: string) {
  for (const [k,v] of scores) scores.set(k,Math.round(v*95)/100);
  scores.set(id,(scores.get(id)??0)+1);
}
export function commandScore(id:string){return scores.get(id)??0;}
