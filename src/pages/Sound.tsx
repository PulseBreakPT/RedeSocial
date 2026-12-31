import './entrada.css';
import './sound.css';
import { Estrear } from '../features/montra/momentos';
import { DeadEnd } from '../features/society';
import { FaceRail } from '../features/social';
import { paper } from '../features/paper';
import * as stylex from '@stylexjs/stylex';
import { Bookmark, Flag, Music, Pause, Play, Share2, DoorClosed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useGet, useMe } from '../api/queries';
import { Capas } from '../features/Capas';
import { useMarks } from '../features/marks';
import { Aside } from '../features/people';
import { Columns } from '../features/PostList';
import { openReport } from '../features/Report';
import { openShareLink } from '../features/ShareDialog';
import { SoundList } from '../features/Sounds';
import { openComposer } from '../layout/composer-state';
import { Page, Cover } from '../layout/Page';
import { setMuted, TRACKS, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { absolute, plural } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Go, Heading, Icon } from '../ui/controls';
import { Menu, Pad, Select } from '../ui/kit';
import { Follow } from '../ui/media';
import { PostSkeleton } from '../ui/Skeleton';

const s = stylex.create({ disc: { display: 'grid', placeItems: 'center', backgroundColor: c.deck2, color: c.ink, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 3 }, by: { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, color: '#ffffff', fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' } } });
const WAVES = [38, 70, 52, 92, 64, 100, 46, 78, 58, 88, 40, 66];
/** Um som e todos os vídeos que o usam. */
export default function SoundPage() {
  const id = useParams().id!, { data, error } = useGet('getSound', { id }), [on, setOn] = useState(false), [sort, setSort] = useState<'novos' | 'vistos'>('novos'), me = useMe(), kept = useMarks('som'), so = data?.sound, name = so ? so.music ? t(TRACKS[so.music]?.name ?? 'Música') : t('Som original') : t('Som');
  useTrack(so?.music, on); useEffect(() => setOn(false), [id]);
  if (error) return <DeadEnd page={t('Som')} icon={DoorClosed} title={t('Não dá para abrir')}>{error.message}</DeadEnd>;
  return (
    <Page tint={so?.author.tone ?? 0} cover={<Cover tone={so?.author.tone ?? 0} />} title={name} trail={[[t('Vídeos'), '/videos']]} lead={<button type="button" aria-label={on ? t('Pausa') : t('Ouvir')} aria-pressed={on} disabled={!so} onClick={() => { setMuted(false); setOn(!on); }} className={`x-vinil ${stylex.props(s.disc).className}`}><i className={paper(so?.author.tone ?? 0).paper} /><Icon as={on ? Pause : Play} size={32} filled /></button>}
      sub={so && data && <span className="x-dono"><Go to={`/perfil/${so.author.handle}`} style={s.by}><Avatar who={so.author} size={32} />{so.author.name}</Go><span className="x-ondas" data-a-tocar={on || undefined} aria-hidden>{WAVES.map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${-i * 90}ms` }} />)}</span>{so.uses ? plural(so.uses, 'vídeo com este som', 'vídeos com este som') : t('Por estrear')}</span>}
      actions={data && <>{data.from.canDuet && <Button variant="primary" icon={Music} onClick={() => openComposer('frases', { sound: data.from })}>{t('Usar este som')}</Button>}<Button icon={Bookmark} aria-pressed={kept.has(data.from.id)} onClick={() => kept.set(data.from.id, !kept.has(data.from.id), kept.has(data.from.id) ? t('Já saiu.') : t('Som guardado. Está em Sons, logo em cima.'))}>{kept.has(data.from.id) ? t('Guardado') : t('Guardar')}</Button><Menu label={t('Mais opções')} items={[{ label: t('Partilhar'), icon: Share2, run: () => openShareLink(absolute(`/som/${id}`), name) }, data.from.author.id !== me.id && { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('publicacao', data.from.id, data.from.author) }]} /></>}>
      <Columns side={<Aside />}>{!data || !so ? <PostSkeleton count={1} /> : <>{!so.music && so.media && <Follow m={so.media} on={on} />}
        <Card><Pad><Heading action={data.items.length > 2 && <Select compact label={t('Ordem')} value={sort} onChange={setSort} options={[['novos', t('Mais recentes')], ['vistos', t('Com mais reações')]]} />}>{t('Vídeos com este som')}</Heading><Capas first={t('O original')} posts={[data.from, ...(sort === 'novos' ? data.items : [...data.items].sort((a, b) => (b.likes ?? 0) + b.commentCount - (a.likes ?? 0) - a.commentCount)).filter((k) => k.id !== data.from.id)]} />{!data.items.length && <p className="x-estreia">{data.from.canDuet ? t('Ainda ninguém pegou nele. Podes ser tu a estreá-lo.') : t('Quem fez este vídeo prefere que não o usem.')}</p>}</Pad></Card>
        {data.from.canDuet && <Estrear from={data.from} name={name} />}
        <FaceRail title={t('Quem já o usou')} people={[...new Map(data.items.map((k) => [k.author.id, k.author])).values()]} />
        <Card><Pad><Heading>{t('Outros sons')}</Heading><SoundList skip={so.id} /></Pad></Card></>}</Columns>
    </Page>
  );
}
