import { useSyncExternalStore } from 'react';
import { t } from '../lib/i18n';

export interface Note { text: string; key: number; action?: { label: string; run: () => void }; to?: string }
let current: Note | null = null, timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>(), tell = () => listeners.forEach((l) => l());

export function toast(text: string, o: { long?: boolean; action?: Note['action']; to?: string } = {}) {
  current = { text: t(text), key: Date.now() + Math.random(), ...(o.action && { action: o.action }), ...(o.to && { to: o.to }) };
  clearTimeout(timer);
  timer = setTimeout(clearToast, o.long ? 14_000 : o.action || o.to ? 6000 : 3600);
  tell();
}
export function clearToast() { current = null; tell(); }
export const useToast = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
