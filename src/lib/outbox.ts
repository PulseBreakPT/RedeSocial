import {localState} from './workspaceStorage';
// Mensagens pendentes, associadas à sessão de origem. Em produção, o que fica sem rede guarda-se cifrado neste aparelho (outboxVault); a demo pode persistir dados fictícios.
import { DEMO, rpc } from '../api/backend';
import { queryClient, touch, type Failure } from '../api/queries';
import { ring } from './ring';
import { outbox, type Outgoing, type Waiting } from './outboxState';
import { registerOutboxReset, OUTBOX_KEY as KEY } from './outboxStorage';

export { outbox } from './outboxState';
export type { Outgoing, Waiting } from './outboxState';
const set = (fn: (l: Waiting[]) => Waiting[]) => { outbox.set(fn); try { if(DEMO)(import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(KEY,JSON.stringify(outbox.get())); } catch { /* só enquanto a página estiver aberta */ } };
let busy = false, user = '', generation = 0, reconnect = 0, opened = -1;
type Vault = typeof import('./outboxVault');
/** O cofre só chega quando faz falta. A demo e os navegadores sem armazenamento passam sem ele. */
const vault = async (fn: (v: Vault) => unknown) => { if (!DEMO && typeof indexedDB !== 'undefined') try { await fn(await import('./outboxVault')); } catch { /* fica só em memória */ } }, gone = new Set<string>(), kept = new Set<string>();
/** Só se guarda o que não seguiu logo: com rede, a maior parte nunca chega a tocar no disco. */
const keep = (w: Waiting, epoch = generation) => setTimeout(() => { if (epoch !== generation || gone.has(w.key)) return; kept.add(w.key); void vault((v) => epoch === generation && !gone.has(w.key) && v.put(w)); }, navigator.onLine ? 400 : 0);
const forget = (key: string) => { gone.add(key); if (kept.delete(key)) void vault((v) => v.drop([key])); };
/** Uma vez por sessão: volta a pôr na fila o que esta conta deixou por enviar. */
const restore = (me: string, epoch = opened = generation) => vault(async (v) => {
  const list = await v.load(me); if (epoch !== generation) return;
  const back = list.filter((w) => !gone.has(w.key) && !outbox.get().some((k) => k.key === w.key)); if (back.length) { back.forEach((w) => kept.add(w.key)); set((l) => [...back, ...l]); void flushOutbox(me); }
});
registerOutboxReset((starting) => {
  generation++; user = ''; busy = false;
  if (!DEMO) set(() => []); if (!starting) void vault((v) => v.wipe());
});
export async function flushOutbox(me = user) {
  user = me; if (!me) return; if (opened !== generation) void restore(me); if (busy) return; busy = true;
  const epoch = generation; let tried = false;
  try {
    while (epoch === generation) {
      const w = outbox.get().find(k => k.user === me && !k.error); if (!w) break;
      if (w.input.place) { set(l => l.filter(k => k.key !== w.key)); continue; }
      const attempted = reconnect; tried = true;
      try {
        const { id } = await rpc('sendMessage', { ...w.input, key:w.key, actor:w.user });
        forget(w.key); if (epoch !== generation) return;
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
  } finally { if (epoch === generation) { busy = false; /* Sem nada para enviar, não há conversas para refrescar. */ if (tried) touch('chats'); } }
}
export function sendLater(me: string, input: Outgoing) { if(input.place)throw new Error('Uma localização não pode ficar em fila de envio.');const w: Waiting = { key: crypto.randomUUID().replaceAll('-', '').slice(0, 20), user: me, at: Date.now(), input }; set((l) => [...l, w]); keep(w); ring('sent'); void flushOutbox(me); }
export const retry = (key: string) => { set((l) => l.map((k) => { if (k.key !== key) return k; const { error: _e, ...rest } = k; return rest; })); void flushOutbox(); };
export const discard = (key: string) => { forget(key); set((l) => l.filter((k) => k.key !== key)); };
if (typeof addEventListener !== 'undefined') addEventListener('online', () => { reconnect++; void flushOutbox(); });
