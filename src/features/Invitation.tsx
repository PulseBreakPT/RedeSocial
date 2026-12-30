import { Clock, Heart } from 'lucide-react';
import type { Comment, EventView, Post } from '../../core/types';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { saving, usePrefs } from '../lib/prefs';
import { clock, dayLabel, plural } from '../lib/util';
import { Go, Icon } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Photo } from '../ui/media';
import { seatsLeft } from './gather';

function Invite({ event: e, post }: { event: EventView; post: Post }) {
  const go = useDo('rsvp', { also: ['posts'] });
  const save = saving(usePrefs());
  const photo = e.cover && !post.media.length && !save ? e.cover : undefined;
  const on = e.mine === 'vou' || e.mine === 'espera';
  const action = e.queue ? t('{n}.º à espera', { n: e.queue }) : on ? t('Vou') : e.free === 0 ? t('Esperar vaga') : t('Guarda-me lugar');
  const more = [post.text.trim() !== e.name && e.name, e.place !== post.place && e.place].filter(Boolean).join(' · ');
  return <div className="convite">
    <Go to={`/eventos/${e.id}`} aria-label={`${e.name}, ${e.place}, ${dayLabel(e.at)}, ${clock(e.at)}`}>
      {more && <strong>{more}</strong>}
      <span className="convite-capa" data-foto={!!photo || undefined}>
        {photo && <Photo id={photo} />}
        <time dateTime={new Date(e.at).toISOString()}><Icon as={Clock} size={14} />{dayLabel(e.at)}, {clock(e.at)}</time>
      </span>
    </Go>
    <div className="convite-lugares">
      <Faces who={e.friends.slice(0, 3)} size={32} />
      <span>{seatsLeft(e) ?? plural(e.going, 'pessoa vai', 'pessoas vão')}</span>
      <button type="button" aria-pressed={on} disabled={go.isPending}
        onClick={() => go.mutate({ id: e.id, state: on ? 'nao' : 'vou' })}>
        <svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
          <path d="M5 26 3 3Q9 0 15 2l1 12M4 10Q10 7 15 9M4 15Q12 11 20 15v4Q11 16 5 19M20 17v9M15 18v6M9 19v5"/>
        </svg>{action}
      </button>
    </div>
  </div>;
}

function Like({ item }: { item: Comment }) {
  const like = useDo('react'), on = item.mine === 'gosto';
  return <button type="button" className="convite-gosto" aria-pressed={on} disabled={like.isPending}
    aria-label={t('Gosto no comentário de {name}', { name: item.author.name })}
    onClick={() => like.mutate({ id: item.id, ...(!on && { kind: 'gosto' as const }) })}>
    <Icon as={Heart} size={20} filled={on} />
  </button>;
}

export const invitation = { Invite, Like };
