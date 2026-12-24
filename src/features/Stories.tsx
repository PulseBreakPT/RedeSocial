import * as stylex from '@stylexjs/stylex';
import { Plus, Star } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Reel, Story } from '../../core/types';
import { rpc } from '../api/backend';
import { useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, firstName } from '../lib/util';
import { bp, c, font } from '../theme/tokens.stylex';
import { Avatar, Icon, PAPERS } from '../ui/controls';
import { floor, floorOf } from '../ui/floor';
import { tiltRail } from '../ui/gesture';
import { Photo, Still } from '../ui/media';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import type { StudioStart } from './story/Studio';

const s = stylex.create({
  row: { display: 'flex', gap: 10, marginTop: 18, marginInline: { default: -40, [bp.phone]: -16 }, paddingInline: { default: 40, [bp.phone]: 16 }, paddingBlock: 3, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', maskImage: { default: null, '@media (min-width: 1500px)': 'linear-gradient(to right, #000 calc(100% - 36px), transparent)' } },
  item: {
    position: 'relative', flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, width: { default: 148, [bp.phone]: 122 }, height: { default: 196, [bp.phone]: 172 }, padding: { default: 14, [bp.phone]: 12 }, borderRadius: 20, scrollSnapAlign: 'start', scrollMarginInline: 40,
    overflow: 'hidden', transitionProperty: 'scale', transitionDuration: '150ms', scale: { default: null, ':active': 0.98 },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: '#ffffff', outlineOffset: 2,
  },
  // Cada história é um bilhete no tom que a pessoa escolheu, com a luz a bater de cima. Já vista, apaga-se para a cor da moldura.
  card: { textAlign: 'left', backgroundImage: 'linear-gradient(#2f292b73, #1f1b1ca6)', boxShadow: 'inset 0 0 0 1px #ffffff14', translate: { default: '0 0', ':hover': '0 -4px' }, transitionProperty: 'translate', transitionDuration: '220ms' },
  seen: { backgroundColor: c.deck2, backgroundImage: 'none', color: c.muted },
  create: { backgroundColor: { default: c.deck2, ':hover': c.deck3 }, color: '#ffffff', boxShadow: `inset 0 0 0 1px ${c.deck3}` },
  plus: { position: 'absolute', right: -6, bottom: -4, display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: '50%', borderWidth: 2, borderStyle: 'solid', borderColor: c.deck2, backgroundColor: c.solid, color: c.onSolid },
  text: { fontFamily: font.big, fontSize: { default: 17, [bp.phone]: 15 }, fontWeight: 700, lineHeight: 1.22, letterSpacing: '-.03em', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical' }, base: { display: 'grid', gap: 8, width: '100%' },
  by: { fontSize: 12.5, fontWeight: 700, lineHeight: 1.3 }, ago: { fontWeight: 500, opacity: 0.78 },
  // Aro azul: há novidade desta pessoa. Depois de vista, o aro apaga-se.
  ring: { flexShrink: 0, width: 'fit-content', padding: 2, borderRadius: '50%', borderWidth: 2.5, borderStyle: 'solid', borderColor: '#5c84ff' }, ringOff: { borderColor: c.deck3 }, me: { position: 'relative', width: 'fit-content' },
  close: { display: 'inline', verticalAlign: '-1px', marginLeft: 5 }, bone: { backgroundColor: c.deck2 },

  thumbText: { position: 'relative', color: '#ffffff', textShadow: '0 1px 8px #131112' }, thumb: { position: 'absolute', inset: 0 }, thumbShade: { position: 'absolute', inset: 0, backgroundColor: '#13111273' },
});

/** Faixa de histórias na moldura. O cartão mostra já o texto; a cor que a pessoa escolheu vê-se ao abrir. */
export function Stories() {
  const me = useMe(), { data: reels } = useGet('getReels', {});
  return (
    <div ref={tiltRail} role="group" aria-label={t('Histórias')} {...stylex.props(s.row)}>
      <button type="button" onClick={() => openStoryMaker()} {...stylex.props(s.item, s.create)}><span {...stylex.props(s.me)}><Avatar who={me} size={46} /><span {...stylex.props(s.plus)}><Icon as={Plus} size={14} /></span></span><span {...stylex.props(s.text)}>{t('Criar história')}</span></button>
      {!reels && Array.from({ length: 5 }, (_, i) => <span key={i} {...stylex.props(s.item, s.bone)} />)}
      {reels?.map((r, i) => {
        const next = r.stories.find((x) => !x.seen) ?? r.stories.at(-1)!;
        return (
          <button key={r.author.id} type="button" aria-label={r.seen ? t('História de {name}, já vista', { name: r.author.name }) : t('História de {name}, por ver', { name: r.author.name })} onClick={() => openReels(reels, i)} data-mar={next.media ? undefined : 'capa'} style={next.media ? undefined : { ...floor(floorOf(r.author), 0.9), '--mar': 0.07 } as CSSProperties} {...stylex.props(s.item, PAPERS[next.tone] ?? PAPERS[0], s.card, r.seen && s.seen)}>
            {next.media && !next.once && <span {...stylex.props(s.thumb)}>{next.media.kind === 'video' ? <Still m={next.media} /> : <Photo id={next.media.id} filter={next.media.filter} />}<span {...stylex.props(s.thumbShade)} /></span>}
            <span {...stylex.props(s.ring, r.seen && s.ringOff, !!next.media && s.thumbText)}><Avatar who={r.author} size={38} /></span>
            <span {...stylex.props(s.base, !!next.media && s.thumbText)}><span {...stylex.props(s.text)}>{next.once ? t('Para ver uma vez') : headline(next)}</span><span {...stylex.props(s.by)}>{r.author.friendship === 'eu' ? t('A tua') : firstName(r.author.name)}{r.close && <Icon as={Star} size={12} filled style={s.close} />} <span {...stylex.props(s.ago)}>{ago(next.at)}</span></span></span>
          </button>
        );
      })}
    </div>
  );
}
/** O que uma história diz numa linha: o texto dela ou o primeiro autocolante com palavras. */
export const headline = (x: Pick<Story, 'text' | 'stickers'>) => x.text || (x.stickers.find((k) => k.kind === 'texto') ?? x.stickers.find((k) => k.text && k.kind !== 'musica' && k.kind !== 'emoji') ?? x.stickers.find((k) => k.kind === 'emoji'))?.text || '';
// A câmara, o editor e o visor só se descarregam quando alguém abre uma história.
const late = <T,>(get: () => Promise<T>, then: (m: T) => void) => void get().then(then, () => toast(t('Não foi possível abrir. Verifica a ligação e tenta outra vez.')));
export const openReels = (reels: Reel[], start = 0, done?: () => void) => late(() => import('./story/Viewer'), ({ Viewer }) => show((close) => <Viewer reels={reels} start={start} onClose={() => { close(); done?.(); }} />));
export const openStoryMaker = (o: StudioStart = {}) => late(() => (o.link || o.edit || o.answer || import('./story/Camera'), import('./story/Studio')), ({ Studio }) => show((close) => <Studio {...o} onClose={close} />));
export const openHighlights = (edit?: { id: string; name: string }) => late(() => import('./story/Highlights'), ({ Highlights }) => show((close) => <Highlights {...(edit && { edit })} onClose={close} />));
/** Abre as histórias de uma pessoa, a partir do avatar dela. */
export const openStoriesOf = (id: string) => void rpc('getReels', { who: id }).then((l) => { if (l.length) openReels(l); else toast(t('Já não há histórias para ver.')); }, (e: Error) => toast(e.message));
export const openHighlight = (id: string) => void rpc('getHighlight', { id }).then((h) => (h.stories.length ? openReels([{ author: h.author, stories: h.stories.map((x) => ({ ...x, seen: false })), seen: true, close: false }]) : toast(t('Este destaque ficou vazio.'))), (e: Error) => toast(e.message));
