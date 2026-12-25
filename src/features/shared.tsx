// Peças comuns ao que se faz a várias mãos: escolher ficheiros, a grelha de fotografias e a razão de cada sugestão.
import * as stylex from '@stylexjs/stylex';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { MediaUse, Person, Why } from '../../core/types';
import { t } from '../lib/i18n';
import { pick, send, use } from '../lib/media';
import { ask } from '../ui/ask';
import { IconButton } from '../ui/controls';
import { Grid } from '../ui/kit';
import { openPhotos, Photo, Video } from '../ui/media';
import { toast } from '../ui/toast';

const s = stylex.create({ shot: { position: 'relative', aspectRatio: '1', overflow: 'hidden', borderRadius: 16 }, open: { display: 'block', width: '100%', height: '100%' }, drop: { position: 'absolute', top: 2, right: 2 } });

/** Escolher e enviar fotografias e vídeos. O que falhar diz porquê e o resto segue. */
export function useUpload(max = 10): [boolean, () => Promise<MediaUse[]>] {
  const [busy, setBusy] = useState(false);
  return [busy, async () => { const files = (await pick('image/*,video/*', true)).slice(0, max), out: MediaUse[] = []; if (!files.length) return out; setBusy(true); for (const f of files) try { out.push(use(await send(f))); } catch (e) { toast((e as Error).message); } setBusy(false); return out; }];
}
export function Shots({ list, onDrop, pick }: { list: { media: MediaUse; by: Person; canDrop?: boolean }[]; onDrop?: (id: string) => void; /** Escolher várias. */ pick?: { on: string[]; flip: (id: string) => void } | undefined }) {
  return <Grid flow min="104px">{list.map((p, i) => <div key={p.media.id} {...stylex.props(s.shot)}><button type="button" aria-label={t('Abrir a fotografia de {name}', { name: p.by.name })} aria-pressed={pick ? pick.on.includes(p.media.id) : undefined} style={pick && { opacity: pick.on.includes(p.media.id) ? 1 : 0.55, transition: 'opacity 160ms' }} onClick={() => (pick ? pick.flip(p.media.id) : openPhotos(list.map((k) => k.media), i))} {...stylex.props(s.open)}>{p.media.kind === 'video' ? <Video m={p.media} /> : <Photo id={p.media.id} />}</button>{!pick && p.canDrop && onDrop && <IconButton label={t('Apagar do álbum')} icon={Trash2} bad size={16} style={s.drop} onClick={async () => { if (await ask({ title: t('Apagar do álbum?'), yes: t('Apagar'), danger: true })) onDrop(p.media.id); }} />}</div>)}</Grid>;
}
export const because = (why?: Why) => (why === 'amigos' ? t('Estão lá amigos teus') : why === 'interesses' ? t('Interesses em comum') : why === 'cidade' ? t('Da tua terra') : why === 'grupos' ? t('Da mesma comunidade') : undefined);
