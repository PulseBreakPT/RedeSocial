// Fotografias e vídeos da tua gente, numa fila a meio do Início. Sem pelo menos três, não aparece.
import './shots.css';
import { Heart, Play } from 'lucide-react';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { count, firstName } from '../lib/util';
import { Avatar, Card, Go, GoButton, Heading, Icon } from '../ui/controls';
import { Pad } from '../ui/kit';
import { Photo, Still } from '../ui/media';

export function Shots() {
  const { data } = useGet('getShots'); if (!data || data.length < 3) return null;
  return <Card label={t('Fotografias e vídeos')}><Pad><Heading action={<GoButton small variant="text" to="/explorar?ver=fotos">{t('Ver mais')}</GoButton>}>{t('Fotografias e vídeos')}</Heading></Pad>
    <ul className="f-fila">{data.map((p) => { const m = p.media.find((k) => k.kind !== 'audio' && k.kind !== 'ficheiro')!; return <li key={p.id}><Go to={`/p/${p.id}`} className="f-foto" aria-label={t(m.kind === 'video' ? 'Vídeo de {name}' : 'Fotografia de {name}', { name: p.author.name })}>
      {m.kind === 'video' ? <Still m={m} /> : <Photo id={m.id} tom={m.tom} alt="" filter={m.filter} />}{m.kind === 'video' && <Icon as={Play} size={20} filled />}
      <small><Avatar who={p.author} size={24} /><b>{firstName(p.author.name)}</b>{!!p.likes && <span><Icon as={Heart} size={14} filled />{count(p.likes)}</span>}</small></Go></li>; })}</ul></Card>;
}
