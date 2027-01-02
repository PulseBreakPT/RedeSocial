// Uma chamada sem conta: pergunta ao servidor de vez em quando, e o som e a imagem vão de pessoa a pessoa como nas outras.
import { rtcConfig } from './ice';
import type { Pulse } from '../../core/visita';
import { auth } from '../api/backend';
import { camera } from './media';
import { perViewer } from './sense';
import { store } from './store';
import { localState } from './workspaceStorage';

/** A chave de cada ligação fica só neste navegador: é ela que diz que sou a mesma pessoa quando volto. */
const box = () => (import.meta.env.VITE_REVIEW_PREFIX === '1' ? localState() : localStorage), at = (token: string) => `lusorae:visita:${token}`;
const fresh = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replaceAll('+', '-').replaceAll('/', '_');
export interface Pass { key: string; name: string }
export function passOf(token: string): Pass { try { const p = JSON.parse(box().getItem(at(token)) ?? '') as Pass; if (/^[\w-]{32}$/.test(p.key)) return { key: p.key, name: String(p.name ?? '') }; } catch { /* ainda não há */ } return { key: fresh(), name: '' }; }
export const keepPass = (token: string, p: Pass) => { try { box().setItem(at(token), JSON.stringify(p)); } catch { /* fica só por agora */ } };

type Data = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
interface Link { pc: RTCPeerConnection; making: boolean; ignore: boolean; streams: Map<string, MediaStream>; inbox: Promise<unknown>; senders: Map<string, RTCRtpSender> }
export interface VisitRoom { state: Pulse['state'] | 'a-entrar' | 'acabou'; peer: string; cam?: MediaStream; mic: boolean; video: boolean; members: NonNullable<Pulse['members']>; seen: Record<string, { streams: MediaStream[]; state: RTCPeerConnectionState }>; offline: boolean; error?: string }
export const visitRoom = store<VisitRoom | null>(null);

