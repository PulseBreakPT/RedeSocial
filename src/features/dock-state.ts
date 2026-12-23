import { useSyncExternalStore } from 'react';

// Até duas conversas abertas ao mesmo tempo, sem sair da página.
let open: string[] = [];
const listeners = new Set<() => void>();
const set = (next: string[]) => { open = next; listeners.forEach((l) => l()); };
export const openChat = (id: string) => set([id, ...open.filter((x) => x !== id)].slice(0, 2));
export const closeChat = (id: string) => set(open.filter((x) => x !== id));
export const useOpenChats = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => open);
/** Em ecrãs pequenos a conversa abre em página inteira. */
export const docks = () => matchMedia('(min-width: 1001px)').matches;
