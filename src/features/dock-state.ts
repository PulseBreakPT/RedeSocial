import { store } from '../lib/store';

// Até duas conversas abertas ao mesmo tempo, sem sair da página.
const open = store<string[]>([]);
export const openChat = (id: string) => open.set((l) => [id, ...l.filter((x) => x !== id)].slice(0, 2));
export const closeChat = (id: string) => open.set((l) => l.filter((x) => x !== id));
export const useOpenChats = open.use;
/** Em ecrãs pequenos a conversa abre em página inteira. */
export const docks = () => matchMedia('(min-width: 1001px)').matches;
