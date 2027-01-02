// Por baixo do que se escreve, uma ajuda de cada vez: o que a caixa percebeu e um botão para o fazer. Quem diz que não já não ouve falar disso nesta publicação.
import { CalendarPlus, ChartNoAxesColumn, CircleHelp, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { t } from '../../lib/i18n';
import { clock, dayLabel } from '../../lib/util';
import { Button, Icon, IconButton } from '../../ui/controls';
import { perceive, type Percebido } from './percebe';
import './percebi.css';

const ICON = { encontro: CalendarPlus, sondagem: ChartNoAxesColumn, pergunta: CircleHelp };
const say = (k: Percebido) => (k.kind === 'encontro' ? [t('Estás a combinar alguma coisa?'), `${dayLabel(k.at)}, ${clock(k.at)}`, t('Marcar encontro')] : k.kind === 'sondagem' ? [t('Queres que votem?'), k.options.join(' · '), t('Fazer sondagem')] : [t('É uma pergunta?'), t('Podes escolher a melhor resposta.'), t('Fazer pergunta')]) as [string, string, string];
export function Percebi({ text, skip, onTake }: { text: string; /** O que já está na publicação. */ skip: Percebido['kind'][]; onTake: (k: Percebido) => void }) {
  const [found, set] = useState<Percebido>(), [no, setNo] = useState<Percebido['kind'][]>([]);
  // Espera que se pare de escrever, para não saltar a cada letra.
  useEffect(() => { const k = setTimeout(() => set(perceive(text, Date.now())), 500); return () => clearTimeout(k); }, [text]);
  const k = found && !skip.includes(found.kind) && !no.includes(found.kind) ? found : undefined, [title, what, act] = k ? say(k) : ['', '', ''];
  return <div role="status" className="o-percebi-lugar">{k && <div className="o-percebi" key={k.kind}><i><Icon as={ICON[k.kind]} size={20} /></i><span><b>{title}</b><small>{what}</small></span><Button small variant="primary" onClick={() => onTake(k)}>{act}</Button><IconButton label={t('Agora não')} icon={X} size={18} onClick={() => setNo([...no, k.kind])} /></div>}</div>;
}
