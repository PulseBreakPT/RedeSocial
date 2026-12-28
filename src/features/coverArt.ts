import type { CSSProperties } from 'react';
import { COVER_KEYS, FIRST_COVER } from '../../core/covers';
import { saving } from '../lib/prefs';
import ria from '../art/ria.webp';
import grupo from '../art/grupo.webp';
import calcada from '../art/calcada.webp';
import esplanada from '../art/esplanada.webp';
import amigos from '../art/amigos.webp';
import mesa from '../art/mesa.webp';
import conversa from '../art/conversa.webp';
import concerto from '../art/concerto.webp';

// Só se aceitam imagens locais do catálogo. Nunca se introduz texto do perfil num URL.
const sources = { ria, grupo, calcada, esplanada, amigos, mesa, conversa, concerto };
const names = { ria: 'Ria Formosa', grupo: 'Dois cafés', calcada: 'Andorinha', esplanada: 'Esplanada', amigos: 'Amigos', mesa: 'À mesa', conversa: 'À beira-mar', concerto: 'Concerto' };
export const illustrations = COVER_KEYS.map((key, index) => ({ index: FIRST_COVER + index, name: names[key], src: sources[key] }));
export const scene = (key: typeof COVER_KEYS[number], withText = false) => coverStyle(FIRST_COVER + COVER_KEYS.indexOf(key), withText);
export const defaultCover = (group = false) => FIRST_COVER + (group ? 1 : 0);

export function coverStyle(index: number, withText = false, preview = false): CSSProperties | undefined {
  const item = illustrations[index - FIRST_COVER];
  if (!item || (!preview && saving())) return;
  const shade = withText ? 'linear-gradient(104deg, #061332e8, #071733a6 62%, #0717338c), ' : '';
  return { backgroundImage: shade + 'url("' + item.src + '")', backgroundPosition: 'center', backgroundSize: 'cover', '--mar': 0 } as CSSProperties;
}
