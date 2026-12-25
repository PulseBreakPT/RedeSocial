import { Check, Hash, Plus } from 'lucide-react';
import { useParams } from 'react-router';
import { useDo, useGet } from '../api/queries';
import { Aside, With } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { Button, Empty, GoButton } from '../ui/controls';
import { toast } from '../ui/toast';

export default function Tag() {
  const tag = useParams().tag!, { data } = useGet('getTag', { tag }), on = !!data?.following, go = useDo('followTag', { also: ['me'], done: (_, i) => { if (i.on) toast(t('Vais ver mais de #{tag} no Início.', { tag }), { to: '/explorar' }); } });
  return <Page title={`#${tag}`} sub={!!data?.posts && <>{plural(data.posts, 'publicação', 'publicações')} · {plural(data.people, 'pessoa', 'pessoas')}<With who={data.friends} say={data.friends.length === 1 ? t('já a usou') : t('já a usaram')} deck /></>} actions={<><Button variant={on ? 'secondary' : 'primary'} icon={on ? Check : Plus} aria-pressed={on} disabled={!data || go.isPending} onClick={() => go.mutate({ tag, on: !on })}>{on ? t('A seguir') : t('Seguir')}</Button><Button onClick={() => openComposer('texto', { text: `#${tag} ` })}>{t('Publicar')}</Button></>}><Columns side={<Aside />}><Posts key={tag} input={{ tag }} empty={<Empty icon={Hash} title={t('Ainda ninguém usou esta etiqueta')} action={<GoButton to={`/pesquisa?q=${encodeURIComponent(tag)}`}>{t('Procurar “{q}”', { q: tag })}</GoButton>}>{t('Podes ser a primeira pessoa.')}</Empty>} /></Columns></Page>;
}
