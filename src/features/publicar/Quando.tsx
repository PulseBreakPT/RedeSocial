// Quando sai a publicação, ao lado de quem a vê: já, a uma hora sugerida ou noutra à escolha.
import { CalendarClock, ChevronDown, Clock, SendHorizontal } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../lib/i18n';
import { moments } from '../../lib/moments';
import { fullDate, toLocal } from '../../lib/util';
import { Button, Icon } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Menu, Stack, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { When } from '../../ui/When';

/** Curta, para caber ao lado de quem vê: «sáb., 2/01, 11:00». */
const brief = (at: string) => new Date(at).toLocaleString(document.documentElement.lang || 'pt-PT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function Pick({ value, onPick, onClose }: { value: string; onPick: (v: string) => void; onClose: () => void }) {
  const [at, setAt] = useState(value), late = !!at && +new Date(at) < Date.now() + 6e4;
  return <Dialog title={t('Quando deve sair?')} onClose={onClose} foot={<Button variant="yes" disabled={!at || late} onClick={() => { onPick(at); onClose(); }}>{t('Marcar esta hora')}</Button>}><Stack gap={12}><When label={t('Dia e hora')} min={toLocal(Date.now() + 3e5)} value={at} onChange={setAt} /><Text kind="muted">{late ? t('Essa hora já passou.') : t('Até lá só tu a vês, no teu perfil, em Agendadas.')}</Text></Stack></Dialog>;
}
export function Quando({ value, onChange, fixed }: { value: string; onChange: (v: string) => void; /** Já está agendada: muda-se a hora, mas não se tira. */ fixed?: boolean }) {
  return <Menu label={t('Quando sai')} items={() => [!fixed && { label: t('Sai já'), icon: SendHorizontal, on: !value, run: () => onChange('') }, ...moments().map(([label, ts]) => ({ label, note: fullDate(ts), icon: Clock, on: !!value && +new Date(value) === ts, run: () => onChange(toLocal(ts)) })), { label: t('Outro dia e hora'), icon: CalendarClock, run: () => show((close) => <Pick value={value} onPick={onChange} onClose={close} />) }]}
    trigger={(open, on) => <button type="button" className="cp-hora" data-marcada={!!value || undefined} aria-haspopup="menu" aria-expanded={on} aria-label={`${t('Quando sai')}: ${value ? brief(value) : t('Sai já')}`} onClick={open}><Icon as={Clock} size={16} />{value ? brief(value) : t('Sai já')}<Icon as={ChevronDown} size={16} /></button>} />;
}
