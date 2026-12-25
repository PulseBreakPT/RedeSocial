import { Check, Hash, Plus } from 'lucide-react';
import { useParams } from 'react-router';
import { useDo, useGet } from '../api/queries';
import { Aside, With } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import * as stylex from '@stylexjs/stylex';
import { c } from '../theme/tokens.stylex';
import { Button, Card, Empty, GoButton } from '../ui/controls';
import { Line, Pad, Stack, Text } from '../ui/kit';
import { toast } from '../ui/toast';

const s = stylex.create({ weeks: { display: 'flex', alignItems: 'flex-end', gap: 6, height: 56, paddingBlock: 4, marginBottom: 14 }, bar: { flexGrow: 1, minHeight: 4, maxWidth: 40, borderRadius: 5, backgroundColor: c.edge }, now: { backgroundColor: c.solid } });
/** O movimento da etiqueta nas últimas oito semanas. A barra cheia é a desta semana. */
function Weeks({ n }: { n: number[] }) { const top = Math.max(...n, 1); return <><Text kind="muted">{t('Nas últimas oito semanas')}</Text><div role="img" aria-label={t('Publicações por semana, da mais antiga para esta: {list}', { list: n.join(', ') })} {...stylex.props(s.weeks)}>{n.map((k, i) => <span key={i} title={plural(k, 'publicação', 'publicações')} {...stylex.props(s.bar, i === n.length - 1 && s.now)} style={{ height: `${(k / top) * 100}%` }} />)}</div></>; }
export default function Tag() {
  const tag = useParams().tag!, { data } = useGet('getTag', { tag }), on = !!data?.following, go = useDo('followTag', { also: ['me'], done: (_, i) => { if (i.on) toast(t('Vais ver mais de #{tag} no Início.', { tag }), { to: '/explorar' }); } });
  return <Page title={`#${tag}`} sub={!!data?.posts && <>{plural(data.posts, 'publicação', 'publicações')} · {plural(data.people, 'pessoa', 'pessoas')}<With who={data.friends} say={data.friends.length === 1 ? t('já a usou') : t('já a usaram')} deck /></>} actions={<><Button variant={on ? 'secondary' : 'primary'} icon={on ? Check : Plus} aria-pressed={on} disabled={!data || go.isPending} onClick={() => go.mutate({ tag, on: !on })}>{on ? t('A seguir') : t('Seguir')}</Button><Button onClick={() => openComposer('texto', { text: `#${tag} ` })}>{t('Publicar')}</Button></>}><Columns side={<Aside />}>{!!data && data.posts > 2 && <Card><Pad><Weeks n={data.weeks} />{data.near.length > 0 && <Stack gap={10}><Text kind="strong">{t('Costuma vir com')}</Text><Line gap={8} wrap>{data.near.map((k) => <GoButton key={k} small to={`/etiqueta/${encodeURIComponent(k)}`}>#{k}</GoButton>)}</Line></Stack>}</Pad></Card>}<Posts key={tag} input={{ tag }} empty={<Empty icon={Hash} title={t('Ainda ninguém usou esta etiqueta')} action={<GoButton to={`/pesquisa?q=${encodeURIComponent(tag)}`}>{t('Procurar “{q}”', { q: tag })}</GoButton>}>{t('Podes ser a primeira pessoa.')}</Empty>} /></Columns></Page>;
}
