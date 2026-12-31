import './entrada.css';
import './palco.css';
import './tag.css';
import { Pegar } from '../features/montra/momentos';
import { Subjects } from '../features/Subjects';
import { FaceRail } from '../features/social';
import { useState } from 'react';
import { Bell, BellOff, Check, Hash, LayoutGrid, Plus, Rows3, Share2 } from 'lucide-react';
import { useParams } from 'react-router';
import { openShareLink } from '../features/ShareDialog';
import { useDo, useGet, useMe, usePages } from '../api/queries';
import { Mosaic } from '../features/Mosaic';
import { Mural } from '../features/Mural';
import { useHabit } from '../lib/view';
import { Aside, With } from '../features/people';
import { Columns, Posts } from '../features/PostList';
import { t } from '../lib/i18n';
import { absolute, fold, plural } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { Page, Cover } from '../layout/Page';
import * as stylex from '@stylexjs/stylex';
import { Button, Card, Empty, GoButton, Heading, Icon, IconButton, PAPERS } from '../ui/controls';
import { Filters } from '../ui/Filters';
import { Line, Menu, Pad, Select } from '../ui/kit';
import { toast } from '../ui/toast';
import '../features/plus.css';

/** O movimento da etiqueta nas últimas oito semanas. A barra azul é a desta semana. */
function Weeks({ n }: { n: number[] }) { const top = Math.max(...n, 1); return <div role="img" aria-label={t('Publicações por semana, da mais antiga para esta: {list}', { list: n.join(', ') })} className="et-semanas">{n.map((k, i) => <span key={i} data-dica={plural(k, 'publicação', 'publicações')} data-agora={i === n.length - 1 || undefined}><b>{k || ''}</b><i style={{ height: `${(k / top) * 100}%` }} /></span>)}</div>; }
export default function Tag() {
  const tag = useParams().tag!, { data } = useGet('getTag', { tag }), me = useMe(), words = me.settings.palavras, muted = words.some((k) => fold(k) === `#${fold(tag)}`), hush = useDo('updateSettings', { also: ['posts'] }), [order, setOrder] = useState<'' | 'populares' | 'antigas'>(''), [kind, setKind] = useState<'' | 'foto' | 'video'>(''), on = !!data?.following, go = useDo('followTag', { also: ['me'], done: (_, i) => { if (i.on) toast(t('Vais ver mais de #{tag} no Início.', { tag }), { to: '/explorar' }); } });
  const shots = usePages('getPosts', { tag, kind: 'foto' }).data?.pages[0]?.items, [look, setLook] = useHabit('etiqueta', 'mosaico', ['mosaico', 'lista']), wall = look === 'mosaico';
  const tone = [...tag].reduce((n, k) => n + k.codePointAt(0)!, 0) % PAPERS.length;
  return <Page title={`#${tag}`} tint={tone} cover={<Mural posts={shots}><Cover tone={tone} /></Mural>} lead={<span aria-hidden className={`x-cardinal ${stylex.props(PAPERS[tone]).className}`}>#</span>} mini={<Icon as={Hash} />} beside={!!data?.posts && `${plural(data.posts, 'publicação', 'publicações')}, ${plural(data.people, 'pessoa', 'pessoas')}`} sub={!!data?.friends.length && <><With who={data.friends} say={data.friends.length === 1 ? t('já a usou') : t('já a usaram')} deck /></>} actions={<><Button variant={on ? 'secondary' : 'primary'} icon={on ? Check : Plus} aria-pressed={on} disabled={!data || go.isPending} onClick={() => go.mutate({ tag, on: !on })}>{on ? t('A seguir') : t('Seguir')}</Button><Button onClick={() => openComposer('texto', { text: `#${tag} ` })}>{t('Publicar')}</Button><Menu label={t('Opções da etiqueta')} items={[{ label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute(`/etiqueta/${encodeURIComponent(tag)}`), `#${tag}`) }, { label: muted ? t('Deixar de silenciar') : t('Silenciar'), note: muted ? undefined : t('Deixas de ver as publicações com ela'), icon: muted ? Bell : BellOff, on: muted, run: () => hush.mutate({ palavras: muted ? words.filter((k) => fold(k) !== `#${fold(tag)}`) : [...words, `#${tag}`] }, { onSuccess: () => toast(muted ? t('Combinado, voltas a ver esta etiqueta.') : t('Combinado, já não a vês. Está nas palavras escondidas.')) }) }]} /></>}><Columns side={<Aside />}>{(data?.voices.length ?? 0) > 1 && <FaceRail title={t('Quem fala disto')} people={data!.voices} />}{!!data && data.posts > 2 && <Card data-peca="preto"><Pad><Heading>{t('Nas últimas oito semanas')}</Heading></Pad><Weeks n={data.weeks} />{data.near.length > 0 && <div className="et-perto"><b>{t('Costuma vir com')}</b><Line gap={8} wrap>{data.near.map((k) => <GoButton key={k} small to={`/etiqueta/${encodeURIComponent(k)}`}>#{k}</GoButton>)}</Line></div>}</Card>}{!!data?.posts && <div className="et-barra"><Filters><Select compact label={t('Ordem')} value={order} onChange={setOrder} options={[['', t('Mais recentes')], ['populares', t('As que mais agradaram')], ['antigas', t('Mais antigas')]]} /><Select compact label={t('Formato')} value={kind} onChange={setKind} options={[['', t('De tudo um pouco')], ['foto', t('Fotografias')], ['video', t('Vídeos')]]} /></Filters><IconButton label={wall ? t('Ver em lista') : t('Ver em mosaico')} icon={wall ? Rows3 : LayoutGrid} onClick={() => setLook(wall ? 'lista' : 'mosaico')} /></div>}<Posts key={tag + order + kind} input={{ tag, ...(order && { order }), ...(kind && { kind }) }} draw={wall ? (posts) => <Card data-peca="mural"><Mosaic posts={posts} discover="destaque" /></Card> : undefined} empty={muted ? <Empty icon={BellOff} title={t('Silenciaste esta etiqueta')} /> : kind ? <Empty icon={Hash} title={t('Ainda não há nada deste género')} /> : <Empty icon={Hash} title={t('Ainda ninguém pegou nesta etiqueta')} action={<GoButton to={`/pesquisa?q=${encodeURIComponent(tag)}`}>{t('Procurar “{q}”', { q: tag })}</GoButton>}>{t('Podes ser tu a estreá-la.')}</Empty>} /><Pegar tag={tag} /><Subjects title={t('Outros assuntos')} /></Columns></Page>;
}
