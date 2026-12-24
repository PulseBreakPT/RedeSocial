import * as stylex from '@stylexjs/stylex';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { openComposer } from '../layout/composer-state';
import { deckTheme } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, Card, Go, GoButton } from '../ui/controls';
import { With } from './people';

const s = stylex.create({
  card: { paddingBlock: 16, paddingInline: { default: 24, [bp.phone]: 16 } }, box: { display: 'grid', gap: 12, borderRadius: 24, padding: { default: 24, [bp.phone]: 20 }, overflow: 'hidden', backgroundColor: c.deck, backgroundImage: 'radial-gradient(90% 160% at 100% 0%, #ffffff24, transparent 60%)', boxShadow: 'inset 0 0 0 1px #ffffff14', color: c.ink }, kind: { color: c.muted, fontSize: 14, fontWeight: 600 },
  ask: { fontFamily: font.big, fontSize: { default: 28, [bp.phone]: 22 }, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.04em', textWrap: 'balance', textDecorationLine: { default: 'none', ':hover': 'underline' }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 4, borderRadius: 6 }, foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, acts: { display: 'flex', gap: 8 },
});
export const answer = (text: string) => openComposer('texto', { daily: text });
/** A pergunta que toda a gente recebe no mesmo dia, com as caras de quem já respondeu. */
export function Daily() {
  const { data } = useGet('getDaily');
  return data && <Card label={t('Pergunta do dia')} style={s.card}><div data-mar {...stylex.props(deckTheme, s.box)}>
    <span {...stylex.props(s.kind)}>{t('Pergunta do dia')}{data.row > 1 && ` · ${data.mine ? t('{n} dias seguidos', { n: data.row }) : t('Vais em {n} dias seguidos', { n: data.row })}`}</span><Go to="/pergunta" style={s.ask}>{t(data.text)}</Go>
    <div {...stylex.props(s.foot)}>{data.count ? <With deck who={data.people} of={data.count} say={data.count === 1 ? t('respondeu') : t('responderam')} /> : <span {...stylex.props(s.kind)}>{t('Sê a primeira pessoa a responder.')}</span>}<span {...stylex.props(s.acts)}>{(data.count > 0 || data.mine) && <GoButton small to="/pergunta">{t('Ver respostas')}</GoButton>}{!data.mine && <Button small variant="primary" onClick={() => answer(data.text)}>{t('Responder')}</Button>}</span></div>
  </div></Card>;
}
