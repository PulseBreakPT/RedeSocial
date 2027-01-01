import { t } from '../lib/i18n';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

/** A lista de emojis do site, que só chega quando se abre. `stay`: fica aberta, para se escolherem vários. */
export const openEmojis = (pick: (e: string) => void, stay?: boolean) => void import('./Emojis').then(({ EmojiPick }) => show((close) => <EmojiPick onPick={(e) => { pick(e); if (!stay) close(); }} onClose={close} />), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.')));
