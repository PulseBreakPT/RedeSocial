// A lista do que está por enviar. Vive à parte do resto da fila para a faixa do topo a poder mostrar logo no arranque.
import { DEMO, type In } from '../api/backend';
import { readLegacyOutbox } from './outboxStorage';
import { store } from './store';

export type Outgoing = Omit<In<'sendMessage'>, 'key'|'actor'>;
export interface Waiting { key: string; user: string; at: number; input: Outgoing; error?: string; /** Já chegou, com este nome. */ sent?: string }
export const outbox = store<Waiting[]>(readLegacyOutbox<Waiting>(DEMO).filter(w=>w&&typeof w.user==='string'&&typeof w.key==='string'&&w.input&&!w.input.place&&typeof w.input.chat==='string'));
