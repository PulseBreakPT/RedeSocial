// Pesquisas recentes e guardadas, apenas em memória durante a sessão do separador.
import { seeksHelp } from '../../core/palavras';
import { pastMemory } from './pastMemory';
const permitted = (q: unknown): q is string => typeof q === 'string' && q.trim().length > 2 && !seeksHelp(q);
function list(kind: keyof typeof pastMemory, max: number) {
  const read = () => [...pastMemory[kind]];
  const write = (items: string[]) => { pastMemory[kind] = [...new Set(items.filter(permitted))].slice(0, max); return read(); };
  return { read, write, add: (q: string) => permitted(q) ? write([q, ...read().filter(x => x !== q)]) : read() };
}
export const past = list('recent', 8);
export const savedSearches = list('saved', 20);
