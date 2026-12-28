import type { CSSProperties } from 'react';
import { COVER_KEYS, FIRST_COVER, type CoverKey } from '../../core/covers';
import { saving } from '../lib/prefs';

// A lista é fechada durante o build. A rede só recebe o identificador numérico.
const files = import.meta.glob<string>(['../art/{ria,grupo,calcada,esplanada,amigos,mesa,conversa,concerto}.webp', '../art/capas/*.webp'], { eager: true, import: 'default', query: '?no-inline' });
export const illustrations = COVER_KEYS.map((key, i) => {
  // Manter cada motivo inteiro, mesmo quando a capa passa de um cartão a um ecrã largo.
  const [subject, pattern] = key.split('-');
  const src = files['../art/' + key + '.webp'] ?? files['../art/capas/' + (pattern ?? key) + '.webp'];
  const motif = pattern && files['../art/capas/' + subject + '.webp'];
  return { key, index: FIRST_COVER + i, src, motif };
});
export const scene = (key: CoverKey, withText = false) => coverStyle(FIRST_COVER + COVER_KEYS.indexOf(key), withText);
export const defaultCover = () => FIRST_COVER;
const byTopic = new Map<string, CoverKey>([
  ['casa', 'cadeira-papel'], ['comida', 'cafes-papel'], ['musica', 'janelas'], ['fotografia', 'ria'],
  ['natureza', 'barco-azul'], ['viagens', 'andorinha-papel'], ['livros', 'cadeira-azul'], ['tecnologia', 'calcada'],
]);
export const groupCover = (topic = '') => FIRST_COVER + COVER_KEYS.indexOf(byTopic.get(topic.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')) ?? 'grupo');

export function coverStyle(index: number, withText = false, preview = false): CSSProperties | undefined {
  const item = illustrations[index - FIRST_COVER];
  if (!item?.src || (!preview && saving())) return;
  const shade = withText ? 'linear-gradient(104deg, #061332e8, #071733a6 62%, #07173352)' : 'none';
  const base = 'url("' + item.src + '")';
  return {
    backgroundImage: item.motif ? shade + ', url("' + item.motif + '"), ' + base : shade + ', ' + base,
    backgroundPosition: item.motif ? 'center, 79% center, center' : 'center',
    backgroundSize: item.motif ? 'cover, auto 76%, cover' : 'cover',
    backgroundRepeat: 'no-repeat', '--mar': 0,
  } as CSSProperties;
}
