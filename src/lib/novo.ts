// Quem acabou de chegar vê primeiro o essencial. O resto está a um toque, em «Mais», e abre-se para sempre quando se usa.
import { useGet } from '../api/queries';
import { useHabit } from './view';

const NONE = { skip: [] };
/** Enquanto houver primeiros passos por dar. */
export const useNew = () => !!useGet('getStart', NONE).data;
/** [mostra tudo, abre ou fecha]. Quem já se orienta vê sempre tudo. */
export function useAll(): [boolean, (() => void) | undefined] {
  const fresh = useNew(), [open, set] = useHabit('menu-todo', 'nao', ['nao', 'sim']);
  return [!fresh || open === 'sim', fresh ? () => set(open === 'sim' ? 'nao' : 'sim') : undefined];
}
