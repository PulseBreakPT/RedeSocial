// O que fui deixando pelo Lusorae, dia a dia: o que gostei e vi em quadros, o que escrevi em falas.
import './rasto.css';
import { Eye, Trash2, X } from 'lucide-react';
import type { Activity, Post } from '../../core/types';
import { t } from '../lib/i18n';
import { REACTION } from '../lib/reactions';
import { ago, clip, firstName } from '../lib/util';
import { Avatar, Go, Icon, IconButton } from '../ui/controls';
import { Photo } from '../ui/media';
import { paper } from './paper';

interface Props { list: Activity[]; drop: (id: string) => void; busy: boolean }
const words = (p: Post) => (p.sensitive ? p.warn || t('Pode incomodar alguém') : p.text || p.words?.lines.join(' ') || p.poll?.options.map((o) => o.label).join(', ') || p.event?.name || t(p.media.length ? 'Fotografia ou vídeo' : 'Publicação'));
const to = (p: Post) => (p.short ? `/videos?v=${p.id}` : `/p/${p.id}`);

export const Seen = ({ list, drop, busy, label }: Props & { label: string }) => <ul className="ac-quadros">{list.map((i) => {
  const p = i.post, photo = p && !p.sensitive ? p.media.find((m) => m.kind === 'foto') : undefined, seal = i.reaction && <i data-gosto={i.reaction === 'gosto' || undefined}><Icon as={REACTION[i.reaction][1]} size={15} filled={i.reaction === 'gosto'} /></i>;
  return <li key={i.id}>{p
    ? <Go to={to(p)} data-foto={!!photo || undefined} {...(!photo && !p.sensitive && p.words && { 'data-cor': '', className: paper(p.words.tone).paper })}>{photo && <span className="ac-foto"><Photo id={photo.id} alt={photo.alt ?? ''} filter={photo.filter} /></span>}<strong>{clip(words(p), 110)}</strong><span className="ac-de"><Avatar who={p.author} size={24} /><b>{firstName(p.author.name)}</b>{seal}<small>{ago(i.at)}</small></span></Go>
    : <span className="ac-foi">{seal || <Icon as={Eye} />}<span>{t('A publicação já não está cá.')}</span><small>{ago(i.at)}</small></span>}<IconButton label={label} icon={X} size={16} disabled={busy} onClick={() => drop(i.id)} /></li>;
})}</ul>;

export const Said = ({ list, drop, busy }: Props) => <ul className="ac-falas">{list.map(({ id, at, post: p, comment }) => <li key={id}>
  {p ? <Go to={to(p)} className="ac-cita"><Avatar who={p.author} size={32} /><span><b>{p.author.name}</b><span>{clip(words(p), 160)}</span></span></Go> : <span className="ac-cita"><span>{t('A publicação já não está cá.')}</span></span>}
  <span className="ac-minha"><IconButton label={t('Apagar')} icon={Trash2} size={18} disabled={busy} onClick={() => drop(id)} /><span><span>{comment?.text}</span><small>{ago(at)}</small></span></span>
</li>)}</ul>;
