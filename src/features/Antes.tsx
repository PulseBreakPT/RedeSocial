// Antes de entrar: como se vai aparecer, com o microfone e a câmara à mão. Serve as chamadas por ligação e os diretos.
import './antes.css';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { camera } from '../lib/media';
import { Avatar, Icon } from '../ui/controls';
import { paper } from './paper';

export type Entry = { mic: boolean; cam: boolean };
/** A câmara só se abre quando se pede, e fecha-se ao sair. `set` dá os dois botões redondos. */
export function Antes({ film, entry, set, wide }: { film: boolean; entry?: Entry; set?: (e: Entry) => void; wide?: boolean }) {
  const me = useMe(), [on, setOn] = useState(false), [bad, setBad] = useState(''), view = useRef<HTMLVideoElement>(null), shown = on && film && entry?.cam !== false;
  useEffect(() => { if (!shown) return; let live = true, mine: MediaStream | undefined; void camera({ video: true }).then((x) => { mine = x; if (live && view.current) view.current.srcObject = x; else x.getTracks().forEach((k) => k.stop()); }, (e: Error) => { setBad(e.message); setOn(false); }); return () => { live = false; mine?.getTracks().forEach((k) => k.stop()); }; }, [shown]);
  const Turn = ({ k, yes, no, on: Yes, off: No }: { k: keyof Entry; yes: string; no: string; on: typeof Mic; off: typeof Mic }) => <button type="button" aria-label={entry![k] ? yes : no} aria-pressed={entry![k]} data-dica={entry![k] ? yes : no} onClick={() => set!({ ...entry!, [k]: !entry![k] })}><Icon as={entry![k] ? Yes : No} size={24} /></button>;
  return <div className={`a-ecra ${paper(me.tone).paper}`} data-larga={wide || undefined}>{shown ? <video ref={view} autoPlay muted playsInline /> : <Avatar who={me} size={wide ? 128 : 96} />}
    {bad && <p role="alert">{bad}</p>}
    <div>{entry && <Turn k="mic" yes={t('Desligar o microfone')} no={t('Ligar o microfone')} on={Mic} off={MicOff} />}{entry && film && <Turn k="cam" yes={t('Desligar a câmara')} no={t('Ligar a câmara')} on={Video} off={VideoOff} />}{film && !shown && entry?.cam !== false && <button type="button" data-texto onClick={() => { setBad(''); setOn(true); }}>{!entry && <Icon as={Video} size={18} />}{t('Ver a minha imagem')}</button>}</div></div>;
}
