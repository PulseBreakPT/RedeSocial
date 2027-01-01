// Manter o dedo numa mensagem abre a roda por cima dela: as reações num arco, e o resto do que se lhe pode fazer.
import { Plus } from 'lucide-react';
import { t } from '../../lib/i18n';
import { arco } from '../../ui/arco';
import type { Items, Quick } from '../../ui/Menu';
import { show } from '../../ui/modal';
import { Roda } from '../../ui/Roda';

export interface Alvo { bolha: HTMLElement; minha: boolean; reagir: Exclude<Quick, false | undefined> | false; menu: Items }
export const abrirFoco = (alvo: Alvo) => show((close) => <Foco alvo={alvo} onClose={close} />);
export function Foco({ alvo, onClose }: { alvo: Alvo; onClose: () => void }) {
  const r = alvo.bolha.getBoundingClientRect(), cima = Math.max(0, r.top), baixo = Math.min(innerHeight, r.bottom);
  // A reação sai da roda e vai pousar na mensagem.
  const quick = alvo.reagir && alvo.reagir.map((q) => ({ ...q, run: () => { const b = alvo.bolha.getBoundingClientRect(); if (!q.on && q.icon !== Plus) arco(document.querySelector('.rd-b[data-vivo] svg'), { left: alvo.minha ? b.right - 48 : b.left + 8, top: b.bottom - 8, width: 32, height: 24 }); q.run(); } }));
  return <Roda at={{ x: r.left, y: cima, w: r.width, h: Math.max(0, baixo - cima) }} label={t('Opções da mensagem')} items={alvo.menu} quick={quick} onClose={onClose} />;
}
