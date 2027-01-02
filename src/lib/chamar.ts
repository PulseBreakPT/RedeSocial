import { toast } from '../ui/toast';
import { t } from './i18n';
import { absolute } from './util';

/** O convite de quem já cá está. A janela de partilha é a do site e só chega quando se pede. */
export const callPeople = (me: { handle: string }) => void import('../features/ShareDialog').then((m) => m.openShareLink(absolute(`/entrar?convite=${me.handle}`), t('Anda ter comigo ao Lusorae')), () => toast(t('Não deu para abrir o convite. Tenta outra vez.')));
