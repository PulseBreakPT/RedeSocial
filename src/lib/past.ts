// Pesquisas recentes e guardadas, apenas em memória durante a sessão do separador.
import { seeksHelp } from '../../core/palavras';
import { registerPastReset } from './pastReset';
const permitted = (q: unknown): q is string => typeof q === 'string' && q.trim().length > 2 && !seeksHelp(q);
function list(max: number) {
  let values: string[] = [];
  const read = () => [...values];
  const write = (items: string[]) => { values = [...new Set(items.filter(permitted))].slice(0, max); return read(); };
  return { read, write, add: (q: string) => permitted(q) ? write([q, ...values.filter(x => x !== q)]) : read() };
}
export const past = list(8);
export const savedSearches = list(20);
registerPastReset(() => { past.write([]); savedSearches.write([]); });
