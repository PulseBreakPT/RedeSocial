import type { Live, Room } from '../../core/types';
/** A sinalização tem de pertencer à sessão atual, mesmo quando o identificador coincide. */
export function signalFor(e:Live,room:string,peer:string){
 return e.t==='sinal'&&!!room&&e.room===room&&e.to===peer&&e.from!==peer;
}
/** Um identificador duplicado não identifica uma pessoa determinada. */
export function ownRoomSeat(room:Room,peer:string){
 const matches=room.members.filter(m=>m.peer===peer);
 return !room.ended&&matches.length===1&&room.mine?matches[0]:undefined;
}

export const ACCESS_POLL_MS=10_000;
export const ACCESS_MAX_AGE_MS=35_000;
export const accessExpired=(lastConfirmed:number,now:number)=>now-lastConfirmed>ACCESS_MAX_AGE_MS;
