// Momentos da amizade: hoje faz um mês, seis meses ou um ano que são amigos. Só no próprio dia, e quem não quiser vê-lo fecha-o.
import { useState } from 'react';
import { useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { localState } from '../lib/workspaceStorage';
import { firstName, plural } from '../lib/util';
import { X } from 'lucide-react';
import { Button, Card, GoButton, IconButton } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { INK } from './ink';
import { useOpenChat } from './people';
import './pulso.css';

const KEY = 'largo:laco', day = () => new Date().toDateString(), box = () => (import.meta.env.VITE_REVIEW_PREFIX === '1' ? localState() : localStorage);
const shut = () => { try { return box().getItem(KEY) === day(); } catch { return false; } };
export function Momento() {
  const me = useMe(), { data } = useGet('getBonds', { days: 0, months: true }), chat = useOpenChat(), [off, setOff] = useState(shut); if (off || !data?.length) return null;
  const close = () => { setOff(true); try { box().setItem(KEY, day()); } catch { /* só nesta página */ } };
  return <Card label={t('Momentos da amizade')}>{data.slice(0, 2).map((b, i) => <div key={b.person.id} className="u-laco" style={INK}>
    <Faces who={[me, b.person]} size={64} />
    <div><h2>{t(b.years ? 'Tu e {name} fazem {time} de amizade' : 'Tu e {name} são amigos há {time}', { name: firstName(b.person.name), time: b.years ? plural(b.years, 'ano', 'anos') : plural(b.months ?? 1, 'mês', 'meses') })}</h2><p>{t('É hoje. Vê o que já viveram por cá.')}</p></div>
    <div><GoButton small to={`/nos/${b.person.id}`}>{t('Ver a vossa história')}</GoButton><Button small onClick={() => void chat(b.person.id)}>{t('Dizer olá')}</Button>{!i && <IconButton label={t('Esconder por hoje')} icon={X} size={18} onClick={close} />}</div>
  </div>)}</Card>;
}
