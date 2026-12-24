import * as stylex from '@stylexjs/stylex';
import { Clapperboard, Music, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useGet } from '../api/queries';
import { Mosaic } from '../features/Mosaic';
import { Aside } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { SoundList } from '../features/Sounds';
import { openComposer } from '../layout/composer-state';
import { Page } from '../layout/Page';
import { setMuted, TRACKS, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Button, Card, Empty, Go, Heading, Icon } from '../ui/controls';
import { Pad } from '../ui/kit';
import { Follow } from '../ui/media';
import { PostSkeleton } from '../ui/Skeleton';

const s = stylex.create({ disc: { display: 'grid', placeItems: 'center', width: 84, height: 84, borderRadius: 24, backgroundColor: c.deck2, color: '#ffffff', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: 3 }, by: { textDecorationLine: 'underline' }, wall: { paddingTop: 14 } });
/** Um som e todos os vídeos que o usam. */
export default function SoundPage() {
  const id = useParams().id!, { data, error } = useGet('getSound', { id }), [on, setOn] = useState(false), so = data?.sound, name = so ? so.music ? t(TRACKS[so.music]?.name ?? 'Música') : t('Som original') : t('Som');
  useTrack(so?.music, on); useEffect(() => setOn(false), [id]);
  if (error) return <Page title={t('Som')}><Failed error={error} /></Page>;
  return (
    <Page title={name} trail={[[t('Vídeos'), '/videos']]} lead={<button type="button" aria-label={on ? t('Pausa') : t('Ouvir')} aria-pressed={on} disabled={!so} onClick={() => { setMuted(false); setOn(!on); }} {...stylex.props(s.disc)}><Icon as={on ? Pause : Play} size={34} filled /></button>}
      sub={so && data && <>{t('Começou num vídeo de')} <Go to={`/perfil/${so.author.handle}`} style={s.by}>{so.author.name}</Go>{so.uses > 0 && ` · ${plural(so.uses, 'vídeo com este som', 'vídeos com este som')}`}</>}
      actions={data && data.from.canDuet && <Button variant="primary" icon={Music} onClick={() => openComposer('frases', { sound: data.from })}>{t('Usar este som')}</Button>}>
      <Columns side={<Aside />}>{!data || !so ? <PostSkeleton count={1} /> : <>{!so.music && so.media && <Follow m={so.media} on={on} />}
        <Card><Pad><Heading>{t('O original')}</Heading></Pad><Mosaic posts={[data.from]} to={(p) => `/videos?v=${p.id}`} /></Card>
        <Card><Pad><Heading>{t('Quem o usou')}</Heading></Pad>{data.items.length ? <Mosaic posts={data.items} to={(p) => `/videos?v=${p.id}`} /> : <Empty icon={Clapperboard} title={t('Ainda ninguém o usou')}>{data.from.canDuet ? t('Podes ser a primeira pessoa.') : t('Quem fez este vídeo não deixa que o usem.')}</Empty>}</Card>
        <Card><Pad><Heading>{t('Outros sons')}</Heading><SoundList skip={so.id} /></Pad></Card></>}</Columns>
    </Page>
  );
}
