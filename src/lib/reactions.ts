import { BicepsFlexed, Frown, Heart, HeartHandshake, Laugh, PartyPopper, type LucideIcon } from 'lucide-react';
import { REACTIONS, type Reaction } from '../../core/types';
export const REACTION: Record<Reaction, [string, LucideIcon]> = { gosto: ['Gosto', Heart], adoro: ['Adoro', HeartHandshake], riso: ['Que riso', Laugh], uau: ['Uau', PartyPopper], triste: ['Triste', Frown], forca: ['Força', BicepsFlexed] };
export const KINDS = REACTIONS;
export const topKinds = (counts: Partial<Record<Reaction, number>>) => KINDS.filter((k) => counts[k]).sort((a, b) => counts[b]! - counts[a]!).slice(0, 3);
