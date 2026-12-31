// As portas dos formulários grandes: cada um só se descarrega quando se abre.
import type { Group, Me } from '../../core/types';
import { t } from '../lib/i18n';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

const missed = () => toast(t('Não deu para abrir. Vê se tens rede e tenta outra vez.'));
export const openEditProfile = (me: Me) => void import('./profile-form').then(({ EditProfile }) => show((close) => <EditProfile me={me} onClose={close} />), missed);
export const openChanges = () => void import('./profile-form').then(({ Changes }) => show((close) => <Changes onClose={close} />), missed);
export const openGroupForm = (g?: Group, done?: (id: string) => void, name = '', page = false) => void import('./group-form').then(({ GroupForm }) => show((close) => <GroupForm g={g} page={page} name={name} done={done} onClose={close} />), missed);
export const newChat = (go: (id: string) => void) => void import('./new-chat').then(({ NewChat }) => show((close) => <NewChat go={go} onClose={close} />), missed);
/** O formulário do encontro. A página da comunidade e a conversa só o trazem quando alguém marca um. */
export const openEventForm = (...a: Parameters<typeof import('./event-form').openEventForm>) => void import('./event-form').then((m) => m.openEventForm(...a), missed);
/** Começar em direto: a página dos diretos só vem quando se carrega no botão. */
export const openLive = (...a: Parameters<typeof import('../pages/Live').newLive>) => void import('../pages/Live').then((m) => m.newLive(...a), missed);
