import { rtcConfig } from './ice';
import {localState} from './workspaceStorage';
// Som e imagem de pessoa a pessoa (WebRTC). O servidor só passa os recados para se encontrarem.
import type { Live, Room } from '../../core/types';
import { ROOM_RECORDING_AVAILABLE } from '../../core/recordingPolicy';
import { ACCESS_POLL_MS, accessExpired, ownRoomSeat, signalFor } from './rtcGuard';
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

export interface Remote { cam?: MediaStream; /** O ecrã que está a mostrar. */ share?: MediaStream; state: RTCPeerConnectionState }
export interface Session { /** O meu ecrã, enquanto o partilho. */ share?: MediaStream; room: string; openedAt:number; kind: Room['kind']; peer: string; cam?: MediaStream; mic: boolean; video: boolean; remotes: Record<string, Remote>; recording: boolean; quality: 'boa' | 'fraca' }
export const session = store<Session | null>(null);
type Data = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
interface Link { pc: RTCPeerConnection; making: boolean; ignore: boolean; polite: boolean; streams: Map<string, MediaStream>; out: Promise<unknown>; inbox: Promise<unknown>; senders: Map<string, RTCRtpSender> }
/** O material escolhido neste dispositivo. Vazio: o do sistema. */
export interface Gear { mic: string; cam: string; out: string; noise: boolean; blur: boolean }
const GEAR = 'largo:chamadas', plain: Gear = { mic: '', cam: '', out: '', noise: true, blur: false };
export const gear = store<Gear>((() => { try { return { ...plain, ...JSON.parse((import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).getItem(GEAR) ?? '{}') as Partial<Gear> }; } catch { return plain; } })());
const hear = () => ({ echoCancellation: true, noiseSuppression: gear.get().noise, autoGainControl: true, ...(gear.get().mic && { deviceId: { ideal: gear.get().mic } }) });
const links = new Map<string, Link>(); let iceRefresh:ReturnType<typeof setInterval>|undefined,accessWatch:ReturnType<typeof setInterval>|undefined;
let stopListening: (() => void) | undefined, tape: { stop: () => Promise<File>; ctx: AudioContext; mix: MediaStreamAudioDestinationNode; heard: Set<string> } | undefined, starting = false;
const patch = (x: Partial<Session>) => session.set((s) => s && { ...s, ...x });
const now = () => session.get();
/** Pede credenciais temporárias atuais antes de iniciar uma chamada e enquanto ela dura. */
async function refreshIce() {
  if (!queryClient.getQueryData(authQuery.queryKey)?.methods.server) return;
  const { methods } = await queryClient.fetchQuery({ ...authQuery, staleTime: 0 });
  for (const l of links.values()) if (l.pc.connectionState !== 'closed') l.pc.setConfiguration({ ...l.pc.getConfiguration(), iceServers: methods.ice });
}

