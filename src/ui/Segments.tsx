import * as stylex from '@stylexjs/stylex';
import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';
import { c, say } from '../theme/tokens.stylex';
import { useGlide } from './motion';
import { Icon } from './controls';

const TOUCH = '@media (pointer: coarse)';
const s = stylex.create({
  segments: { position: 'relative', display: 'flex', gap: 4, padding: 4, borderRadius: 99, backgroundColor: c.hover, boxShadow: 'var(--cava)', overflowX: 'auto', scrollbarWidth: 'none' },
  // À espera de resposta não há trilho: são três botões soltos, e é ao escolher que a tinta os junta.
  open: { gap: 8, paddingInline: 0, overflowX: 'visible', flexWrap: 'wrap', backgroundColor: 'transparent', boxShadow: 'none' },
  segment: {
    position: 'relative', flexGrow: 1, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: { default: 40, [TOUCH]: 44 }, paddingInline: 12, borderRadius: 99,
    fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', color: { default: c.second, ':hover': c.ink },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2,
  },
  segmentOn: { color: { default: 'var(--on-pick)', ':hover': 'var(--on-pick)' } }, segmentFree: { backgroundColor: { default: c.paper, ':hover': c.inset }, color: c.ink, boxShadow: 'var(--ergue)' },
  segmentPill: { position: 'absolute', left: 0, top: 0, opacity: 0, borderRadius: 99, backgroundColor: 'var(--pick)', backgroundImage: 'linear-gradient(#ffffff24, #ffffff00 56%)', boxShadow: 'var(--brilho)' },
});

export function Segments<T extends string>({ label, value, options, answer, onChange }: { label: string; value: T; options: [T, string, LucideIcon?][]; /** Resposta a um convite: `vou` a verde, `nao` a vermelho. */ answer?: boolean; onChange: (v: T) => void }) {
  const pick = <K,>(v: T, yes: K, no: K) => (!answer ? undefined : v === 'vou' ? yes : v === 'nao' ? no : undefined), now = pick(value, say.yes, say.no);
  // Sem resposta dada, cada opção é um botão à espera; escolhida uma, as outras recuam.
  const { box, pill } = useGlide<HTMLDivElement>('[aria-pressed=true]'), free = !options.some(([v]) => v === value);
  return (
    <div ref={box} role="group" aria-label={label} {...stylex.props(s.segments, free && s.open)} {...(now && { style: { '--pick': now, '--on-pick': '#fff' } as CSSProperties })}>
      <span ref={pill} aria-hidden {...stylex.props(s.segmentPill)} />
      {options.map(([v, text, icon]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} {...stylex.props(s.segment, v === value ? s.segmentOn : free && s.segmentFree)} style={v === value ? undefined : { color: pick<string>(v, 'light-dark(#017a35, #6fd492)', c.danger) }}>
          {icon && <Icon as={icon} size={16} />}{text}
        </button>
      ))}
    </div>
  );
}
