// Dar poder a alguém ou apagar a conta de outra pessoa pede duas pessoas da administração: uma propõe, outra confirma.
// Só se liga quando há mesmo outra pessoa que possa confirmar, para ninguém ficar trancado cá fora.
import { active, as, audit, changed, notify, type Ctx } from './ctx';
import { Fault } from './schema';
import { DAY, newId } from './text';

export interface Approval { id: string; by: string; op: string; input: string; what: string; target: string; at: number; until: number }
export interface Approvals { all(): Approval[]; put(a: Approval): void; del(id: string): void }
export const WAIT = 3 * DAY, PRE = 'duas:';
interface Box { all(): { id: string; value: string }[]; put(r: { id: string; value: string }): unknown; del(id: string): unknown }
/** Vive no cofre do servidor, ao lado das credenciais. */
export const approvalsIn = (kv: Box): Approvals => ({ all: () => kv.all().filter((r) => r.id.startsWith(PRE)).map((r) => JSON.parse(r.value) as Approval), put: (a) => { kv.put({ id: PRE + a.id, value: JSON.stringify(a) }); }, del: (id) => { kv.del(PRE + id); } });

/** Quem pode confirmar: administra, está ativo e tem a conta protegida. */
export const canConfirm = (x: Ctx, id: string) => { const u = x.db.users.get(id); return u?.role === 'admin' && active(x, u) && !u.memorial && (x.staffVerified !== true || !!x.env.access?.(id)?.two); };
/** Devolve «à espera» se faltar a segunda pessoa; nada, se a ação pode seguir já. */
export function second(x: Ctx, op: string, input: unknown, what: string, target: string, not: string[] = []): { waiting: true } | undefined {
  const box = x.env.approvals; if (!box || x.approvedBy) return;
  const others = x.db.users.all().filter((u) => u.id !== x.me && u.id !== target && !not.includes(u.id) && canConfirm(x, u.id)); if (!others.length) return;
  const kept = JSON.stringify(input); if (box.all().some((a) => a.until > x.now && a.op === op && a.target === target)) throw new Fault('Já há um pedido destes à espera de confirmação.', 'conflito');
  const id = newId('ap'); box.put({ id, by: x.me, op, input: kept, what, target, at: x.now, until: x.now + WAIT });
  audit(x, `Pediu confirmação: ${what}`, target);
  for (const u of others) notify(as(x, 'sistema'), u.id, 'moderacao', { href: '/administracao?ver=equipa', key: id, text: 'Há uma ação da equipa à espera da tua confirmação.' });
  changed(x, [x.me, ...others.map((u) => u.id)], 'mod'); return { waiting: true };
}
