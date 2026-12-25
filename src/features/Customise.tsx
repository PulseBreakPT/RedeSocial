// Escolher e ordenar os cartões da coluna da direita: arrasta-se pela pega, ou usa-se o menu ou as setas.
import * as stylex from '@stylexjs/stylex';
import { EllipsisVertical, GripVertical } from 'lucide-react';
import { t } from '../lib/i18n';
import { CARDS, setPrefs, usePrefs } from '../lib/prefs';
import { c } from '../theme/tokens.stylex';
import { Button, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Menu, Stack, Switch, Text } from '../ui/kit';
import { placed, useReorder } from '../ui/reorder';
import { NAMES } from './people';

export const dragRow = stylex.create({
  row: { position: 'relative', display: 'flex', alignItems: 'center', gap: 4, borderRadius: 10, backgroundColor: c.paper }, grow: { flexGrow: 1 },
  grip: { display: 'grid', placeItems: 'center', flexShrink: 0, width: 36, height: 44, borderRadius: 8, color: c.muted, cursor: 'grab', touchAction: 'none', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, none: { width: 36 },
});
const s = dragRow;
export function Customise({ onClose }: { onClose: () => void }) {
  const { cards } = usePrefs(), order = [...cards, ...CARDS.filter((k) => !cards.includes(k))], { box, grip, move } = useReorder(cards, (k, to) => setPrefs({ cards: placed(cards, k, to) }));
  return <Dialog title={t('Arrumar a coluna à minha maneira')} onClose={onClose} foot={<Button variant="primary" onClick={onClose}>{t('Feito')}</Button>}><Stack gap={8}><Text kind="muted">{t('Escolhe o que queres ver e por que ordem. Vale só neste aparelho.')}</Text><div ref={box}>{order.map((k) => { const i = cards.indexOf(k), name = t(NAMES[k]); return <div key={k} {...stylex.props(s.row)}>{i >= 0 ? <button type="button" aria-label={t('Arrastar {name}', { name })} {...grip(k)} {...stylex.props(s.grip)}><Icon as={GripVertical} size={18} /></button> : <span {...stylex.props(s.none)} />}<div {...stylex.props(s.grow)}><Switch label={name} checked={i >= 0} onChange={(on) => setPrefs({ cards: on ? [...cards, k] : cards.filter((x) => x !== k) })} /></div>{i >= 0 && <Menu label={t('Mover {name}', { name })} icon={EllipsisVertical} items={[i > 0 && { label: t('Subir'), run: () => move(k, i - 1) }, i < cards.length - 1 && { label: t('Descer'), run: () => move(k, i + 1) }]} />}</div>; })}</div></Stack></Dialog>;
}
