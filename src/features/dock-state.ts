import { store } from '../lib/store';

// Até duas conversas abertas ao mesmo tempo, sem sair da página.
const open = store<string[]>([]);
/** As que estão recolhidas na barra. Abrir uma conversa volta sempre a estendê-la. */
export const folded = store<string[]>([]);
export const openChat = (id: string) => { folded.set((l) => l.filter((x) => x !== id)); open.set((l) => [id, ...l.filter((x) => x !== id)].slice(0, 2)); };
export const closeChat = (id: string) => open.set((l) => l.filter((x) => x !== id));
export const useOpenChats = open.use;
/** Em ecrãs pequenos a conversa abre em página inteira. */
export const docks = () => matchMedia('(min-width: 1001px)').matches;
