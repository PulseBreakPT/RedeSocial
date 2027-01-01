// Quem entra numa chamada sem conta: só existe enquanto está na chamada. Não há ficha, perfil nem histórico.
import type { Ctx } from './ctx';
import type * as T from './types';

/** Sem dar sinal durante este tempo, considera-se que saiu. */
export const GONE = 30_000;
interface Box { seen: number; /** O último recado que lhe guardámos. */ n: number; /** O último que recebemos dele. */ got: number; items: { n: number; from: string; data: unknown }[] }
// Os recados da ligação vivem só na memória: repeti-los depois de reiniciar não servia para nada.
const boxes = new WeakMap<object, Map<string, Box>>();
export function boxOf(x: Ctx, room: string, guest: string): Box {
  let all = boxes.get(x.db); if (!all) boxes.set(x.db, all = new Map()); const key = `${room}:${guest}`; let b = all.get(key); if (!b) all.set(key, b = { seen: x.now, n: 0, got: 0, items: [] }); return b;
}
export const closeBox = (x: Ctx, room: string, guest: string) => { boxes.get(x.db)?.delete(`${room}:${guest}`); };
export const fresh = (x: Ctx, r: T.RoomRow) => (r.guests ?? []).filter((g) => boxOf(x, r.id, g.id).seen > x.now - GONE);
export const guestsIn = (x: Ctx, r: T.RoomRow) => fresh(x, r).filter((g) => g.state === 'dentro');
/** Deixa um recado a quem não tem ligação permanente ao servidor: vem buscá-lo no pedido seguinte. */
export function leave(x: Ctx, r: T.RoomRow, to: T.GuestRow, from: string, data: unknown) { const b = boxOf(x, r.id, to.id); b.items.push({ n: ++b.n, from, data }); if (b.items.length > 200) b.items.splice(0, b.items.length - 200); }
/** No ecrã da chamada aparece ao lado dos outros, sem perfil para abrir. */
export const guestFace = (g: T.GuestRow): T.Person => ({ id: `visita:${g.id}`, handle: '', name: g.name, tone: g.id.charCodeAt(0) % 6, online: true, verified: false, bio: '', friendship: 'nenhum', following: false, followsMe: false, close: false });
