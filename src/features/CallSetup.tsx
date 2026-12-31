// Escolher e experimentar o microfone, a câmara e a saída de som, antes ou durante uma chamada.
import * as stylex from '@stylexjs/stylex';
import { RefreshCw, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { camera } from '../lib/media';
import { blurs, canPickOut, diagnose, gear, reconnect, session, setBlur, tune } from '../lib/rtc';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button, Heading } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Select, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import './antes.css';
import { paper } from './paper';
import { pollConnection } from './connection-diagnostics';

const s = stylex.create({ meter: { height: 10, borderRadius: 99, overflow: 'hidden', backgroundColor: c.hover }, level: (n: number) => ({ width: `${n}%`, height: '100%', borderRadius: 99, backgroundColor: c.live, transitionProperty: 'width', transitionDuration: '140ms' }) });
/** O som que está a entrar, de 0 a 100. */
function Meter({ stream }: { stream: MediaStream | undefined }) {
  const [n, setN] = useState(0);
  useEffect(() => { if (!stream?.getAudioTracks().length) { setN(0); return; } const x = new AudioContext(), a = x.createAnalyser(), src = x.createMediaStreamSource(stream), buf = new Uint8Array(a.fftSize = 512); src.connect(a); const k = setInterval(() => { a.getByteTimeDomainData(buf); let max = 0; for (const b of buf) max = Math.max(max, Math.abs(b - 128)); setN(Math.min(100, Math.round(max * 1.4))); }, 90); return () => { clearInterval(k); src.disconnect(); void x.close(); }; }, [stream]);
  return <div role="meter" aria-label={t('Volume do microfone')} aria-valuenow={n} aria-valuemin={0} aria-valuemax={100} {...stylex.props(s.meter)}><div {...stylex.props(s.level(n))} /></div>;
}
function Setup({ film, onClose }: { film: boolean; onClose: () => void }) {
  const me = useMe(), now = session.use(), set = gear.use(), [list, setList] = useState<MediaDeviceInfo[]>([]), [own, setOwn] = useState<MediaStream>(), [bad, setBad] = useState(''), video = useRef<HTMLVideoElement>(null), [seen, setSeen] = useState(film), [net, setNet] = useState<Awaited<ReturnType<typeof diagnose>> | null>();
  // Durante a chamada mede-se o que já está ligado. Fora dela abre-se só para experimentar, e fecha-se ao sair.
  useEffect(() => { if (now) { setOwn(now.cam); return; } let live = true, mine: MediaStream | undefined; setBad(''); void camera({ audio: { noiseSuppression: set.noise, echoCancellation: true, ...(set.mic && { deviceId: { ideal: set.mic } }) }, video: seen && { ...(set.cam && { deviceId: { ideal: set.cam } }) } }).then((x) => { mine = x; if (live) setOwn(x); else x.getTracks().forEach((k) => k.stop()); }, (e: Error) => setBad(e.message)); return () => { live = false; mine?.getTracks().forEach((k) => k.stop()); }; }, [now?.cam, !!now, set.mic, set.cam, set.noise, seen]);
  useEffect(() => { const go = () => void navigator.mediaDevices?.enumerateDevices().then(setList); go(); navigator.mediaDevices?.addEventListener('devicechange', go); return () => navigator.mediaDevices?.removeEventListener('devicechange', go); }, [own]);
  useEffect(() => { if (video.current && own && !now) video.current.srcObject = own; }, [own, seen]);
  useEffect(() => { setNet(undefined); if (!now) return; return pollConnection(diagnose, setNet); }, [now?.room, now?.openedAt]);
  const of = (kind: MediaDeviceKind) => [['', t('O do sistema')] as const, ...list.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default').map((d, i) => [d.deviceId, d.label || t('Aparelho {n}', { n: i + 1 })] as const)];
  const beep = async () => { try { const x = new AudioContext(), o = x.createOscillator(), g = x.createGain(), out = x.createMediaStreamDestination(), a = new Audio(); a.srcObject = out.stream; if (set.out && canPickOut()) await (a as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(set.out); g.gain.value = 0.12; o.frequency.value = 520; o.connect(g).connect(out); await a.play(); o.start(); setTimeout(() => { o.stop(); void x.close(); }, 700); } catch { toast(t('Não conseguimos pôr o som a sair por aí.')); } };
  return <Dialog title={now ? t('Som, imagem e ligação') : t('Som e imagem')} onClose={onClose}><Stack gap={16}>
    {bad && <Text>{bad}</Text>}
    {!now && <div className={`a-ecra ${paper(me.tone).paper}`}>{seen ? <video ref={video} autoPlay muted playsInline /> : <Avatar who={me} size={96} />}{!seen && <div><button type="button" data-texto onClick={() => setSeen(true)}>{t('Ver a minha imagem')}</button></div>}</div>}
    <Stack gap={8}><Select label={t('Microfone')} value={list.some((d) => d.deviceId === set.mic) ? set.mic : ''} onChange={(v) => void tune({ mic: v })} options={of('audioinput')} /><Meter stream={own} /><Text kind="small">{t('Diz qualquer coisa. Se a barra mexer, estamos a ouvir-te.')}</Text></Stack>
    <Switch label={t('Abafar o barulho à volta')} checked={set.noise} onChange={(noise) => void tune({ noise })} />
    <Stack gap={8}><Select label={t('Câmara')} value={list.some((d) => d.deviceId === set.cam) ? set.cam : ''} onChange={(v) => void tune({ cam: v })} options={of('videoinput')} /></Stack>
    {now?.video && blurs(now.cam) && <Switch label={t('Desfocar o fundo')} hint={t('É feito no teu aparelho.')} checked={set.blur} onChange={(on) => void setBlur(on)} />}
    <Stack gap={8}>{canPickOut() && <Select label={t('Por onde queres ouvir')} value={list.some((d) => d.deviceId === set.out) ? set.out : ''} onChange={(v) => void tune({ out: v })} options={of('audiooutput')} />}<div><Button small icon={Volume2} onClick={() => void beep()}>{t('Tocar um som de teste')}</Button></div></Stack>
    {now && <Stack gap={8}><Heading small>{t('Ligação')}</Heading><Text>{net === null ? t('Não foi possível medir a ligação.') : !net ? t('A medir…') : !net.length ? t('Do outro lado ainda não está ninguém.') : net.map((n) => [n.state === 'connected' ? t('Ligado') : t('A ligar…'), n.rtt !== undefined && t('{n} ms de atraso', { n: n.rtt }), n.lost !== undefined && t('{n}% perdido', { n: n.lost })].filter(Boolean).join(', ')).join('\n')}</Text>{net?.some((n) => (n.rtt ?? 0) > 400 || (n.lost ?? 0) > 5) && <Text kind="muted">{t('A rede está fraquinha. Experimenta desligar a câmara, costuma ajudar.')}</Text>}<Line><Button small icon={RefreshCw} onClick={() => { reconnect(); toast(t('A ligar outra vez…')); }}>{t('Voltar a ligar')}</Button></Line></Stack>}
  </Stack></Dialog>;
}
export const openCallSetup = (film = false) => show((close) => <Setup film={film} onClose={close} />);
