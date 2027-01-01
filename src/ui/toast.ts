import { useSyncExternalStore } from 'react';
import type { Face } from '../../core/types';
import { t } from '../lib/i18n';

export interface Note { text: string; key: number; ms: number; action?: { label: string; run: () => void }; to?: string; /** De quem veio: o aviso mostra a cara e fica no topo. */ who?: Face }
let notes: Note[] = [];
const listeners = new Set<() => void>(), set = (n: Note[]) => { notes = n; listeners.forEach((l) => l()); };

/** Ficam no máximo três avisos, os mais antigos por trás. O mesmo texto não se repete na pilha. */
export function toast(text: string, o: { long?: boolean; action?: Note['action']; to?: string; raw?: boolean; who?: Face | undefined } = {}) {
  const note: Note = { text: o.raw ? text : t(text), key: Date.now() + Math.random(), ms: o.long ? 14_000 : o.action || o.to ? 6000 : 3600, ...(o.action && { action: o.action }), ...(o.to && { to: o.to }), ...(o.who && { who: o.who }) };
  setTimeout(() => clearToast(note.key), note.ms); set([...notes.filter((n) => n.text !== note.text), note].slice(-3));
}
export function clearToast(key?: number) { if (key === undefined ? notes.length : notes.some((n) => n.key === key)) set(key === undefined ? [] : notes.filter((n) => n.key !== key)); }
export const lastToast = () => notes.at(-1);
export const useToasts = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => notes);
export const useToast = () => useToasts().at(-1);
