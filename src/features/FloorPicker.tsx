import * as stylex from '@stylexjs/stylex';
import { t } from '../lib/i18n';
import { bp, c, font } from '../theme/tokens.stylex';
import { PAPERS } from '../ui/controls';
import { floor, FLOOR_NAMES } from '../ui/floor';

const s = stylex.create({
  box: { display: 'grid', gap: 10 }, cover: { display: 'flex', alignItems: 'end', minHeight: 124, padding: 18, borderRadius: 20, color: '#ffffff', backgroundImage: 'linear-gradient(#2f292b73, #1f1b1ca6)', fontFamily: font.big, fontSize: 20, fontWeight: 700, lineHeight: 1.22, letterSpacing: '-.035em' },
  list: { display: 'grid', gridTemplateColumns: { default: 'repeat(6, minmax(0, 1fr))', [bp.phone]: 'repeat(3, minmax(0, 1fr))' }, gap: 8 },
  one: { display: 'grid', gap: 6, fontSize: 12, fontWeight: 600, lineHeight: 1.25, textAlign: 'center', color: c.muted, borderRadius: 14, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, on: { color: c.ink },
  tile: { display: 'block', height: 56, borderRadius: 14, color: '#ffffff' }, tileOn: { boxShadow: `0 0 0 2px ${c.wash}, 0 0 0 4px ${c.ink}` },
});
/** Escolher o chão de calçada da capa, já com a cor e a frase de quem o vai pisar. */
export function FloorPicker({ value, tone, say, onChange }: { value: number; tone: number; say: string; onChange: (floor: number) => void }) {
  const paper = PAPERS[tone] ?? PAPERS[0];
  return <div {...stylex.props(s.box)}>
    <div data-mar="capa" {...stylex.props(paper, s.cover)} style={floor(value, 1.4)}>{say}</div>
    <div role="group" aria-label={t('O teu chão')} {...stylex.props(s.list)}>{FLOOR_NAMES.map((name, i) => <button key={name} type="button" aria-pressed={i === value} onClick={() => onChange(i)} {...stylex.props(s.one, i === value && s.on)}><span data-mar="pedra" {...stylex.props(paper, s.tile, i === value && s.tileOn)} style={{ ...floor(i, 0.5), '--mar': 0.3 } as never} />{t(name)}</button>)}</div>
  </div>;
}
