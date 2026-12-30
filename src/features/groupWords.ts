import { PAGES, pageOf } from '../../core/paginas';
import type { Group } from '../../core/types';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { PRIVACY } from './people';

/** O que é e quanta gente lá está: numa página há seguidores, numa comunidade há membros. */
export const groupKind = (g: Group) => { const k = pageOf(g); return t(k ? PAGES[k] : PRIVACY[g.privacy]); };
export const groupCrowd = (g: Group) => (pageOf(g) ? plural(g.members, 'seguidor', 'seguidores') : plural(g.members, 'membro', 'membros'));
export const crowdSays = (g: Group) => (g.friends.length === 1 ? t(pageOf(g) ? 'segue' : 'está cá') : t(pageOf(g) ? 'seguem' : 'estão cá'));
