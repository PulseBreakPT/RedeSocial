import * as stylex from '@stylexjs/stylex';
import { useRef, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { Card } from './controls';
import { useHandoff } from './motion';

const pulse = stylex.keyframes({ '50%': { opacity: 0.45 } });
const s = stylex.create({
  bone: { display: 'block', borderRadius: 8, backgroundColor: c.edge, animationName: pulse, animationDuration: '1.6s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  box: (w: string, h: number) => ({ width: w, height: h }),
  round: { borderRadius: '50%', flexShrink: 0 },
  post: { display: 'grid', gap: 16, padding: { default: 24, [bp.phone]: 16 }, borderBottomWidth: { default: 0, [bp.phone]: 8 }, borderBottomStyle: 'solid', borderBottomColor: c.hover },
  row: { display: 'flex', alignItems: 'center', gap: 12 },
  lines: { display: 'grid', gap: 8, flexGrow: 1 },
  list: { display: 'grid', gap: 24, paddingBlock: 20, paddingInline: 24 },
});

const Bone = ({ w = '100%', h = 12, round }: { w?: string; h?: number; round?: boolean }) =>
  <i {...stylex.props(s.bone, s.box(w, h), round && s.round)} />;
const Row = ({ size = 48 }: { size?: number }) =>
  <div {...stylex.props(s.row)}><Bone w={`${size}px`} h={size} round /><div {...stylex.props(s.lines)}><Bone w="42%" /><Bone w="28%" h={10} /></div></div>;

function Wait({ look, children }: { look: stylex.StyleXStyles; children: ReactNode }) { const ref = useRef<HTMLDivElement>(null); useHandoff(ref); return <div ref={ref} aria-busy="true" aria-label={t('A carregar')} {...stylex.props(look)}>{children}</div>; }

/** Esqueletos com a forma do que vem a seguir, para a página não saltar quando os dados chegam. */
export const PostSkeleton = ({ count = 2 }: { count?: number }) => (
  <Wait look={s.lines}>
    {Array.from({ length: count }, (_, i) => (
      <Card key={i} as="div" style={s.post}><Row /><div {...stylex.props(s.lines)}><Bone w="94%" /><Bone w="81%" /><Bone w="56%" /></div><Bone h={34} /></Card>
    ))}
  </Wait>
);
export const RowsSkeleton = ({ count = 4 }: { count?: number }) => (
  <Wait look={s.list}>{Array.from({ length: count }, (_, i) => <Row key={i} />)}</Wait>
);
