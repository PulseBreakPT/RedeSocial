// Manter o dedo numa mensagem abre o menu encostado a ela: as reações em cima, e o resto do que se lhe pode fazer.
import { Plus } from 'lucide-react';
import { t } from '../../lib/i18n';
import { arco } from '../../ui/arco';
import type { Items, Quick } from '../../ui/Menu';
import { show } from '../../ui/modal';
import { Liquido } from '../../ui/Liquido';

export interface Alvo { /** Onde está o dedo: é daí que o menu nasce. */ x: number; y: number; bolha: HTMLElement; minha: boolean; reagir: Exclude<Quick, false | undefined> | false; menu: Items }
export const abrirFoco = (alvo: Alvo) => show((close) => <Foco alvo={alvo} onClose={close} />);
export function Foco({ alvo, onClose }: { alvo: Alvo; onClose: () => void }) {
  // A reação sai do menu e vai pousar na mensagem.
  const quick = alvo.reagir && alvo.reagir.map((q) => ({ ...q, run: () => { const b = alvo.bolha.getBoundingClientRect(); if (!q.on && q.icon !== Plus) arco(document.querySelector('.lm-q[data-vivo] svg'), { left: alvo.minha ? b.right - 48 : b.left + 8, top: b.bottom - 8, width: 32, height: 24 }); q.run(); } }));
  // A mensagem fica à vista: o menu põe-se por baixo ou por cima dela. Só numa muito alta é que nasce mesmo do dedo.
  const r = alvo.bolha.getBoundingClientRect(), cabe = r.height > 0 && r.height < innerHeight * .4, y = cabe ? r.top - 8 : alvo.y;
  return <Liquido at={{ x: alvo.x, y, w: 0, h: cabe ? r.height + 16 : 0 }} label={t('Opções da mensagem')} items={alvo.menu} quick={quick} onClose={onClose} />;
}
