// Voltar ao fim da conversa, a saber o que lá está à espera; e, ao abrir, subir até onde ficaram as novas.
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { Message } from '../../../core/types';
import { t } from '../../lib/i18n';
import { firstName, plural } from '../../lib/util';
import { Avatar, Icon } from '../../ui/controls';

export function AoFundo({ novas, ultima, ir }: { novas: number; /** A última que chegou enquanto se lia mais acima. */ ultima?: Message | undefined; ir: () => void }) {
  const diz = novas ? plural(novas, 'nova', 'novas') : '';
  return <button type="button" className="b-fundo" data-novas={novas || undefined} aria-label={diz ? t('Ir para o fim, {novas}', { novas: diz }) : t('Ir para o fim')} onClick={ir}>{novas > 0 && ultima && <><Avatar who={ultima.from} size={24} /><span><b>{firstName(ultima.from.name)}</b>{diz}</span></>}<Icon as={ArrowDown} size={20} /></button>;
}
export const Acima = ({ novas, ir }: { novas: number; ir: () => void }) => <button type="button" className="b-acima" onClick={ir}><Icon as={ArrowUp} size={16} />{plural(novas, 'mensagem nova', 'mensagens novas')}</button>;
