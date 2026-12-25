// Barra do que está escolhido: aparece em baixo enquanto se escolhem várias coisas.
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { bp, c } from '../theme/tokens.stylex';

const s = stylex.create({ bar: { position: 'sticky', zIndex: 4, bottom: { default: 16, [bp.compact]: 'calc(92px + env(safe-area-inset-bottom))' }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginInline: { default: 24, [bp.phone]: 10 }, marginTop: 14, padding: 8, paddingLeft: 18, borderRadius: 16, backgroundColor: c.deck, color: c.ink, boxShadow: c.float }, n: { flexGrow: 1, fontWeight: 650 } });
export const PickBar = ({ n, children }: { n: number; children: ReactNode }) => <div role="toolbar" aria-label={t('O que fazer com os escolhidos')} {...stylex.props(deckTheme, s.bar)}><span aria-live="polite" {...stylex.props(s.n)}>{plural(n, 'escolhido', 'escolhidos')}</span>{children}</div>;
export const Tick = ({ name, on, flip }: { name: string; on: boolean; flip: () => void }) => <input type="checkbox" aria-label={t('Escolher {name}', { name })} checked={on} onChange={flip} style={{ width: 22, height: 22, marginLeft: 12, flexShrink: 0 }} />;
