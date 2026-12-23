import { useSyncExternalStore } from 'react';

export type ComposerStart = 'texto' | 'foto' | 'sondagem';
interface State { groupId?: string; start: ComposerStart }
let state: State | null = null;
const listeners = new Set<() => void>();
const set = (s: State | null) => { state = s; listeners.forEach((l) => l()); };

export const openComposer = (start: ComposerStart = 'texto', groupId?: string) => set({ start, groupId });
export const closeComposer = () => set(null);
export const useComposer = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