function tell(l: Link, to:string,data:Data){const s=now();if(!s||links.get(to)!==l)return;const id=s.room,peer=s.peer;l.out=l.out.then(()=>now()?.room===id&&now()?.peer===peer&&links.get(to)===l?rpc('signal',{id,to,data}):undefined).catch(()=>{});}
/** Quem está a partilhar o ecrã e em que imagem. As que já foram ecrã nunca passam por câmara. */
const sharing = new Map<string, string>(), screens = new Map<string, Set<string>>();
function show(peer: string, l: Link) {
  if(links.get(peer)!==l)return;
  const all = [...l.streams.values()], share = l.streams.get(sharing.get(peer) ?? ''), cam = all.find((x) => x !== share && !(screens.get(peer)?.has(x.id)));
  session.set((s) => s && { ...s, remotes: { ...s.remotes, [peer]: { state: l.pc.connectionState, ...(cam && { cam }), ...(share && { share }) } } }); if (tape) for (const x of all) mixIn(x);
}
function connect(peer: string): Link {
  const s = now()!, ice = queryClient.getQueryData(authQuery.queryKey)?.methods.ice ?? [], pc = new RTCPeerConnection(rtcConfig(ice)), l: Link = { pc, making: false, ignore: false, polite: s.peer < peer, streams: new Map(), out: Promise.resolve(), inbox: Promise.resolve(), senders: new Map() }; links.set(peer, l);
  pc.onnegotiationneeded = async () => { try { l.making = true; await pc.setLocalDescription(); tell(l, peer, { description: pc.localDescription!.toJSON() }); } catch { /* a ligação fechou-se entretanto */ } finally { l.making = false; } };
  pc.onicecandidate = (e) => { if (e.candidate) tell(l, peer, { candidate: e.candidate.toJSON() }); };
  pc.ontrack = (e) => { const x = e.streams[0]; if (!x) return; l.streams.set(x.id, x); x.onremovetrack = () => { if (!x.getTracks().length) l.streams.delete(x.id); show(peer, l); }; show(peer, l); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { const retry = () => { if (pc.connectionState !== 'closed') pc.restartIce(); }; void refreshIce().then(retry, retry); } if (pc.connectionState === 'connected') share(l); if (links.get(peer) === l) show(peer, l); };
  give(l); if (![...l.senders].length) pc.addTransceiver('audio', { direction: 'recvonly' }); return l;
}
/** Põe na ligação o que estou a mostrar agora e tira o que deixei de mostrar. */
function give(l: Link) {
  const s = now(); if (!s) return; const want = new Map<string, [MediaStreamTrack, MediaStream]>(); const { cam, share: mine } = s; cam?.getTracks().forEach((k) => want.set(k.id, [k, cam])); mine?.getTracks().forEach((k) => want.set(k.id, [k, mine]));
  for (const [id, sender] of l.senders) if (!want.has(id)) { try { l.pc.removeTrack(sender); } catch { /* já fechada */ } l.senders.delete(id); }
  for (const [id, [k, x]] of want) if (!l.senders.has(id)) l.senders.set(id, l.pc.addTrack(k, x));
}
let told = false, shared = 0;
/** Reparte o que se envia pelas pessoas que estão a ver: com muita gente baixa a imagem, para o som nunca falhar. */
function share(l: Link) {
  const cap = perViewer(links.size), mine = now()?.share?.getVideoTracks()[0];
  for (const sender of l.senders.values()) { const p = sender.getParameters(), e = p.encodings?.[0]; if (!e) continue; /* No ecrã há letras para ler: mantém-se o tamanho e poupa-se nas imagens por segundo. */ if (mine && sender.track === mine) { e.maxBitrate = Math.max(400_000, Math.min(2_500_000, Math.round(6_000_000 / Math.max(1, links.size)))); e.maxFramerate = 15; p.degradationPreference = 'maintain-resolution'; } else if (sender.track?.kind === 'video') { e.maxBitrate = cap.video; e.scaleResolutionDownBy = cap.scale; } else e.maxBitrate = cap.audio; void sender.setParameters(p).catch(() => {}); }
}
const giveAll = () => links.forEach((l) => give(l));
/** Quem acaba de entrar pode chegar com a proposta antes de sabermos que está na sala. Perdê-la deixava os dois à espera um do outro: guarda-se até a ligação existir. */
const early = new Map<string, Data[]>();
async function receive(from: string, data: Data) {
  const l=links.get(from);if(!l){const kept=early.get(from)??[];if(kept.length<64&&(kept.length||early.size<64))early.set(from,[...kept,data]);return;}const {pc}=l;
  l.inbox = l.inbox.then(async () => {
    if (data.description) { const clash = data.description.type === 'offer' && (l.making || pc.signalingState !== 'stable'); l.ignore = !l.polite && clash; if (l.ignore) return; await pc.setRemoteDescription(data.description); if (data.description.type === 'offer') { await pc.setLocalDescription(); tell(l, from, { description: pc.localDescription!.toJSON() }); } }
    else if (data.candidate) try { await pc.addIceCandidate(data.candidate); } catch (e) { if (!l.ignore) throw e; }
  }).catch(() => {}); await l.inbox;
}
/** Quem ouve só se liga a quem fala: assim uma sala grande não obriga toda a gente a falar com toda a gente. */
export function syncRoom(room: Room) {
  const s = now(); if (!s || s.room !== room.id) return; if (room.ended) return void hangUp(true);
  const mine=ownRoomSeat(room,s.peer);if(!mine)return void hangUp(true,true);
  for (const m of room.members) { const had = sharing.get(m.peer); if (m.share === had) continue; if (m.share) { sharing.set(m.peer, m.share); screens.set(m.peer, (screens.get(m.peer) ?? new Set()).add(m.share)); } else sharing.delete(m.peer); const l = links.get(m.peer); if (l) show(m.peer, l); }
  const want = new Set(room.members.filter((m) => m.peer !== s.peer && !m.peer.startsWith('demo-') && (mine.role !== 'ouvinte' || m.role !== 'ouvinte')).map((m) => m.peer));
  // Começou a gravar enquanto cá estou: tenho de o saber logo, e poder sair.
  if (room.taping && !told && mine.role !== 'anfitriao') toast(t('Este direto está a ser gravado.'), { action: { label: t('Sair'), run: () => void hangUp() } }); told = !!room.taping;
  for (const [k, l] of links) if (!want.has(k)) { l.pc.close(); links.delete(k); session.set((o) => { if (!o) return o; const { [k]: _x, ...remotes } = o.remotes; return { ...o, remotes }; }); }
  for (const k of want) if (!links.has(k)) { connect(k); const kept = early.get(k); early.delete(k); kept?.forEach((d) => void receive(k, d)); } if (links.size !== shared) { shared = links.size; links.forEach(share); }
  if (mine.role === 'ouvinte' && s.cam) { s.cam.getTracks().forEach((k) => k.stop()); session.set((o) => { if (!o) return o; const { cam: _c, ...rest } = o; return { ...rest, mic: false, video: false }; }); giveAll(); }
}

