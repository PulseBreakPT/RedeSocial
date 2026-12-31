// Comunidades em leque: uma aberta de cada vez e as outras à espreita. Abre-se com o rato, com o dedo ou com o teclado.
import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import type { Group } from '../../../core/types';
import { t } from '../../lib/i18n';
import { Avatar, GoButton, PAPERS } from '../../ui/controls';
import { Photo } from '../../ui/media';
import { coverStyle } from '../coverArt';
import { groupCrowd } from '../groupWords';
import { INK } from '../ink';
import { JoinButton } from '../join';
import './pecas.css';

export function Leque({ groups }: { groups: Group[] }) {
  const [on, setOn] = useState(groups[0]?.id);
  return <ul className="pc-leque" style={INK}>{groups.map((g) => { const open = g.id === on; return <li key={g.id} data-aberta={open || undefined} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOn(g.id); }}>
    <span aria-hidden className={`pc-fundo ${stylex.props(PAPERS[g.tone] ?? PAPERS[0]).className}`} {...(!g.cover && { 'data-mar': 'capa', style: coverStyle(g.floor ?? -1, true) })}>{g.cover && <Photo id={g.cover} />}</span>
    <button type="button" aria-expanded={open} aria-label={g.name} onClick={() => setOn(g.id)}><Avatar who={g} size={40} square /><em>{g.name}</em></button>
    <div inert={!open}><b>{g.name}</b><small>{groupCrowd(g)}</small><p>{g.about || g.topic}</p><span><GoButton small to={`/grupos/${g.id}`}>{t('Ver')}</GoButton>{!g.joined && <JoinButton group={g} small />}</span></div>
  </li>; })}</ul>;
}
