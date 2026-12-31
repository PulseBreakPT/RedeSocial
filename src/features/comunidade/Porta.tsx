// Quem dá com a comunidade, quem lê e como se entra: as três coisas que mudam com cada escolha, ditas antes de a fazer.
import { DoorOpen, Eye, EyeOff, Globe, Lock, Search, type LucideIcon } from 'lucide-react';
import type { GroupRow } from '../../../core/types';
import { t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';
import { INK } from '../ink';
import './criar.css';

type Kind = GroupRow['privacy'];
const DOORS: [Kind, LucideIcon, string, string, string, string][] = [
  ['publico', Globe, 'Pública', 'Para conhecer gente nova', 'Toda a gente a encontra', 'Toda a gente lê o que se publica'],
  ['privado', Lock, 'Privada', 'Para um grupo com conversa sua', 'Toda a gente a encontra', 'Só lê quem é da comunidade'],
  ['secreto', EyeOff, 'Secreta', 'Só entre quem vocês chamarem', 'Só dá com ela quem for convidado', 'Só lê quem é da comunidade'],
];
export function Porta({ value, ask, onChange }: { value: Kind; /** Alguém responde a cada pedido. */ ask: boolean; onChange: (v: Kind) => void }) {
  return <fieldset className="g-porta" style={INK}><legend>{t('Privacidade')}</legend>{DOORS.map(([k, icon, name, why, find, read]) => { const on = k === value; return <label key={k} data-on={on || undefined}>
    <input type="radio" name="privacidade" value={k} checked={on} onChange={() => onChange(k)} /><i aria-hidden><Icon as={icon} size={20} /></i><span><b>{t(name)}</b><small>{t(why)}</small></span>
    {on && <ul>{([[Search, find], [Eye, read], [DoorOpen, k === 'secreto' ? 'Entra quem aceitar o convite' : ask || k === 'privado' ? 'Quem cuida da casa aceita cada pedido' : 'Entra quem quiser, sem pedir']] as [LucideIcon, string][]).map(([As, say]) => <li key={say}><Icon as={As} size={16} />{t(say)}</li>)}</ul>}
  </label>; })}</fieldset>;
}