export async function enter(w: Wish) {
  if (starting) return; const had = now(); if (had && (had.room === w.room)) { joined.set((j) => j && { ...j, small: false }); return; }
  if (typeof RTCPeerConnection === 'undefined') { toast(t('Este navegador não faz chamadas.')); return; }
  starting = true; let cam: MediaStream | undefined;
  try {
    if (had) await hangUp(); await refreshIce(); const before = w.room ? await rpc('getRoom', { id: w.room }) : undefined, kind = before?.kind ?? w.kind ?? 'chamada', video = before ? before.video && kind === 'chamada' : !!w.video, quiet = !!before && (kind === 'direto' || kind === 'sala') && !before.mine;
    if (before?.taping && !before.mine && !await ask({ title: t('Este direto está a ser gravado'), text: t('A tua voz e a tua imagem podem ficar na repetição, se falares. Queres entrar?'), yes: t('Entrar'), no: t('Agora não') })) return;
    const want = { audio: w.mic !== false && hear(), video: video && w.cam !== false && { width: { ideal: 1280 }, height: { ideal: 720 }, ...(gear.get().cam ? { deviceId: { ideal: gear.get().cam } } : { facingMode: 'user' }) } };
    if (!quiet && (want.audio || want.video)) try { cam = await camera(want); } catch (e) { if (kind === 'direto' && video) throw e; try { if (!want.audio) throw e; cam = await camera({ audio: true }); } catch (x) { if (!before && kind !== 'chamada') throw x; toast(t('Sem microfone: só vais ouvir.')); } }
    const peer=crypto.randomUUID(),queue:Extract<Live,{t:'sinal'}>[]=[];let ready=false,here='';
    stopListening?.();stopListening=onLive(e=>{if(e.t==='sinal'&&e.to===peer){if(ready){if(signalFor(e,here,peer))void receive(e.from,e.data as Data);}else if(queue.length<64)queue.push(e);}if(e.t==='parou'&&e.room===here)void hangUp(true);});
    const room = w.link ? await rpc('enterCallLink', { code: w.link, peer }) : w.room ? await rpc('joinRoom', { id: w.room, peer }) : await rpc('startRoom', { kind, video, peer, ...(w.chat && { chat: w.chat }), ...(w.group && { group: w.group }), ...(w.title && { title: w.title }), ...(w.audience && { audience: w.audience }) }); here = room.id;
    session.set({ room: room.id, openedAt:Date.now(),kind: room.kind, peer, mic: !!cam?.getAudioTracks().length, video: !!cam?.getVideoTracks().length, remotes: {}, recording: false, quality: 'boa', ...(cam && { cam }) }); joined.set({ id: room.id, small: !!w.small, talk: room.kind === 'chamada' || room.kind === 'voz' }); ready = true;
    clearInterval(iceRefresh); iceRefresh = setInterval(() => { if (now()) void refreshIce().catch(() => {}); }, 20 * 60_000);
    // WebSocket events may be lost. Revalidate independently while an audiovisual session is open.
    clearInterval(accessWatch);let lastConfirmed=Date.now(),checking=false;
    accessWatch=setInterval(()=>{
      if(now()?.peer!==peer||now()?.room!==room.id)return;
      if(accessExpired(lastConfirmed,Date.now())){void hangUp(true,true);return;}
      if(checking)return;checking=true;
      void rpc('getRoom',{id:room.id}).then(fresh=>{
        if(now()?.peer!==peer||now()?.room!==room.id)return;
        lastConfirmed=Date.now();syncRoom(fresh);
      }).catch((e:unknown)=>{if(now()?.peer===peer&&now()?.room===room.id&&!(e as {offline?:boolean})?.offline)void hangUp(true,true);}).finally(()=>{checking=false;});
    },ACCESS_POLL_MS);

    syncRoom(room); if(!now())return; for(const e of queue)if(signalFor(e,room.id,peer)&&now()?.peer===peer)await receive(e.from,e.data as Data); sounds.join(); touch('rooms', 'chats');
    const m = room.members.find((k) => k.peer === peer), s = now()!; if (m && m.role !== 'ouvinte' && (m.mic !== s.mic || m.cam !== s.video)) void rpc('setMyRoom', { id: room.id, mic: s.mic, cam: s.video });
  } catch (e) { clearInterval(iceRefresh);clearInterval(accessWatch);iceRefresh=undefined;accessWatch=undefined; if(now())void hangUp(true,true);cam?.getTracks().forEach((k) => k.stop()); stopListening?.(); stopListening = undefined; toast((e as Error).message); } finally { starting = false; }
}
export async function hangUp(over=false,revoked=false){
  clearInterval(iceRefresh);clearInterval(accessWatch);iceRefresh=undefined;accessWatch=undefined;const s=now();if(!s)return;const recording=tape?endTape().catch(()=>undefined):undefined;stopListening?.();stopListening=undefined;session.set(null);joined.set(null);links.forEach(l=>l.pc.close());links.clear();early.clear();sharing.clear();screens.clear();s.cam?.getTracks().forEach(k=>k.stop());s.share?.getTracks().forEach(k=>k.stop());sounds.leave();
  if (!over) await rpc('leaveRoom', { id: s.room }).catch(() => {}); touch('rooms', 'chats');
  const file=await recording;if(ROOM_RECORDING_AVAILABLE&&!revoked&&file&&file.size > 20_000 && await ask({ title: t('Guardar a repetição?'), text: t('Quem podia ver o direto pode vê-la depois. Apagas quando quiseres.'), yes: t('Guardar'), no: t('Deitar fora') })) try { toast(t('A enviar a repetição…')); await rpc('saveRecord', { id: s.room, media: use(await send(file)) }); toast(t('A repetição já está guardada.'), { to: '/diretos' }); } catch (e) { toast((e as Error).message); }
}
/** Fala ou cala. A primeira vez pede o microfone. */
export async function setMic(on: boolean) {
  const s = now(); if (!s) return; let track = s.cam?.getAudioTracks()[0];
  if (on && !track) try { track=(await camera({audio:hear()})).getAudioTracks()[0]!;if(now()?.peer!==s.peer){track.stop();return;}const cam=now()?.cam??new MediaStream(); cam.addTrack(track); patch({ cam }); giveAll(); } catch (e) { toast((e as Error).message); return; }
  if (track) track.enabled = on; patch({ mic: on }); void rpc('setMyRoom', { id: s.room, mic: on }).catch((e: Error) => toast(e.message));
}
export async function setVideo(on: boolean, front?: boolean) {
  const s = now(); if (!s) return; const old = s.cam?.getVideoTracks()[0];
  if (old) { old.stop(); s.cam!.removeTrack(old); }
  if (on) try { const track = (await camera({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, ...(front === undefined && gear.get().cam ? { deviceId: { ideal: gear.get().cam } } : { facingMode: front === false ? 'environment' : 'user' }) } })).getVideoTracks()[0]!;if(now()?.peer!==s.peer){track.stop();return;}const cam=now()?.cam??new MediaStream();cam.addTrack(track); patch({ cam }); } catch (e) { toast((e as Error).message); on = false; }
  if(now()?.peer!==s.peer)return;patch({video:on});giveAll(); void rpc('setMyRoom', { id: s.room, cam: on }).catch(() => {});
}
/** Nem todos os aparelhos deixam: os telemóveis, por exemplo, não. */
export const canShare = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices;
export async function shareScreen() {
  const s = now(); if (!s || s.share) return; let share: MediaStream;
  try { share = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 30 } }, audio: false }); } catch (e) { if ((e as Error).name !== 'NotAllowedError') toast(t('O teu aparelho não nos deixou partilhar o ecrã.')); return; }
  const track = share.getVideoTracks()[0]!, drop = () => track.stop(); if (now()?.peer !== s.peer) return drop(); track.contentHint = 'detail';
  // Primeiro diz-se à sala qual é a imagem, para ninguém a confundir com a câmara.
  try { await rpc('shareScreen', { id: s.room, stream: share.id }); } catch (e) { drop(); toast((e as Error).message); return; }
  if (now()?.peer !== s.peer) return drop(); patch({ share }); track.onended = () => void stopSharing(); giveAll(); links.forEach((l) => setTimeout(() => share1(l), 1500));
}
const share1 = (l: Link) => { if (l.pc.connectionState === 'connected') share(l); };
export async function stopSharing() {
  const s = now(); if (!s?.share) return; s.share.getTracks().forEach((k) => { k.onended = null; k.stop(); }); session.set((o) => { if (!o) return o; const { share: _s, ...rest } = o; return rest; }); giveAll(); await rpc('shareScreen', { id: s.room }).catch(() => {});
}
export const canPickOut = () => typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
/** Muda o material a meio de uma chamada, sem ninguém dar por isso. */
export async function tune(x: Partial<Gear>) {
  gear.set((o) => ({ ...o, ...x })); try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?localState():localStorage).setItem(GEAR, JSON.stringify(gear.get())); } catch { /* fica só por agora */ }
  const s = now(); if (!s) return;
  if (x.mic !== undefined || x.noise !== undefined) { const old = s.cam?.getAudioTracks()[0]; if (old) try { const track=(await camera({audio:hear()})).getAudioTracks()[0]!;if(now()?.peer!==s.peer){track.stop();return;}track.enabled=now()!.mic; old.stop(); s.cam!.removeTrack(old); s.cam!.addTrack(track); patch({ cam: new MediaStream(s.cam!.getTracks()) }); giveAll(); } catch (e) { toast((e as Error).message); } }
  if(x.cam!==undefined&&s.video&&now()?.peer===s.peer)await setVideo(true);
}
type Blurry = MediaTrackCapabilities & { backgroundBlur?: boolean[] };
/** Só alguns dispositivos sabem desfocar o fundo. Nos outros nem se oferece. */
export const blurs = (x?: MediaStream) => { const l = (x?.getVideoTracks()[0]?.getCapabilities?.() as Blurry | undefined)?.backgroundBlur; return !!l && l.length > 1; };
export async function setBlur(on: boolean) { try { await now()?.cam?.getVideoTracks()[0]?.applyConstraints({ backgroundBlur: on } as MediaTrackConstraints); await tune({ blur: on }); } catch { toast(t('O teu aparelho não nos deixou fazer isso.')); } }
export const reconnect = () => links.forEach((l) => l.pc.restartIce());
/** Atraso e perdas com cada pessoa, medidos agora. */
export async function diagnose() {
  return Promise.all([...links].map(async ([peer, l]) => { let rtt: number | undefined, got = 0, lost = 0; (await l.pc.getStats()).forEach((r: { type: string; nominated?: boolean; currentRoundTripTime?: number; packetsReceived?: number; packetsLost?: number }) => { if (r.type === 'candidate-pair' && r.nominated && r.currentRoundTripTime !== undefined) rtt = Math.round(r.currentRoundTripTime * 1000); if (r.type === 'inbound-rtp') { got += r.packetsReceived ?? 0; lost += Math.max(0, r.packetsLost ?? 0); } }); return { peer, state: l.pc.connectionState, ...(rtt !== undefined && { rtt }), ...(got > 0 && { lost: Math.round((lost / (got + lost)) * 100) }) }; }));
}
const mixIn = (x: MediaStream) => { if (!tape || !x.getAudioTracks().length || tape.heard.has(x.id)) return; tape.heard.add(x.id); tape.ctx.createMediaStreamSource(x).connect(tape.mix); };
/** Grava a repetição de um direto: a tua imagem e o som de toda a gente. */
export async function startTape() {
 if(!ROOM_RECORDING_AVAILABLE){toast(t('A gravação de salas está temporariamente indisponível.'));return;}
 const s=now();if(!s?.cam||tape)return;
 try { await rpc('setTaping',{id:s.room,on:true}); } catch(e){toast((e as Error).message);return;}
 if(now()?.peer!==s.peer||now()?.room!==s.room){void rpc('setTaping',{id:s.room,on:false}).catch(()=>{});return;}if(tape)return;
 try { const ctx=new AudioContext(),mix=ctx.createMediaStreamDestination(),video=s.cam.getVideoTracks()[0]; tape={ctx,mix,heard:new Set(),...record(new MediaStream([...(video?[video]:[]),...mix.stream.getAudioTracks()]),video?'video':'audio')};mixIn(s.cam);links.forEach(l=>l.streams.forEach(mixIn));patch({recording:true}); }
 catch(e){void rpc('setTaping',{id:s.room,on:false}).catch(()=>{});toast((e as Error).message);}
}
async function endTape() { const x = tape!; tape = undefined; patch({ recording: false }); const s = now(); if (s) void rpc('setTaping', { id: s.room, on: false }).catch(() => {}); const f = await x.stop(); void x.ctx.close(); return f; }
if (typeof addEventListener !== 'undefined') addEventListener('pagehide', () => { const s = now(); if (s) void rpc('leaveRoom', { id: s.room }).catch(() => {}); });