let stop: (() => void) | undefined;
export const quitVisit = () => { stop?.(); };
export async function enterVisit(token: string, pass: Pass, want: { mic: boolean; cam: boolean }) {
  stop?.(); const peer = crypto.randomUUID(), links = new Map<string, Link>(), queue: { n: number; to: string; data: Data }[] = []; let sent = 0, ack = 0, live = true, was = false, busy = false, misses = 0, timer: ReturnType<typeof setTimeout> | undefined, ice: RTCIceServer[] = [], cam: MediaStream | undefined;
  const set = (x: Partial<VisitRoom>) => { if (live) visitRoom.set((s) => s && { ...s, ...x }); }, now = () => visitRoom.get()!;
  visitRoom.set({ state: 'a-entrar', peer, mic: false, video: false, members: [], seen: {}, offline: false });
  if (want.mic || want.cam) try { cam = await camera({ audio: want.mic && { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: want.cam && { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } }); } catch (e) { if (want.cam && want.mic) try { cam = await camera({ audio: true }); } catch { /* entra só a ouvir */ } if (!cam) set({ error: (e as Error).message }); }
  const say = (to: string, data: Data) => { queue.push({ n: ++sent, to, data }); soon(150); }, draw = () => set({ seen: Object.fromEntries([...links].map(([k, l]) => [k, { streams: [...l.streams.values()], state: l.pc.connectionState }])) });
  const give = (l: Link) => { const all = new Set(cam?.getTracks()); for (const [id, s] of l.senders) if (![...all].some((k) => k.id === id)) { try { l.pc.removeTrack(s); } catch { /* já fechada */ } l.senders.delete(id); } for (const k of all) if (!l.senders.has(k.id)) l.senders.set(k.id, l.pc.addTrack(k, cam!)); };
  const ease = (l: Link) => { const cap = perViewer(links.size); for (const s of l.senders.values()) { const p = s.getParameters(), e = p.encodings?.[0]; if (!e) continue; if (s.track?.kind === 'video') { e.maxBitrate = cap.video; e.scaleResolutionDownBy = cap.scale; } else e.maxBitrate = cap.audio; void s.setParameters(p).catch(() => {}); } };
  const connect = (to: string) => {
    const pc = new RTCPeerConnection(rtcConfig(ice)), l: Link = { pc, making: false, ignore: false, streams: new Map(), inbox: Promise.resolve(), senders: new Map() }; links.set(to, l);
    pc.onnegotiationneeded = async () => { try { l.making = true; await pc.setLocalDescription(); say(to, { description: pc.localDescription!.toJSON() }); } catch { /* fechou-se entretanto */ } finally { l.making = false; } };
    pc.onicecandidate = (e) => { if (e.candidate) say(to, { candidate: e.candidate.toJSON() }); };
    pc.ontrack = (e) => { const x = e.streams[0]; if (!x) return; l.streams.set(x.id, x); x.onremovetrack = () => { if (!x.getTracks().length) l.streams.delete(x.id); draw(); }; draw(); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') pc.restartIce(); if (pc.connectionState === 'connected') ease(l); draw(); };
    give(l); if (!l.senders.size) pc.addTransceiver('audio', { direction: 'recvonly' }); return l;
  };
  const receive = (from: string, data: Data) => {
    const l = links.get(from); if (!l) return; const { pc } = l;
    l.inbox = l.inbox.then(async () => {
      if (data.description) { const clash = data.description.type === 'offer' && (l.making || pc.signalingState !== 'stable'); l.ignore = peer >= from && clash; if (l.ignore) return; await pc.setRemoteDescription(data.description); if (data.description.type === 'offer') { await pc.setLocalDescription(); say(from, { description: pc.localDescription!.toJSON() }); } }
      else if (data.candidate) try { await pc.addIceCandidate(data.candidate); } catch (e) { if (!l.ignore) throw e; }
    }).catch(() => {});
  };
  const sync = (members: VisitRoom['members']) => { const due = new Set(members.filter((m) => !m.peer.startsWith('demo-')).map((m) => m.peer)); for (const [k, l] of links) if (!due.has(k)) { l.pc.close(); links.delete(k); } for (const k of due) if (!links.has(k)) connect(k); };
  const drop = () => { links.forEach((l) => l.pc.close()); links.clear(); };
  const end = (state: 'acabou' | 'recusada') => { drop(); cam?.getTracks().forEach((k) => k.stop()); set({ state, members: [], seen: {} }); clearTimeout(timer); live = false; removeEventListener('pagehide', bye); stop = undefined; };
  function soon(ms: number) { if (!live || busy) return; clearTimeout(timer); timer = setTimeout(() => void beat(), ms); }
  async function beat() {
    if (!live || busy) return; busy = true; clearTimeout(timer); const s = now(), batch = queue.slice(0, 60); let wait = 4000;
    try {
      const r = await auth('visitPulse', { token, key: pass.key, name: pass.name, adult: true, peer, mic: s.mic, cam: s.video, ack, send: batch }); if (!live) return; misses = 0;
      if (was && (r.state === 'ninguem' || r.state === 'recusada')) return end(r.state === 'recusada' ? 'recusada' : 'acabou'); if (r.state === 'recusada') return end('recusada');
      // Depois de uma falha longa volta-se à porta: as ligações antigas já não servem.
      if (r.state !== 'dentro') drop(); else { was = true; ice = (r as { ice?: RTCIceServer[] }).ice ?? ice; links.forEach((l) => { if (l.pc.connectionState !== 'closed') l.pc.setConfiguration({ ...l.pc.getConfiguration(), iceServers: ice }); }); const done = r.ack ?? 0; while (queue[0] && queue[0].n <= done) queue.shift(); sync(r.members!); for (const g of r.got ?? []) if (g.n > ack) { ack = g.n; receive(g.from, g.data as Data); } }
      set({ state: r.state, members: r.members ?? [], offline: false }); if (r.state === 'dentro') draw();
      const open = [...links.values()].some((l) => l.pc.connectionState !== 'connected'); wait = r.state === 'dentro' ? (queue.length ? 200 : open ? 1200 : 3000) : 3500;
    } catch (e) { const gone = e as Error & { code?: string; offline?: boolean }; if (gone.code === 'nada') return end('acabou'); if (gone.code === 'proibido' || gone.code === 'invalido') { set({ error: gone.message }); return end('acabou'); } misses++; set({ offline: true }); wait = Math.min(10_000, 1500 * misses); }
    finally { busy = false; if (live) soon(wait); }
  }
  const bye = () => { void auth('visitLeave', { token, key: pass.key }).catch(() => {}); };
  if (!live) return; addEventListener('pagehide', bye);
  stop = () => { bye(); drop(); cam?.getTracks().forEach((k) => k.stop()); clearTimeout(timer); live = false; removeEventListener('pagehide', bye); stop = undefined; visitRoom.set(null); };
  set({ ...(cam && { cam }), mic: !!cam?.getAudioTracks().length, video: !!cam?.getVideoTracks().length }); void beat();
  turn = async (kind, on) => {
    const k = kind === 'mic' ? 'audio' : 'video', old = cam?.getTracks().find((x) => x.kind === k); if (kind === 'mic' && old) { old.enabled = on; set({ mic: on }); return soon(0); } if (old) { old.stop(); cam!.removeTrack(old); }
    if (on) try { const got = (await camera(kind === 'mic' ? { audio: true } : { video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } })).getTracks()[0]!; if (!live) return got.stop(); cam ??= new MediaStream(); cam.addTrack(got); } catch (e) { set({ error: (e as Error).message }); on = false; }
    set({ ...(cam && { cam: new MediaStream(cam.getTracks()) }), ...(kind === 'mic' ? { mic: on } : { video: on }) }); links.forEach(give); soon(0);
  };
}
/** Liga e desliga o microfone e a câmara a meio da chamada. */
export let turn: (kind: 'mic' | 'cam', on: boolean) => Promise<void> = async () => {};
