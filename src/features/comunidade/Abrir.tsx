// Por onde se entra na comunidade: pelas publicações ou pelas conversas.
import { LayoutGrid, MessagesSquare } from 'lucide-react';
import { t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';
import { INK } from '../ink';
import './criar.css';

export type Abre = 'publicacoes' | 'conversa';
const WAYS = [['publicacoes', LayoutGrid, 'Publicações', 'Para mostrar, perguntar e guardar. Cada coisa tem os seus comentários.'], ['conversa', MessagesSquare, 'Conversa', 'Para estar à conversa. Abre nos canais, com quem por cá anda ao lado.']] as const;
export function Abrir({ value, onChange }: { value: Abre; onChange: (v: Abre) => void }) {
  return <fieldset className="g-porta" style={INK}><legend>{t('Por onde se entra')}</legend>{WAYS.map(([k, icon, name, why]) => <label key={k} data-on={k === value || undefined}><input type="radio" name="abre" value={k} checked={k === value} onChange={() => onChange(k)} /><i aria-hidden><Icon as={icon} size={20} /></i><span><b>{t(name)}</b><small>{t(why)}</small></span></label>)}</fieldset>;
}
