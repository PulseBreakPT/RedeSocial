import { useGet } from '../api/queries';
import { firstName } from '../lib/util';
import { t } from '../lib/i18n';
import { Avatar } from '../ui/controls';
import { INK } from './rows';
import { useOpenChat } from './people';
import './desk.css';

/** Os amigos que estão por cá: um toque na cara abre a conversa. */
export function Near({ title, small, pick }: { title?: string; small?: boolean; /** Em vez de abrir a conversa ao lado. */ pick?: (who: string) => void }) {
  const { data } = useGet('getPeople'), chat = useOpenChat(), list = data?.filter((p) => p.friendship === 'amigo' && p.online).slice(0, small ? 12 : 6) ?? [];
  if (!list.length) return null;
  return <div className={small ? 'd-perto d-curto' : 'd-perto'} style={INK}>{title && <h3>{title}</h3>}<ul aria-label={title ?? t('Amigos que estão por cá')}>{list.map((p) => <li key={p.id}><button type="button" aria-label={t('Falar com {name}, que está por cá', { name: p.name })} onClick={() => (pick ? pick(p.id) : void chat(p.id))}><Avatar who={p} size={small ? 48 : 64} presence /><span>{firstName(p.name)}</span></button></li>)}</ul></div>;
}
