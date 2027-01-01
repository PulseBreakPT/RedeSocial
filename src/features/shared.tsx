// Peças comuns ao que se faz a várias mãos: escolher ficheiros, a grelha de fotografias e a razão de cada sugestão.
import * as stylex from '@stylexjs/stylex';
import { Check } from 'lucide-react';
import { useState } from 'react';
import type { MediaUse, Person, Why } from '../../core/types';
import { t } from '../lib/i18n';
import { pick, send, use } from '../lib/media';
import { Avatar, Icon } from '../ui/controls';
import { openPhotos, Photo, Still } from '../ui/media';
import { toast } from '../ui/toast';
import { c } from '../theme/tokens.stylex';

const s = stylex.create({
  wall: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(104px, 100%), 1fr))', gap: 4, borderRadius: 12, overflow: 'hidden' }, shot: { position: 'relative', aspectRatio: '1', overflow: 'hidden' },
  open: { display: 'block', width: '100%', height: '100%', outlineWidth: { default: 0, ':focus-visible': 3 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -3 }, off: { opacity: 0.55 }, by: { position: 'absolute', left: 6, bottom: 6, borderRadius: '50%', boxShadow: '0 0 0 2px #ffffff', pointerEvents: 'none' },
  say: { position: 'absolute', insetInline: 0, bottom: 0, paddingTop: 24, paddingBottom: 8, paddingInline: 8, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', color: '#ffffff', fontSize: 12, fontWeight: 600, backgroundImage: 'linear-gradient(transparent, #0f1117d9)', pointerEvents: 'none' }, sayBy: { paddingLeft: 36 },
  tick: { position: 'absolute', top: 6, right: 6, display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: '50%', borderWidth: 2, borderStyle: 'solid', borderColor: '#ffffff', backgroundColor: '#11111166', color: '#ffffff', pointerEvents: 'none' }, ticked: { backgroundColor: c.solid },
});

/** Escolher e enviar fotografias e vídeos. O que falhar diz porquê e o resto segue. */
export function useUpload(max = 10): [boolean, () => Promise<MediaUse[]>] {
  const [busy, setBusy] = useState(false);
  return [busy, async () => { const files = (await pick('image/*,video/*', true)).slice(0, max), out: MediaUse[] = []; if (!files.length) return out; setBusy(true); for (const f of files) try { out.push(use(await send(f))); } catch (e) { toast((e as Error).message); } setBusy(false); return out; }];
}
/** A parede de fotografias. Quando são de várias pessoas, cada uma traz a cara de quem a pôs lá. */
export function Shots({ list, pick, act }: { list: { media: MediaUse; by: Person; say?: string }[]; /** O que se pode fazer a cada fotografia aberta. */ act?: ((id: string) => { label: string; run: () => void }) | undefined; /** Escolher várias. */ pick?: { on: string[]; flip: (id: string) => void } | undefined }) {
  const many = new Set(list.map((p) => p.by.id)).size > 1;
  return <div data-fluxo="" {...stylex.props(s.wall)}>{list.map((p, i) => { const on = pick?.on.includes(p.media.id); return <div key={p.media.id} {...stylex.props(s.shot)}><button type="button" aria-label={t(p.media.kind === 'video' ? 'Abrir o vídeo de {name}' : 'Abrir a fotografia de {name}', { name: p.by.name })} aria-pressed={on} onClick={() => (pick ? pick.flip(p.media.id) : openPhotos(list.map((k) => ({ ...k.media, ...(k.say && { alt: k.say }), ...(act && { act: act(k.media.id) }) })), i))} {...stylex.props(s.open, pick && !on && s.off)}>{p.media.kind === 'video' ? <Still m={p.media} /> : <Photo id={p.media.id} />}</button>{p.say && <span {...stylex.props(s.say, many && s.sayBy)}>{p.say}</span>}{many && <span aria-hidden {...stylex.props(s.by)}><Avatar who={p.by} size={24} /></span>}{pick && <span aria-hidden {...stylex.props(s.tick, on && s.ticked)}>{on && <Icon as={Check} size={14} />}</span>}</div>; })}</div>;
}
export const because = (why?: Why) => (why === 'amigos' ? t('Estão lá amigos teus') : why === 'interesses' ? t('Interesses em comum') : why === 'cidade' ? t('Da tua terra') : why === 'grupos' ? t('Da mesma comunidade') : undefined);
