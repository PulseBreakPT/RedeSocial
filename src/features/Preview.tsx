// A publicação tal como vai aparecer, antes de sair.
import type { MediaUse, Person, Words as Lines } from '../../core/types';
import { t } from '../lib/i18n';
import { Avatar } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Stack, Text } from '../ui/kit';
import { Gallery } from '../ui/media';
import { show } from '../ui/modal';
import { Rich } from '../ui/Rich';
import { Words } from './Words';

interface Look { me: Person; text: string; media: MediaUse[]; words?: Lines | undefined; music: string; options?: string[] | undefined; place: string; who: string; at: string }
export const openPreview = (p: Look) => show((close) => <Dialog title={t('Ver como fica')} onClose={close}><Stack gap={12}>
  <Line gap={8}><Avatar who={p.me} size={48} /><div><Text kind="strong">{p.me.name}</Text><Text kind="small">{[p.at ? new Date(p.at).toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' }) : t('agora'), p.who, p.place.trim()].filter(Boolean).join(', ')}</Text></div></Line>
  {p.text.trim() && <Text><Rich text={p.text.trim()} /></Text>}
  {p.media.length > 0 && <Gallery media={p.media} />}
  {p.words && <div style={{ aspectRatio: '4/3', borderRadius: 16, overflow: 'hidden' }}><Words words={p.words} music={p.music} /></div>}
  {p.options && p.options.length > 1 && <Stack gap={8}>{p.options.map((o, i) => <div key={i} style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid currentColor', opacity: 0.8 }}>{o}</div>)}</Stack>}
</Stack></Dialog>);
