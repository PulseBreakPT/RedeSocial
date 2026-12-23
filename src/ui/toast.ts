import { useSyncExternalStore } from 'react';

let current: { text: string; key: number } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export function toast(text: string) {
  current = { text, key: Date.now() };
  clearTimeout(timer);
  timer = setTimeout(() => { current = null; tell(); }, 3600);
  tell();
}
export const useToast = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
