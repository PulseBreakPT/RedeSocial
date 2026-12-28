import type { StoryArt } from '../../core/storyBackgrounds';
import { saving } from '../lib/prefs';
import { mini } from './mini';

const originals = import.meta.glob<string>('../art/verticais/*.webp', { eager: true, import: 'default' });

export function scenery(id: StoryArt, preview = false) {
  const file = preview || saving() ? mini('h-' + id) : originals['../art/verticais/' + id + '.webp'];
  return 'url("' + file + '")';
}
