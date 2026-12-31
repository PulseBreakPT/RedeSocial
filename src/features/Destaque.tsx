// O que abre o Explorar: uma publicação em grande e as outras à espera ao lado. No telemóvel passam-se com o dedo.
import './destaque.css';
import { Clapperboard, EyeOff, Heart, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import type { Post } from '../../core/types';
import { t } from '../lib/i18n';
import { ago, clip, count } from '../lib/util';
import { Avatar, Card, Go, Icon } from '../ui/controls';
import { Photo } from '../ui/media';
import { paper } from './paper';

/** O que se lê e o que se vê de cada uma. O que pode incomodar vem tapado, tal como no mosaico. */
const face = (p: Post) => {
  const shut = p.sensitive, photo = shut ? undefined : p.media.find((m) => m.kind === 'foto');
  return { shut, photo, text: clip(shut ? p.warn || t('Pode incomodar alguém') : p.text || p.words?.lines.join(' ') || p.event?.name || photo?.alt?.trim() || t('Publicação de {name}', { name: p.author.name }), 180) };
};
export function Destaque({ posts }: { posts: Post[] }) {
  const [on, setOn] = useState(0), now = Math.min(on, posts.length - 1);
  return <Card data-peca="preto mural" label={t('Em destaque')}><div className="ex-palco">
    <ul className="ex-cena">{posts.map((p, i) => { const { shut, photo, text } = face(p); return <li key={p.id} data-on={i === now || undefined}>
      <Go to={p.short ? `/videos?v=${p.id}` : `/p/${p.id}`} aria-label={`${p.author.name}: ${text}`} data-letra={text.length < 60 ? 'grande' : text.length < 120 ? 'media' : undefined} data-foto={!!photo || undefined} {...(!photo && !shut && p.words && { 'data-cor': '', className: paper(p.words.tone).paper })}>
        {photo && <span className="ex-foto"><Photo id={photo.id} alt="" filter={photo.filter} /></span>}
        <span className="ex-quem"><Avatar who={p.author} size={40} /><span><b>{p.author.name}</b><small>{ago(p.at)}</small></span>{(shut || p.short) && <Icon as={shut ? EyeOff : Clapperboard} />}</span>
        <strong>{text}</strong>
        <span className="ex-conta">{!!p.likes && <span><Icon as={Heart} size={18} />{count(p.likes)}</span>}{p.commentCount > 0 && <span><Icon as={MessageCircle} size={18} />{count(p.commentCount)}</span>}</span>
      </Go></li>; })}</ul>
    <div className="ex-lista" role="group" aria-label={t('Escolher o destaque')}>{posts.map((p, i) => { const { photo, text } = face(p); return <button key={p.id} type="button" aria-pressed={i === now} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOn(i); }} onClick={() => setOn(i)}>
      <Avatar who={p.author} size={32} /><span><b>{p.author.name}</b><small>{text}</small></span>{photo && <i><Photo id={photo.id} alt="" filter={photo.filter} /></i>}</button>; })}</div>
  </div></Card>;
}
