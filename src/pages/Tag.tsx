import { Hash } from 'lucide-react';
import { useParams } from 'react-router';
import { useDo, useGet } from '../api/queries';
import { Aside } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { Button, Empty } from '../ui/controls';

export default function Tag() {
  const tag = useParams().tag!, { data: trends } = useGet('getTrends'), { data: tuning } = useGet('getTuning'), hot = trends?.find((x) => x.tag === tag), on = (tuning?.topics.find((x) => x.name === tag)?.choice ?? 0) > 0, tune = useDo('tune', { also: ['me'] });
  return <Page title={`#${tag}`} sub={hot && t('{n}, em alta agora', { n: plural(hot.posts, 'publicação', 'publicações') })} actions={<><Button aria-pressed={on} onClick={() => tune.mutate({ topic: tag, choice: on ? 0 : 1 })}>{on ? t('A seguir') : t('Seguir')}</Button><Button variant="primary" onClick={() => openComposer('texto', { text: `#${tag} ` })}>{t('Publicar')}</Button></>}><Columns side={<Aside />}><Posts key={tag} input={{ tag }} empty={<Empty icon={Hash} title={t('Ainda ninguém usou esta etiqueta')}>{t('Podes ser a primeira pessoa.')}</Empty>} /></Columns></Page>;
}
