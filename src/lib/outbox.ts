import {localState} from './workspaceStorage';
// Mensagens pendentes: em produção, apenas na memória da página e associadas à sessão de origem. A demo pode persistir dados fictícios.
import type { In } from '../api/backend';
import { DEMO, rpc } from '../api/backend';
import { queryClient, touch, type Failure } from '../api/queries';
import { ring } from './ring';
import { store } from './store';
import { readLegacyOutbox, registerOutboxReset, OUTBOX_KEY as KEY } from './outboxStorage';

export type Outgoing = Omit<In<'sendMessage'>, 'key'|'actor'>;
export interface Waiting { key: string; user: string; at: number; input: Outgoing; error?: string; /** Já chegou, com este nome. */ sent?: string }
export const outbox = store<Waiting[]>(readLegacyOutbox<Waiting>(DEMO).filter(w=>w&&typeof w.user==='string'&&typeof w.key==='string'&&w.input&&!w.input.place&&typeof w.input.chat==='string'));
const set = (fn: (l: Waiting[]) => Waiting[]) => { outbox.set(fn); try { if(DEMO)(import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(KEY,JSON.stringify(outbox.get())); } catch { /* só enquanto a página estiver aberta */ } };
let busy = false, user = '', generation = 0, reconnect = 0;
registerOutboxReset(() => {
  generation++; user = ''; busy = false;
  if (!DEMO) set(() => []);
});
export async function flushOutbox(me = user) {
  user = me; if (busy || !me) return; busy = true;
  const epoch = generation;
  try {
    while (epoch === generation) {
      const w = outbox.get().find(k => k.user === me && !k.error); if (!w) break;
      if (w.input.place) { set(l => l.filter(k => k.key !== w.key)); continue; }
      const attempted = reconnect;
      try {
        const { id } = await rpc('sendMessage', { ...w.input, key:w.key, actor:w.user });
        if (epoch !== generation) return;
        set(l => l.map(k => k.key === w.key ? { ...k, sent: id } : k));
        await queryClient.invalidateQueries({ queryKey: ['chats'] });
        if (epoch !== generation) return;
        set(l => l.filter(k => k.key !== w.key));
      } catch (e) {
        if (epoch !== generation) return;
        const f = e as Failure; if (f.offline) { if (attempted !== reconnect) continue; break; }
        set(l => l.map(k => k.key === w.key ? { ...k, error: f.message } : k));
      }
    }
  } finally { if (epoch === generation) { busy = false; touch('chats'); } }
}
export function sendLater(me: string, input: Outgoing) { if(input.place)throw new Error('Uma localização não pode ficar em fila de envio.');set((l) => [...l, { key: crypto.randomUUID().replaceAll('-', '').slice(0, 20), user: me, at: Date.now(), input }]); ring('sent'); void flushOutbox(me); }
export const retry = (key: string) => { set((l) => l.map((k) => { if (k.key !== key) return k; const { error: _e, ...rest } = k; return rest; })); void flushOutbox(); };
export const discard = (key: string) => set((l) => l.filter((k) => k.key !== key));
if (typeof addEventListener !== 'undefined') addEventListener('online', () => { reconnect++; void flushOutbox(); });
