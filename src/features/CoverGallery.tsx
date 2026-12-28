import { useState } from 'react';
import type { CoverKey } from '../../core/covers';
import { t } from '../lib/i18n';
import { illustrations } from './coverArt';
import { mini } from './mini';

const names: Record<CoverKey, string> = {
  ria: 'Ria Formosa', grupo: 'Dois cafés', calcada: 'Andorinha', esplanada: 'Esplanada',
  amigos: 'Amigos', mesa: 'À mesa', conversa: 'À beira-mar', concerto: 'Concerto',
  janelas: 'Varandas', papel: 'Papel', azul: 'Azul', grafite: 'Grafite',
  'cafes-papel': 'Café · Papel', 'cafes-azul': 'Café · Azul', 'cafes-grafite': 'Café · Grafite',
  'barco-papel': 'Barco · Papel', 'barco-azul': 'Barco · Azul', 'barco-grafite': 'Barco · Grafite',
  'andorinha-papel': 'Carta · Papel', 'andorinha-azul': 'Carta · Azul', 'andorinha-grafite': 'Carta · Grafite',
  'cadeira-papel': 'Sesta · Papel', 'cadeira-azul': 'Sesta · Azul', 'cadeira-grafite': 'Sesta · Grafite',
};
const groups = [
  { title: 'Cenas', items: illustrations.slice(0, 9) },
  { title: 'Motivos', items: illustrations.slice(12) },
  { title: 'Calçada', items: illustrations.slice(9, 12) },
];

export function CoverGallery({ floor, busy, choose }: { floor: number; busy: boolean; choose: (value: number) => void }) {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(() => groups.find((g) => g.items.some((x) => x.index === floor)) ?? groups[0]);
  return <details className="x-ilustracoes" onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>{t('Capas da Lusorae')}</summary>
    {open && <>
      <div role="group" className="x-categorias" aria-label={t('Tipo de capa')}>
        {groups.map((g) => <button key={g.title} type="button" aria-pressed={g === group} onClick={() => setGroup(g)}>{t(g.title)}</button>)}
      </div>
      <div role="group" className="x-galeria" aria-label={t(group.title)}>
        {group.items.map(({ index, key }) => <button key={key} type="button" disabled={busy}
          aria-pressed={floor === index} onClick={() => choose(index)}>
          <img alt="" src={mini(key)} width={240} height={112} loading="lazy" decoding="async" />
          <span>{t(names[key])}</span>
        </button>)}
      </div>
    </>}
  </details>;
}
