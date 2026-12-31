// Escolher e experimentar o microfone, a câmara e a saída de som, antes ou durante uma chamada.
import { Ear, RefreshCw, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { canRecord } from '../lib/media';
import { blurs, canPickOut, diagnose, gear, reconnect, session, setBlur, tune } from '../lib/rtc';
import { Avatar, Button, Heading } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Select, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import './antes.css';
import { paper } from './paper';
import { Meter, useTrial } from './chamada/Ensaio';
import './chamada/ensaio.css';
import { shaky } from './chamada/ligacao';
import { pollConnection } from './connection-diagnostics';

const ECHO = 4;
/** Quatro segundos do que }) });
/** O som deita-se fora mal acabe de tocar. */
function Echo({ stream }: { stream: MediaStream | undefined }) {
  const [step, setStep] = useState<'' | 'fala' | 'ouve'>(''), stop = useRef<() => void>(undefined); useEffect(() => () => stop.current?.(), []);
  if (!stream?.getAudioTracks().length || !canRecord()) return null;
  const go = () => {
    let rec: MediaRecorder; try { rec = new MediaRecorder(new MediaStream(stream.getAudioTracks())); } catch { toast(t('Este navegador não consegue fazer este teste.')); return; }
    const bits: Blob[] = []; let url = '', a: HTMLAudioElement | undefined, off = false; const end = () => { off = true; a?.pause(); if (url) URL.revokeObjectURL(url); stop.current = undefined; };
    rec.ondataavailable = (e) => bits.push(e.data); rec.onstop = () => { if (off) return; url = URL.createObjectURL(new Blob(bits, { type: rec.mimeType })); a = new Audio(url); a.onended = () => { end(); setStep(''); }; setStep('ouve'); void a.play().catch(() => { end(); setStep(''); }); };
    const k = setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, ECHO * 1000); stop.current = () => { clearTimeout(k); end(); if (rec.state !== 'inactive') rec.stop(); }; rec.start(); setStep('fala');
  };
  return <Stack gap={4}><Button small icon={step === 'ouve' ? Volume2 : Ear} disabled={!!step} onClick={go}>{step === 'fala' ? t('Fala agora…') : step === 'ouve' ? t('É assim que te ouvem') : t('Ouvir como soas')}</Button><Text kind="small">{t('Falas quatro segundos e ouves-te a seguir. Não sai daqui, e apaga-se logo.')}</Text></Stack>;
}
function Setup({ film, onClose }: { film: boolean; onClose: () => void }) {
  const me = useMe(), now = session.use(), set = gear.use(), [list, setList] = useState<MediaDeviceInfo[]>([]), [seen, setSeen] = useState(film), [net, setNet] = useState<Awaited<ReturnType<typeof diagnose>> | null>();
  // Durante a chamada mede-se o que já está ligado. Fora dela abre-se só para experimentar, e fecha-se ao sair.
  const trial = useTrial({ mic: !now, cam: !now && seen, now: true }), own = now ? now.cam : trial.stream, bad = now ? '' : trial.bad, video = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (video.current && own && !now) video.current.srcObject = own; }, [own, seen]);
  useEffect(() => { const go = () => void navigator.mediaDevices?.enumerateDevices().then(setList); go(); navigator.mediaDevices?.addEventListener('devicechange', go); return () => navigator.mediaDevices?.removeEventListener('devicechange', go); }, [own]);
  useEffect(() => { setNet(undefined); if (!now) return; return pollConnection(diagnose, setNet); }, [now?.room, now?.openedAt]);
  const of = (kind: MediaDeviceKind) => [['', t('O do sistema')] as const, ...list.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default').map((d, i) => [d.deviceId, d.label || t('Aparelho {n}', { n: i + 1 })] as const)];
  const beep = async () => { try { const x = new AudioContext(), o = x.createOscillator(), g = x.createGain(), out = x.createMediaStreamDestination(), a = new Audio(); a.srcObject = out.stream; if (set.out && canPickOut()) await (a as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(set.out); g.gain.value = 0.12; o.frequency.value = 520; o.connect(g).connect(out); await a.play(); o.start(); setTimeout(() => { o.stop(); void x.close(); }, 700); } catch { toast(t('Não conseguimos pôr o som a sair por aí.')); } };
  return <Dialog title={now ? t('Som, imagem e ligação') : t('Som e imagem')} onClose={onClose}><Stack gap={12}>
    {bad && <Text>{bad}</Text>}
    {!now && <div className={`a-ecra ${paper(me.tone).paper}`}>{seen ? <video ref={video} autoPlay muted playsInline /> : <Avatar who={me} size={96} />}{!seen && <div><button type="button" data-texto onClick={() => setSeen(true)}>{t('Ver a minha imagem')}</button></div>}</div>}
    <Stack gap={8}><Select label={t('Microfone')} value={list.some((d) => d.deviceId === set.mic) ? set.mic : ''} onChange={(v) => void tune({ mic: v })} options={of('audioinput')} /><Meter stream={own} on={now ? now.mic : true} />{!now && <Echo stream={own} />}</Stack>
    <Switch label={t('Abafar o barulho à volta')} checked={set.noise} onChange={(noise) => void tune({ noise })} />
    <Stack gap={8}><Select label={t('Câmara')} value={list.some((d) => d.deviceId === set.cam) ? set.cam : ''} onChange={(v) => void tune({ cam: v })} options={of('videoinput')} /></Stack>
    {(now ? now.video : seen) && blurs(own) && <Switch label={t('Desfocar o fundo')} hint={t('É feito no teu aparelho.')} checked={set.blur} onChange={(on) => void (now ? setBlur(on) : own!.getVideoTracks()[0]!.applyConstraints({ backgroundBlur: on } as MediaTrackConstraints).then(() => tune({ blur: on }), () => toast(t('O teu aparelho não nos deixou fazer isso.'))))} />}
    <Stack gap={8}>{canPickOut() && <Select label={t('Por onde queres ouvir')} value={list.some((d) => d.deviceId === set.out) ? set.out : ''} onChange={(v) => void tune({ out: v })} options={of('audiooutput')} />}<div><Button small icon={Volume2} onClick={() => void beep()}>{t('Tocar um som de teste')}</Button></div></Stack>
    {now && <Stack gap={8}><Heading small>{t('Ligação')}</Heading><Text>{net === null ? t('Não foi possível medir a ligação.') : !net ? t('A medir…') : !net.length ? t('Do outro lado ainda não está ninguém.') : net.map((n) => [n.state === 'connected' ? t('Ligado') : t('A ligar…'), n.rtt !== undefined && t('{n} ms de atraso', { n: n.rtt }), n.lost !== undefined && t('{n}% perdido', { n: n.lost })].filter(Boolean).join(', ')).join('\n')}</Text>{net?.some(shaky) && <Text kind="muted">{t('A rede está fraquinha. Experimenta desligar a câmara, costuma ajudar.')}</Text>}<Line><Button small icon={RefreshCw} onClick={() => { reconnect(); toast(t('A ligar outra vez…')); }}>{t('Voltar a ligar')}</Button></Line></Stack>}
  </Stack></Dialog>;
}
export const openCallSetup = (film = false) => show((close) => <Setup film={film} onClose={close} />);
