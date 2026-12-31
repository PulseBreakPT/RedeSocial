// O bilhete de quem vai: o talão com o dia, o lugar e a hora. Se a data mudou, a de antes fica riscada por baixo da nova.
import { CalendarPlus, QrCode } from 'lucide-react';
import type { EventView } from '../../../core/types';
import { locale, t } from '../../lib/i18n';
import { fullDate } from '../../lib/util';
import { Button } from '../../ui/controls';
import './pecas.css';

export function Bilhete({ e, calendar, qr }: { e: EventView; calendar: () => void; qr: () => void }) {
  const d = new Date(e.at), part = (o: Intl.DateTimeFormatOptions) => d.toLocaleString(locale, o), facts: [string, string][] = [[t('Hora'), part({ hour: '2-digit', minute: '2-digit' })], ...(e.place ? [[t('Onde'), e.place] as [string, string]] : []), [t('Quem organiza'), e.host.name]];
  return <section className="pc-bilhete" aria-label={t('O teu bilhete')}><div><div className="pc-talao"><span>{part({ weekday: 'long' })}</span><b>{d.getDate()}</b><span>{part({ month: 'long' })}</span></div>
    <div className="pc-lugar"><b>{e.name}</b><dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{!!e.was && e.was !== e.at && <small>{t('Era')} <s>{fullDate(e.was)}</s></small>}<div><Button small icon={CalendarPlus} onClick={calendar}>{t('Pôr no calendário')}</Button><Button small icon={QrCode} onClick={qr}>{t('Código QR')}</Button></div></div></div></section>;
}
