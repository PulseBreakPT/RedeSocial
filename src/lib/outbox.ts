// Mensagens pendentes: em produção, apenas na memória da página e associadas à sessão de origem. A demo pode persistir dados fictícios.
import type { In } from '../api/backend';
import { DEMO, rpc } from '../api/backend';
import { queryClient, touch, type Failure } from '../api/queries';
import { ring } from './ring';
import { store } from './store';

export type Outgoing = Omit<In<'sendMessage'>, 'key'|'actor'>;
export interface Waiting { key: string; user: string; at: number; input: Outgoing; error?: string; /** Já chegou, com este nome. */ sent?: string }
const KEY = 'largo:porenviar';
const read=():Waiting[]=>{try{const raw=JSON.parse(localStorage.getItem(KEY)??'[]') as Waiting[];if(!Array.isArray(raw))return [];if(!DEMO)localStorage.removeItem(KEY);return raw.filter(w=>w&&typeof w.user==='string'&&typeof w.key==='string'&&w.input&&!w.input.place&&typeof w.input.chat==='string');}catch{return [];}};
export const outbox = store<Waiting[]>(read());
const set = (fn: (l: Waiting[]) => Waiting[]) => { outbox.set(fn); try { if(DEMO)localStorage.setItem(KEY,JSON.stringify(outbox.get())); } catch { /* só enquanto a página estiver aberta */ } };
let busy = false, user = '';
export async function flushOutbox(me = user) {
  user = me; if (busy || !me) return; busy = true;
  try { for (;;) { const w = outbox.get().find((k) => k.user === me && !k.error); if (!w) break; if(w.input.place){set(l=>l.filter(k=>k.key!==w.key));continue;} try { const { id } = await rpc('sendMessage', { ...w.input, key:w.key, actor:w.user }); set((l) => l.map((k) => (k.key === w.key ? { ...k, sent: id } : k))); await queryClient.invalidateQueries({ queryKey: ['chats'] }); set((l) => l.filter((k) => k.key !== w.key)); } catch (e) { const f = e as Failure; if (f.offline) break; set((l) => l.map((k) => (k.key === w.key ? { ...k, error: f.message } : k))); } } } finally { busy = false; touch('chats'); }
}
export function sendLater(me: string, input: Outgoing) { if(input.place)throw new Error('Uma localização não pode ficar em fila de envio.');set((l) => [...l, { key: crypto.randomUUID().replaceAll('-', '').slice(0, 20), user: me, at: Date.now(), input }]); ring('sent'); void flushOutbox(me); }
export const retry = (key: string) => { set((l) => l.map((k) => { if (k.key !== key) return k; const { error: _e, ...rest } = k; return rest; })); void flushOutbox(); };
export const discard = (key: string) => set((l) => l.filter((k) => k.key !== key));
if (typeof addEventListener !== 'undefined') addEventListener('online', () => void flushOutbox());
