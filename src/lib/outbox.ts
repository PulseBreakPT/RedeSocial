// Mensagens por enviar. Ficam neste aparelho até chegarem ao servidor, por ordem, mesmo que se feche a página.
import type { In } from '../api/backend';
import { rpc } from '../api/backend';
import { queryClient, touch, type Failure } from '../api/queries';
import { sounds } from './audio';
import { store } from './store';

export type Outgoing = Omit<In<'sendMessage'>, 'key'>;
export interface Waiting { key: string; user: string; at: number; input: Outgoing; error?: string; /** Já chegou, com este nome. */ sent?: string }
const KEY = 'largo:porenviar';
const read = (): Waiting[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Waiting[]; } catch { return []; } };
export const outbox = store<Waiting[]>(read());
const set = (fn: (l: Waiting[]) => Waiting[]) => { outbox.set(fn); try { localStorage.setItem(KEY, JSON.stringify(outbox.get())); } catch { /* só enquanto a página estiver aberta */ } };
let busy = false, user = '';
export async function flushOutbox(me = user) {
  user = me; if (busy || !me) return; busy = true;
  try { for (;;) { const w = outbox.get().find((k) => k.user === me && !k.error); if (!w) break; try { const { id } = await rpc('sendMessage', { ...w.input, key: w.key }); set((l) => l.map((k) => (k.key === w.key ? { ...k, sent: id } : k))); await queryClient.invalidateQueries({ queryKey: ['chats'] }); set((l) => l.filter((k) => k.key !== w.key)); } catch (e) { const f = e as Failure; if (f.offline) break; set((l) => l.map((k) => (k.key === w.key ? { ...k, error: f.message } : k))); } } } finally { busy = false; touch('chats'); }
}
export function sendLater(me: string, input: Outgoing) { set((l) => [...l, { key: crypto.randomUUID().replaceAll('-', '').slice(0, 20), user: me, at: Date.now(), input }]); sounds.sent(); void flushOutbox(me); }
export const retry = (key: string) => { set((l) => l.map((k) => { if (k.key !== key) return k; const { error: _e, ...rest } = k; return rest; })); void flushOutbox(); };
export const discard = (key: string) => set((l) => l.filter((k) => k.key !== key));
if (typeof addEventListener !== 'undefined') addEventListener('online', () => void flushOutbox());
