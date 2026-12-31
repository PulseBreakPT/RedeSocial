// Em que ponto está a ligação, dito como se diz a uma pessoa: a chamar, a ligar, fraquinha, a voltar.
import { useEffect, useRef, useState } from 'react';
import type { Room } from '../../../core/types';
import { diagnose, type Session } from '../../lib/rtc';
import { pollConnection } from '../connection-diagnostics';

type Member = Room['members'][number];
export type Phase = 'chamar' | 'ligar' | 'boa' | 'fraca' | 'voltar' | 'voltaste' | 'sem-rede';
export interface Signs { /** Quantas pessoas estão na sala, além de mim. */ others: number; /** Com quantas devia haver ligação. */ due: number; /** O estado de cada ligação de verdade. */ states: RTCPeerConnectionState[]; /** Já nos ouvimos nesta chamada. */ met: boolean; weak: boolean; online: boolean; /** Há quantos milésimos voltou, se tinha caído. */ back?: number | undefined }
const WELCOME = 3500;
/** Com várias pessoas, só conta como caída quando nenhuma ligação está de pé: a falha de uma vê-se na cara dela. */
export function phase({ others, due, states, met, weak, online, back }: Signs): Phase {
  if (!online) return 'sem-rede'; if (!others) return 'chamar';
  if (due && !states.includes('connected')) return met ? 'voltar' : 'ligar';
  if (back !== undefined && back < WELCOME) return 'voltaste'; return weak ? 'fraca' : 'boa';
}
type Net = Awaited<ReturnType<typeof diagnose>>;
/** Acima disto já se nota na conversa. O mesmo limite que a janela da ligação usa. */
export const shaky = (n: { rtt?: number; lost?: number }) => (n.rtt ?? 0) > 400 || (n.lost ?? 0) > 5;
/** As contas da demonstração não têm imagem nem som; quem só ouve não se liga a quem só ouve. */
export const dueLinks = (list: Member[], peer: string) => { const quiet = list.find((m) => m.peer === peer)?.role === 'ouvinte'; return list.filter((m) => m.peer !== peer && !m.peer.startsWith('demo-') && !(quiet && m.role === 'ouvinte')).length; };
export function usePhase(now: Session | null, room: Room | undefined): { phase: Phase; /** Com quem é que está fraca. */ weak: Set<string> } {
  const [net, setNet] = useState<Net>([]), [online, setOnline] = useState(() => navigator.onLine), [, tick] = useState(0), met = useRef(false), fell = useRef(false), back = useRef<number>(undefined);
  const list = now && room?.id === now.room ? room.members : [], others = now ? list.filter((m) => m.peer !== now.peer).length : 0, due = now ? dueLinks(list, now.peer) : 0, states = Object.values(now?.remotes ?? {}).map((r) => r.state), up = states.includes('connected');
  useEffect(() => { const on = () => setOnline(navigator.onLine); addEventListener('online', on); addEventListener('offline', on); return () => { removeEventListener('online', on); removeEventListener('offline', on); }; }, []);
  useEffect(() => { met.current = fell.current = false; back.current = undefined; setNet([]); if (!now) return; return pollConnection(diagnose, (v) => setNet(v ?? [])); }, [now?.room, now?.openedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const down = !online || (met.current && due > 0 && !up);
  if (up) met.current = true; if (down) fell.current = true; else if (fell.current) { fell.current = false; back.current = Date.now(); }
  useEffect(() => { if (back.current === undefined) return; const k = setTimeout(() => tick((n) => n + 1), WELCOME + 50); return () => clearTimeout(k); }, [down]);
  const bad = net.filter(shaky), weak = new Set(bad.map((n) => n.peer));
  return { phase: phase({ others, due, states, met: met.current, weak: bad.length > 0, online, back: back.current === undefined ? undefined : Date.now() - back.current }), weak };
}
