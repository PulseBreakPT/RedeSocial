// Som e imagem de pessoa a pessoa (WebRTC). O servidor só passa os recados para se encontrarem.
import type { Room } from '../../core/types';
import { rpc } from '../api/backend';
import { authQuery, queryClient, touch } from '../api/queries';
import { joined, type Wish } from '../features/call-state';
import { onLive } from '../layout/live';
import { ask } from '../ui/ask';
import { toast } from '../ui/toast';
import { sounds } from './audio';
import { t } from './i18n';
import { camera, record, send, use } from './media';
import { perViewer } from './sense';
import { store } from './store';

export interface Remote { cam?: MediaStream; screen?: MediaStream; state: RTCPeerConnectionState }
export interface Session { room: string; kind: Room['kind']; peer: string; cam?: MediaStream; screen?: MediaStream; mic: boolean; video: boolean; remotes: Record<string, Remote>; recording: boolean; quality: 'boa' | 'fraca' }
export const session = store<Session | null>(null);
type Data = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit; screen?: string | null };
interface Link { pc: RTCPeerConnection; making: boolean; ignore: boolean; polite: boolean; screenId?: string | null; streams: Map<string, MediaStream>; out: Promise<unknown>; inbox: Promise<unknown>; senders: Map<string, RTCRtpSender> }
/** O material escolhido neste dispositivo. Vazio: o do sistema. */
export interface Gear { mic: string; cam: string; out: string; noise: boolean; blur: boolean }
const GEAR = 'largo:chamadas', plain: Gear = { mic: '', cam: '', out: '', noise: true, blur: false };
export const gear = store<Gear>((() => { try { return { ...plain, ...JSON.parse(localStorage.getItem(GEAR) ?? '{}') as Partial<Gear> }; } catch { return plain; } })());
const hear = () => ({ echoCancellation: true, noiseSuppression: gear.get().noise, autoGainControl: true, ...(gear.get().mic && { deviceId: { ideal: gear.get().mic } }) });
const links = new Map<string, Link>(); let stopListening: (() => void) | undefined, tape: { stop: () => Promise<File>; ctx: AudioContext; mix: MediaStreamAudioDestinationNode; heard: Set<string> } | undefined, starting = false;
const patch = (x: Partial<Session>) => session.set((s) => s && { ...s, ...x });
const now = () => session.get();

