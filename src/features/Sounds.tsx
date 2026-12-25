// Os sons mais usados: ouve-se, vê-se de onde veio e usa-se num vídeo novo.
import { Music, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '../api/queries';
import { useMarks } from './marks';
import { openComposer } from '../layout/composer-state';
import { setMuted, TRACKS, useTrack } from '../lib/audio';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { Button, Empty, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Row, Text } from '../ui/kit';
import { Follow } from '../ui/media';
import { show } from '../ui/modal';

export function SoundList({ onUse, skip }: { onUse?: () => void; skip?: string }) {
  const { data: all } = useGet('getSounds'), kept = useMarks('som'), data = all?.filter((x) => x.sound.id !== skip).sort((a, b) => Number(kept.has(b.from.id)) - Number(kept.has(a.from.id))), [on, setOn] = useState(''), now = data?.find((x) => x.sound.id === on)?.sound;
  useTrack(now?.music, !!now);
  if (!data) return null;
  if (!data.length) return <Empty icon={Music} title={t('Ainda não há sons para usar')}>{t('Aparecem aqui quando alguém publica um vídeo e deixa que o som se use.')}</Empty>;
  return <>{now && !now.music && now.media && <Follow m={now.media} on />}<ul>{data.map(({ sound: x, from }) => <Row key={x.id} flat lead={<IconButton label={on === x.id ? t('Pausa') : t('Ouvir')} icon={on === x.id ? Pause : Play} onClick={() => { setMuted(false); setOn(on === x.id ? '' : x.id); }} />} title={x.music ? t(TRACKS[x.music]?.name ?? 'Música') : t('Som original')} sub={`${kept.has(from.id) ? `${t('Guardado')} · ` : ''}${x.author.name} · ${x.uses ? plural(x.uses, 'vídeo com este som', 'vídeos com este som') : t('por estrear')}`}><Line gap={8}><Button small onClick={() => { setOn(''); onUse?.(); openComposer('frases', { sound: from }); }}>{t('Usar')}</Button></Line></Row>)}</ul></>;
}
export const openSounds = () => show((close) => <Dialog title={t('Sons mais usados')} onClose={close}><Text kind="muted">{t('Os que mais se ouviram por cá no último mês.')}</Text><SoundList onUse={close} /></Dialog>);
