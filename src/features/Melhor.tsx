// O resultado mais parecido com o que se procurou, em grande: quem é, o que têm em comum e o gesto que se segue.
import './melhor.css';
import { MessageCircle } from 'lucide-react';
import type { Group, Person } from '../../core/types';
import { t } from '../lib/i18n';
import { ago, plural } from '../lib/util';
import { Avatar, Button, Card, Go, GoButton } from '../ui/controls';
import { Photo } from '../ui/media';
import { groupCrowd, groupKind } from './groupWords';
import { JoinButton } from './join';
import { paper } from './paper';
import { FriendButton, useOpenChat, With } from './people';
import { Verified } from './PostCard';

export function Melhor({ p, g }: { p?: Person | undefined; g?: Group | undefined }) {
  const chat = useOpenChat(), it = p ?? g;
  if (!it) return null;
  const to = p ? `/perfil/${p.handle}` : `/grupos/${g!.id}`, about = p ? p.bio : g!.about, small = p ? [`@${p.handle}`, p.work, p.city].filter(Boolean).join(', ') : `${groupKind(g!)}, ${groupCrowd(g!)}`;
  return <Card data-peca="preto" label={t('O mais parecido')}><div className="pz-melhor">
    <span aria-hidden className={`pz-chao ${paper(it.tone).paper}`}>{g?.cover && <Photo id={g.cover} alt="" />}</span>
    <Go to={to}><Avatar who={it} size={128} square={!p} presence={!!p} /><span><small>{t('O mais parecido')}</small><h2>{it.name}{p && <Verified on={p.verified} />}</h2><span>{small}</span></span></Go>
    {about && <p>{about}</p>}
    {p ? <span className="pz-nota">{p.friendship === 'amigo' ? p.online ? t('Está por cá') : p.lastSeen ? t('Visto {when}', { when: ago(p.lastSeen) }) : t('São amigos') : !!p.mutual && plural(p.mutual, 'amigo em comum', 'amigos em comum')}</span> : g!.friends.length > 0 && <With who={g!.friends} say={g!.friends.length === 1 ? t('está cá') : t('estão cá')} deck />}
    <div>{p ? p.friendship === 'amigo' ? <Button variant="primary" icon={MessageCircle} onClick={() => void chat(p.id)}>{t('Mensagem')}</Button> : <FriendButton who={p} /> : !g!.joined && <JoinButton group={g!} />}<GoButton to={to}>{p ? t('Ver perfil') : t('Ver a comunidade')}</GoButton></div>
  </div></Card>;
}