function tell(l: Link, to: string, data: Data) { const s = now(); if (!s) return; const id = s.room; l.out = l.out.then(() => rpc('signal', { id, to, data })).catch(() => {}); }
function show(peer: string, l: Link) {
  const all = [...l.streams.values()], screen = all.find((x) => x.id === l.screenId), cam = all.find((x) => x.id !== l.screenId);
  session.set((s) => s && { ...s, remotes: { ...s.remotes, [peer]: { state: l.pc.connectionState, ...(cam && { cam }), ...(screen && { screen }) } } }); if (tape) for (const x of all) mixIn(x);
}
function connect(peer: string): Link {
  const s = now()!, ice = queryClient.getQueryData(authQuery.queryKey)?.methods.ice ?? [], pc = new RTCPeerConnection({ iceServers: ice }), l: Link = { pc, making: false, ignore: false, polite: s.peer < peer, streams: new Map(), out: Promise.resolve(), inbox: Promise.resolve(), senders: new Map() }; links.set(peer, l);
  pc.onnegotiationneeded = async () => { try { l.making = true; await pc.setLocalDescription(); tell(l, peer, { description: pc.localDescription!, screen: now()?.screen?.id ?? null }); } catch { /* a ligação fechou-se entretanto */ } finally { l.making = false; } };
  pc.onicecandidate = (e) => { if (e.candidate) tell(l, peer, { candidate: e.candidate.toJSON() }); };
  pc.ontrack = (e) => { const x = e.streams[0]; if (!x) return; l.streams.set(x.id, x); x.onremovetrack = () => { if (!x.getTracks().length) l.streams.delete(x.id); show(peer, l); }; show(peer, l); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') pc.restartIce(); if (pc.connectionState === 'connected') share(l); if (links.get(peer) === l) show(peer, l); };
  give(l); if (![...l.senders].length) pc.addTransceiver('audio', { direction: 'recvonly' }); return l;
}
/** Põe na ligação o que estou a mostrar agora e tira o que deixei de mostrar. */
function give(l: Link) {
  const s = now(); if (!s) return; const want = new Map<string, [MediaStreamTrack, MediaStream]>(); for (const x of [s.cam, s.screen]) x?.getTracks().forEach((k) => want.set(k.id, [k, x]));
  for (const [id, sender] of l.senders) if (!want.has(id)) { try { l.pc.removeTrack(sender); } catch { /* já fechada */ } l.senders.delete(id); }
  for (const [id, [k, x]] of want) if (!l.senders.has(id)) l.senders.set(id, l.pc.addTrack(k, x));
}
let told = false, shared = 0;
/** Reparte o que se envia pelas pessoas que estão a ver: com muita gente baixa a imagem, para o som nunca falhar. */
function share(l: Link) {
  const cap = perViewer(links.size);
  for (const sender of l.senders.values()) { const p = sender.getParameters(), e = p.encodings?.[0]; if (!e) continue; if (sender.track?.kind === 'video') { e.maxBitrate = cap.video; e.scaleResolutionDownBy = cap.scale; } else e.maxBitrate = cap.audio; void sender.setParameters(p).catch(() => {}); }
}
const giveAll = () => links.forEach((l) => give(l));
async function receive(from: string, data: Data) {
  const l = links.get(from) ?? connect(from), { pc } = l;
  l.inbox = l.inbox.then(async () => {
    if (data.screen !== undefined) { l.screenId = data.screen; show(from, l); }
    if (data.description) { const clash = data.description.type === 'offer' && (l.making || pc.signalingState !== 'stable'); l.ignore = !l.polite && clash; if (l.ignore) return; await pc.setRemoteDescription(data.description); if (data.description.type === 'offer') { await pc.setLocalDescription(); tell(l, from, { description: pc.localDescription!, screen: now()?.screen?.id ?? null }); } }
    else if (data.candidate) try { await pc.addIceCandidate(data.candidate); } catch (e) { if (!l.ignore) throw e; }
  }).catch(() => {}); await l.inbox;
}
/** Quem ouve só se liga a quem fala: assim uma sala grande não obriga toda a gente a falar com toda a gente. */
export function syncRoom(room: Room) {
  const s = now(); if (!s || s.room !== room.id) return; if (room.ended) return void hangUp(true);
  const mine = room.members.find((m) => m.peer === s.peer); if (!mine) return;
  const want = new Set(room.members.filter((m) => m.peer !== s.peer && !m.peer.startsWith('demo-') && (mine.role !== 'ouvinte' || m.role !== 'ouvinte')).map((m) => m.peer));
  // Começou a gravar enquanto cá estou: tenho de o saber logo, e poder sair.
  if (room.taping && !told && mine.role !== 'anfitriao') toast(t('Este direto está a ser gravado.'), { action: { label: t('Sair'), run: () => void hangUp() } }); told = !!room.taping;
  for (const [k, l] of links) if (!want.has(k)) { l.pc.close(); links.delete(k); session.set((o) => { if (!o) return o; const { [k]: _x, ...remotes } = o.remotes; return { ...o, remotes }; }); }
  for (const k of want) if (!links.has(k)) connect(k); if (links.size !== shared) { shared = links.size; links.forEach(share); }
  if (mine.role === 'ouvinte' && s.cam) { s.cam.getTracks().forEach((k) => k.stop()); s.screen?.getTracks().forEach((k) => k.stop()); session.set((o) => { if (!o) return o; const { cam: _c, screen: _s, ...rest } = o; return { ...rest, mic: false, video: false }; }); giveAll(); }
}

export async function enter(w: Wish) {
  if (starting) return; const had = now(); if (had && (had.room === w.room)) { joined.set((j) => j && { ...j, small: false }); return; }
  if (typeof RTCPeerConnection === 'undefined') { toast(t('Este navegador não faz chamadas.')); return; }
  starting = true; let cam: MediaStream | undefined;
  try {
    if (had) await hangUp(); const before = w.room ? await rpc('getRoom', { id: w.room }) : undefined, kind = before?.kind ?? w.kind ?? 'chamada', video = before ? before.video && kind === 'chamada' : !!w.video, quiet = !!before && (kind === 'direto' || kind === 'sala') && !before.mine;
    if (before?.taping && !before.mine && !await ask({ title: t('Este direto está a ser gravado'), text: t('A tua voz e a tua imagem podem ficar na repetição, se falares. Queres entrar?'), yes: t('Entrar'), no: t('Agora não') })) return;
    const want = { audio: w.mic !== false && hear(), video: video && w.cam !== false && { width: { ideal: 1280 }, height: { ideal: 720 }, ...(gear.get().cam ? { deviceId: { ideal: gear.get().cam } } : { facingMode: 'user' }) } };
    if (!quiet && (want.audio || want.video)) try { cam = await camera(want); } catch (e) { if (kind === 'direto' && video) throw e; try { if (!want.audio) throw e; cam = await camera({ audio: true }); } catch (x) { if (!before && kind !== 'chamada') throw x; toast(t('Sem microfone: só vais ouvir.')); } }
    const peer = crypto.randomUUID(), queue: [string, Data][] = []; let ready = false, here = '';
    stopListening?.(); stopListening = onLive((e) => { if (e.t === 'sinal' && e.to === peer) { if (ready) void receive(e.from, e.data as Data); else queue.push([e.from, e.data as Data]); } if (e.t === 'parou' && e.room === here) void hangUp(true); });
    const room = w.link ? await rpc('enterCallLink', { code: w.link, peer }) : w.room ? await rpc('joinRoom', { id: w.room, peer }) : await rpc('startRoom', { kind, video, peer, ...(w.chat && { chat: w.chat }), ...(w.group && { group: w.group }), ...(w.title && { title: w.title }), ...(w.audience && { audience: w.audience }) }); here = room.id;
    session.set({ room: room.id, kind: room.kind, peer, mic: !!cam?.getAudioTracks().length, video: !!cam?.getVideoTracks().length, remotes: {}, recording: false, quality: 'boa', ...(cam && { cam }) }); joined.set({ id: room.id, small: false, talk: room.kind === 'chamada' || room.kind === 'voz' }); ready = true;
    syncRoom(room); for (const [f, d] of queue) await receive(f, d); sounds.join(); touch('rooms', 'chats');
    const m = room.members.find((k) => k.peer === peer), s = now()!; if (m && m.role !== 'ouvinte' && (m.mic !== s.mic || m.cam !== s.video)) void rpc('setMyRoom', { id: room.id, mic: s.mic, cam: s.video });
  } catch (e) { cam?.getTracks().forEach((k) => k.stop()); stopListening?.(); stopListening = undefined; toast((e as Error).message); } finally { starting = false; }
}
export async function hangUp(over = false) {
  const s = now(); if (!s) return; const file = tape && await endTape(); stopListening?.(); stopListening = undefined; session.set(null); joined.set(null); links.forEach((l) => l.pc.close()); links.clear(); s.cam?.getTracks().forEach((k) => k.stop()); s.screen?.getTracks().forEach((k) => k.stop()); sounds.leave();
  if (!over) await rpc('leaveRoom', { id: s.room }).catch(() => {}); touch('rooms', 'chats');
  if (file && file.size > 20_000 && await ask({ title: t('Guardar a repetição?'), text: t('Quem podia ver o direto pode vê-la depois. Apagas quando quiseres.'), yes: t('Guardar'), no: t('Deitar fora') })) try { toast(t('A enviar a repetição…')); await rpc('saveRecord', { id: s.room, media: use(await send(file)) }); toast(t('Repetição guardada.'), { to: '/diretos' }); } catch (e) { toast((e as Error).message); }
}
/** Fala ou cala. A primeira vez pede o microfone. */
export async function setMic(on: boolean) {
  const s = now(); if (!s) return; let track = s.cam?.getAudioTracks()[0];
  if (on && !track) try { track = (await camera({ audio: hear() })).getAudioTracks()[0]!; const cam = s.cam ?? new MediaStream(); cam.addTrack(track); patch({ cam }); giveAll(); } catch (e) { toast((e as Error).message); return; }
  if (track) track.enabled = on; patch({ mic: on }); void rpc('setMyRoom', { id: s.room, mic: on }).catch((e: Error) => toast(e.message));
}
export async function setVideo(on: boolean, front?: boolean) {
  const s = now(); if (!s) return; const old = s.cam?.getVideoTracks()[0];
  if (old) { old.stop(); s.cam!.removeTrack(old); }
  if (on) try { const track = (await camera({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, ...(front === undefined && gear.get().cam ? { deviceId: { ideal: gear.get().cam } } : { facingMode: front === false ? 'environment' : 'user' }) } })).getVideoTracks()[0]!, cam = s.cam ?? new MediaStream(); cam.addTrack(track); patch({ cam }); } catch (e) { toast((e as Error).message); on = false; }
  patch({ video: on }); giveAll(); void rpc('setMyRoom', { id: s.room, cam: on }).catch(() => {});
}
export const canPickOut = () => typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
/** Muda o material a meio de uma chamada, sem ninguém dar por isso. */
export async function tune(x: Partial<Gear>) {
  gear.set((o) => ({ ...o, ...x })); try { localStorage.setItem(GEAR, JSON.stringify(gear.get())); } catch { /* fica só por agora */ }
  const s = now(); if (!s) return;
  if (x.mic !== undefined || x.noise !== undefined) { const old = s.cam?.getAudioTracks()[0]; if (old) try { const track = (await camera({ audio: hear() })).getAudioTracks()[0]!; track.enabled = s.mic; old.stop(); s.cam!.removeTrack(old); s.cam!.addTrack(track); patch({ cam: new MediaStream(s.cam!.getTracks()) }); giveAll(); } catch (e) { toast((e as Error).message); } }
  if (x.cam !== undefined && s.video) await setVideo(true);
}
type Blurry = MediaTrackCapabilities & { backgroundBlur?: boolean[] };
/** Só alguns dispositivos sabem desfocar o fundo. Nos outros nem se oferece. */
export const blurs = (x?: MediaStream) => { const l = (x?.getVideoTracks()[0]?.getCapabilities?.() as Blurry | undefined)?.backgroundBlur; return !!l && l.length > 1; };
export async function setBlur(on: boolean) { try { await now()?.cam?.getVideoTracks()[0]?.applyConstraints({ backgroundBlur: on } as MediaTrackConstraints); await tune({ blur: on }); } catch { toast(t('O teu dispositivo não deixou.')); } }
export const reconnect = () => links.forEach((l) => l.pc.restartIce());
/** Atraso e perdas com cada pessoa, medidos agora. */
export async function diagnose() {
  return Promise.all([...links].map(async ([peer, l]) => { let rtt: number | undefined, got = 0, lost = 0; (await l.pc.getStats()).forEach((r: { type: string; nominated?: boolean; currentRoundTripTime?: number; packetsReceived?: number; packetsLost?: number }) => { if (r.type === 'candidate-pair' && r.nominated && r.currentRoundTripTime !== undefined) rtt = Math.round(r.currentRoundTripTime * 1000); if (r.type === 'inbound-rtp') { got += r.packetsReceived ?? 0; lost += Math.max(0, r.packetsLost ?? 0); } }); return { peer, state: l.pc.connectionState, ...(rtt !== undefined && { rtt }), ...(got > 0 && { lost: Math.round((lost / (got + lost)) * 100) }) }; }));
}
export const canShare = () => !!navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices;
export async function setScreen(on: boolean) {
  const s = now(); if (!s) return; s.screen?.getTracks().forEach((k) => k.stop());
  if (on) try { const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 24 } }, audio: true }); screen.getVideoTracks()[0]!.onended = () => { if (now()?.screen === screen) void setScreen(false); }; patch({ screen }); } catch { return; } else session.set((o) => { if (!o) return o; const { screen: _s, ...rest } = o; return rest; });
  links.forEach((l, k) => { tell(l, k, { screen: now()?.screen?.id ?? null }); give(l); }); void rpc('setMyRoom', { id: s.room, screen: on }).catch(() => {});
}
const mixIn = (x: MediaStream) => { if (!tape || !x.getAudioTracks().length || tape.heard.has(x.id)) return; tape.heard.add(x.id); tape.ctx.createMediaStreamSource(x).connect(tape.mix); };
/** Grava a repetição de um direto: a tua imagem e o som de toda a gente. */
export function startTape() { const s = now(); if (!s?.cam || tape) return; const ctx = new AudioContext(), mix = ctx.createMediaStreamDestination(), video = s.cam.getVideoTracks()[0]; tape = { ctx, mix, heard: new Set(), ...record(new MediaStream([...(video ? [video] : []), ...mix.stream.getAudioTracks()]), video ? 'video' : 'audio') }; mixIn(s.cam); links.forEach((l) => l.streams.forEach(mixIn)); patch({ recording: true }); void rpc('setTaping', { id: s.room, on: true }).catch(() => {}); }
async function endTape() { const x = tape!; tape = undefined; patch({ recording: false }); const s = now(); if (s) void rpc('setTaping', { id: s.room, on: false }).catch(() => {}); const f = await x.stop(); void x.ctx.close(); return f; }
if (typeof addEventListener !== 'undefined') addEventListener('pagehide', () => { const s = now(); if (s) void rpc('leaveRoom', { id: s.room }).catch(() => {}); });
