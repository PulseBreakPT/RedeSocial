import * as stylex from '@stylexjs/stylex';
import { c } from '../theme/tokens.stylex';
import { Card } from './controls';

const pulse = stylex.keyframes({ '50%': { opacity: 0.45 } });
const s = stylex.create({
  bone: { display: 'block', borderRadius: 7, backgroundColor: c.edge, animationName: pulse, animationDuration: '1.6s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  box: (w: string, h: number) => ({ width: w, height: h }),
  round: { borderRadius: '50%', flexShrink: 0 },
  post: { display: 'grid', gap: 18, padding: 20 },
  row: { display: 'flex', alignItems: 'center', gap: 12 },
  lines: { display: 'grid', gap: 9, flexGrow: 1 },
  list: { display: 'grid', gap: 20, padding: 20 },
});

const Bone = ({ w = '100%', h = 12, round }: { w?: string; h?: number; round?: boolean }) =>
  <i {...stylex.props(s.bone, s.box(w, h), round && s.round)} />;
const Row = ({ size = 42 }: { size?: number }) =>
  <div {...stylex.props(s.row)}><Bone w={`${size}px`} h={size} round /><div {...stylex.props(s.lines)}><Bone w="42%" /><Bone w="28%" h={10} /></div></div>;

/** Esqueletos com a forma do que vem a seguir, para a página não saltar quando os dados chegam. */
export const PostSkeleton = ({ count = 2 }: { count?: number }) => (
  <div aria-busy="true" aria-label="A carregar" {...stylex.props(s.lines)}>
    {Array.from({ length: count }, (_, i) => (
      <Card key={i} as="div" style={s.post}><Row /><div {...stylex.props(s.lines)}><Bone w="94%" /><Bone w="81%" /><Bone w="56%" /></div><Bone h={34} /></Card>
    ))}
  </div>
);
export const RowsSkeleton = ({ count = 4 }: { count?: number }) => (
  <div aria-busy="true" aria-label="A carregar" {...stylex.props(s.list)}>{Array.from({ length: count }, (_, i) => <Row key={i} />)}</div>
);
