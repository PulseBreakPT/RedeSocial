// O que se faz aqui, mostrado com as próprias peças do site em vez de prometido por escrito.
import { Lock } from 'lucide-react';
import { useState } from 'react';
import type { Reaction } from '../../../core/types';
import { locale, t } from '../../lib/i18n';
import { KINDS, REACTION } from '../../lib/reactions';
import { Icon } from '../../ui/controls';
import { lupa } from '../../ui/lupa';
import { INK } from '../ink';
import './pecas.css';

export function Vitrina() {
  const [on, setOn] = useState<Reaction>(), sat = new Date(); sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7 || 7));
  return <ul className="pc-vitrina" style={INK}>
    <li><div className="pc-fala" aria-hidden>{['Quem vem jantar no sábado?', 'Eu. Levo a sobremesa.', 'Já somos seis.'].map((k) => <span key={k}>{t(k)}</span>)}</div><div><h3>{t('Conversar')}</h3><p>{t('Mensagens, chamadas e comentários no mesmo sítio.')}</p></div></li>
    <li><div className="pc-data" aria-hidden>{sat.toLocaleString(locale, { weekday: 'short' })}<b>{sat.getDate()}</b>{sat.toLocaleString(locale, { month: 'short' })}</div><div><h3>{t('Combinar')}</h3><p>{t('Marca-se o encontro e cada um diz se vai.')}</p></div></li>
    <li><span className="pc-tranca" aria-hidden><Icon as={Lock} size={28} /></span><div><h3>{t('Escolher quem vê')}</h3><p>{t('As contas novas começam privadas.')}</p></div></li>
    <li><div className="pc-reage" role="group" aria-label={t('Experimenta as reações')} onPointerMove={(e) => lupa(e.currentTarget, e.clientX)} onPointerLeave={(e) => lupa(e.currentTarget)}>{KINDS.map((k) => <button key={k} type="button" aria-pressed={on === k} aria-label={t(REACTION[k][0])} onClick={() => setOn(on === k ? undefined : k)}><Icon as={REACTION[k][1]} size={36} /></button>)}</div><div><h3>{t('Reagir')}</h3><p>{on ? t('Escolheste «{name}». Ninguém vê, é só para experimentares.', { name: t(REACTION[on][0]) }) : t('Passa por cima e escolhe. Aqui não conta.')}</p></div></li>
  </ul>;
}
