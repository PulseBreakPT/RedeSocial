// Uma falha na ligação diz-se logo, e diz-se também quando passa: quem está à conversa não fica a adivinhar.
import { Unplug, VideoOff, Wifi, WifiOff } from 'lucide-react';
import type { Room } from '../../../core/types';
import { t } from '../../lib/i18n';
import { setVideo, type Session } from '../../lib/rtc';
import { Icon } from '../../ui/controls';
import './estado.css';
import { usePhase, type Phase } from './ligacao';

const SAYS: Partial<Record<Phase, [typeof Wifi, string]>> = { fraca: [Wifi, 'A ligação está fraquinha.'], voltar: [Unplug, 'A ligação falhou. Estamos a tentar voltar…'], voltaste: [Wifi, 'Voltaste! Já se ouvem outra vez.'], 'sem-rede': [WifiOff, 'Estás sem rede. Assim que voltar, a chamada continua.'] };
export function Estado({ now, room }: { now: Session; room: Room }) {
  const { phase } = usePhase(now, room), says = SAYS[phase];
  return <div role="status" className="ch-estado" data-fase={phase}>{says && <span><Icon as={says[0]} size={16} />{t(says[1])}{phase === 'fraca' && now.video && <button type="button" onClick={() => void setVideo(false)}><Icon as={VideoOff} size={16} />{t('Ficar só com voz')}</button>}</span>}</div>;
}
