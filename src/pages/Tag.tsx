import './entrada.css';
import './tag.css';
import { Pegar } from '../features/montra/momentos';
import { Subjects } from '../features/Subjects';
import { FaceRail } from '../features/social';
import { useState } from 'react';
import { Bell, BellOff, Check, Hash, Plus, Share2 } from 'lucide-react';
import { useParams } from 'react-router';
import { openShareLink } from '../features/ShareDialog';
import { useDo, useGet, useMe } from '../api/queries';
import { Aside, With } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { t } from '../lib/i18n';
import { absolute, fold, plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { Page, Cover } from '../layout/Page';
import * as stylex from '@stylexjs/stylex';
import { c } from '../theme/tokens.stylex';
import { Button, Card, Empty, GoButton, Icon, PAPERS } from '../ui/controls';
import { Filters } from '../ui/Filters';
import { Line, Menu, Pad, Select, Stack, Text } from '../ui/kit';
import { toast } from '../ui/toast';
import '../features/plus.css';

const s = stylex.create({ weeks: { display: 'flex', alignItems: 'flex-end', gap: 8, height: 56, paddingBlock: 4, marginBottom: 14 }, bar: { flexGrow: 1, minHeight: 4, maxWidth: 40, borderRadius: 99, backgroundColor: c.edge }, now: { backgroundColor: c.solid } });
/** O movimento da etiqueta nas últimas oito semanas. A barra cheia é a desta semana. */
function Weeks({ n }: { n: number[] }) { const top = Math.max(...n, 1); return <><Text kind="muted">{t('Nas últimas oito semanas')}</Text><div role="img" aria-label={t('Publicações por semana, da mais antiga para esta: {list}', { list: n.join(', ') })} {...stylex.props(s.weeks)}>{n.map((k, i) => <span key={i} data-dica={plural(k, 'publicação', 'publicações')} {...stylex.props(s.bar, i === n.length - 1 && s.now)} style={{ height: `${(k / top) * 100}%` }} />)}</div></>; }
export default function Tag() {
  const tag = useParams().tag!, { data } = useGet('getTag', { tag }), me = useMe(), words = me.settings.palavras, muted = words.some((k) => fold(k) === `#${fold(tag)}`), hush = useDo('updateSettings', { also: ['posts'] }), [order, setOrder] = useState<'' | 'populares' | 'antigas'>(''), [kind, setKind] = useState<'' | 'foto' | 'video'>(''), on = !!data?.following, go = useDo('followTag', { also: ['me'], done: (_, i) => { if (i.on) toast(t('Vais ver mais de #{tag} no Início.', { tag }), { to: '/explorar' }); } });
  const tone = [...tag].reduce((n, k) => n + k.codePointAt(0)!, 0) % PAPERS.length;
  return <Page title={`#${tag}`} tint={tone} cover={<Cover tone={tone} />} lead={<span aria-hidden className={`x-cardinal ${stylex.props(PAPERS[tone]).className}`}>#</span>} mini={<Icon as={Hash} />} beside={!!data?.posts && `${plural(data.posts, 'publicação', 'publicações')}, ${plural(data.people, 'pessoa', 'pessoas')}`} sub={!!data?.friends.length && <><With who={data.friends} say={data.friends.length === 1 ? t('já a usou') : t('já a usaram')} deck /></>} actions={<><Button variant={on ? 'secondary' : 'primary'} icon={on ? Check : Plus} aria-pressed={on} disabled={!data || go.isPending} onClick={() => go.mutate({ tag, on: !on })}>{on ? t('A seguir') : t('Seguir')}</Button><Button onClick={() => openComposer('texto', { text: `#${tag} ` })}>{t('Publicar')}</Button><Menu label={t('Opções da etiqueta')} items={[{ label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute(`/etiqueta/${encodeURIComponent(tag)}`), `#${tag}`) }, { label: muted ? t('Deixar de silenciar') : t('Silenciar'), note: muted ? undefined : t('Deixas de ver as publicações com ela'), icon: muted ? Bell : BellOff, on: muted, run: () => hush.mutate({ palavras: muted ? words.filter((k) => fold(k) !== `#${fold(tag)}`) : [...words, `#${tag}`] }, { onSuccess: () => toast(muted ? t('Combinado, voltas a ver esta etiqueta.') : t('Combinado, já não a vês. Está nas palavras escondidas.')) }) }]} /></>}><Columns side={<Aside />}>{(data?.voices.length ?? 0) > 1 && <FaceRail title={t('Quem fala disto')} people={data!.voices} />}{!!data && data.posts > 2 && <Card><Pad><Weeks n={data.weeks} />{data.near.length > 0 && <Stack gap={12}><Text kind="strong">{t('Costuma vir com')}</Text><Line gap={8} wrap>{data.near.map((k) => <GoButton key={k} small to={`/etiqueta/${encodeURIComponent(k)}`}>#{k}</GoButton>)}</Line></Stack>}</Pad></Card>}{!!data?.posts && <Pad><Filters><Select compact label={t('Ordem')} value={order} onChange={setOrder} options={[['', t('Mais recentes')], ['populares', t('As que mais agradaram')], ['antigas', t('Mais antigas')]]} /><Select compact label={t('Formato')} value={kind} onChange={setKind} options={[['', t('De tudo um pouco')], ['foto', t('Fotografias')], ['video', t('Vídeos')]]} /></Filters></Pad>}<Posts key={tag + order + kind} input={{ tag, ...(order && { order }), ...(kind && { kind }) }} empty={muted ? <Empty icon={BellOff} title={t('Silenciaste esta etiqueta')} /> : kind ? <Empty icon={Hash} title={t('Ainda não há nada deste género')} /> : <Empty icon={Hash} title={t('Ainda ninguém pegou nesta etiqueta')} action={<GoButton to={`/pesquisa?q=${encodeURIComponent(tag)}`}>{t('Procurar “{q}”', { q: tag })}</GoButton>}>{t('Podes ser tu a estreá-la.')}</Empty>} /><Pegar tag={tag} /><Subjects title={t('Outros assuntos')} /></Columns></Page>;
}
