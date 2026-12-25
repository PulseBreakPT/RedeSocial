// Perguntas curtas. Quem pergunta espera pela resposta; quem as mostra é o AskHost, que chega depois da página.
import { useSyncExternalStore } from 'react';

interface Ask { title: string; text?: string; yes?: string; no?: string; danger?: boolean; /** Termina ou retira, mas sem apagar nada: fica vermelho e basta um toque. */ bad?: boolean; field?: { label: string; value?: string; max?: number; type?: string; long?: boolean; min?: number } }
export type Pending = Ask & { done: (v: string | false) => void; key: number };
let current: Pending | null = null; const listeners = new Set<() => void>(); const tell = () => listeners.forEach((l) => l());
export const ask = (a: Ask) => new Promise<string | false>((done) => { current?.done(false); current = { ...a, done, key: Date.now() }; tell(); });
export const usePending = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
export const answer = (a: Pending, v: string | false) => { if (current === a) { current = null; tell(); } a.done(v); };
