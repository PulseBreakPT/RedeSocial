import * as stylex from '@stylexjs/stylex';
import { c } from '../theme/tokens.stylex';
import { t } from '../lib/i18n';
import { FACE_TONES, PAPERS } from './controls';

const TONE_NAMES = ['Azul', 'Malva', 'Terracota', 'Areia', 'Salva', 'Petróleo'];
const s = stylex.create({
  swatches: { display: 'flex', flexWrap: 'wrap', gap: 2 },
  swatch: { width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: '50%', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  chip: { width: 28, height: 28, borderRadius: '50%', boxShadow: `0 0 0 1px ${c.edge}` },
  chipOn: { boxShadow: `0 0 0 2px ${c.paper}, 0 0 0 4px ${c.link}` },
});

export function Swatches({ label, value, onChange, soft }: { label: string; value: number; onChange: (tone: number) => void; soft?: boolean }) {
  return (
    <div role="group" aria-label={label} {...stylex.props(s.swatches)}>
      {(soft ? FACE_TONES : PAPERS).map((tone, i) => (
        <button key={i} type="button" aria-label={t(TONE_NAMES[i]!)} aria-pressed={i === value} onClick={() => onChange(i)} {...stylex.props(s.swatch)}><span {...stylex.props(s.chip, tone, i === value && s.chipOn)} /></button>
      ))}
    </div>
  );
}
