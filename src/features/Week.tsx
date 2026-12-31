// Tempo de cada dia da semana, em barras ou em linha. As barras encolhem até serem os pontos da linha, que se desenha a seguir.
import * as stylex from '@stylexjs/stylex';
import { ChartColumn, ChartLine } from 'lucide-react';
import { useEffect, useState } from 'react';
import { locale, t } from '../lib/i18n';
import { minutes } from '../lib/util';
import { c, ease } from '../theme/tokens.stylex';
import { Segments } from '../ui/Segments';
import { Ring, Stack, Text } from '../ui/kit';

const s = stylex.create({
  top: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }, today: { display: 'flex', alignItems: 'center', gap: 12 },
  plot: { position: 'relative', height: 132, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.edge }, line: { position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', color: c.solid, clipPath: 'inset(-9px 100% -9px -9px)', transitionProperty: 'clip-path', transitionDuration: '260ms', transitionTimingFunction: ease.out }, drawn: { clipPath: 'inset(-9px -9px -9px -9px)', transitionDuration: '800ms', transitionDelay: '340ms' },
  bar: (left: string, bottom: string, width: string, height: string) => ({ left, bottom, width, height }), shape: { position: 'absolute', translate: '-50% 0', borderRadius: 6, backgroundColor: c.solid, transitionProperty: 'height, bottom, width', transitionDuration: '460ms', transitionTimingFunction: ease.spring }, wait: (ms: string) => ({ transitionDelay: ms }),
  days: { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', textAlign: 'center', fontSize: 12, color: c.muted, lineHeight: 1.4 }, day: { display: 'grid' }, strong: { color: c.ink, fontWeight: 600 },
});
export function Week({ days, limit = 0 }: { days: { day: string; secs: number }[]; limit?: number }) {
  const [view, setView] = useState<'barras' | 'linha'>('barras'), [up, setUp] = useState(false), top = Math.max(1800, ...days.map((d) => d.secs)) * 1.12, x = (i: number) => ((i + 0.5) / days.length) * 100, h = (n: number) => (up ? (n / top) * 100 : 0), line = view === 'linha', today = days.at(-1)?.secs ?? 0, empty = !days.some((d) => d.secs >= 60);
  useEffect(() => { const k = requestAnimationFrame(() => setUp(true)); return () => cancelAnimationFrame(k); }, []);
  return (
    <Stack gap={12}>
      <div {...stylex.props(s.top)}><div {...stylex.props(s.today)}>{limit > 0 && <Ring value={today / (limit * 60)} label={t('Tempo usado hoje')} size={44} />}<div><Text kind="strong">{t('Hoje: {n}', { n: minutes(Math.round(today / 60)) })}</Text>{limit > 0 && <Text kind="small">{t('de {n}', { n: minutes(limit) })}</Text>}</div></div>{!empty && <Segments label={t('Maneira de ver')} value={view} onChange={setView} options={[['barras', t('Barras'), ChartColumn], ['linha', t('Linha'), ChartLine]]} />}</div>
      {empty ? <Text kind="muted">{t('Ainda não há tempo para mostrar. O gráfico aparece com o primeiro minuto.')}</Text> : <><div aria-hidden {...stylex.props(s.plot)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" {...stylex.props(s.line, line && s.drawn)}><polyline points={days.map((d, i) => `${x(i)},${100 - (d.secs / top) * 100}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>
        {days.map((d, i) => <span key={d.day} {...stylex.props(s.shape, s.wait(`${i * 30}ms`), line ? s.bar(`${x(i)}%`, `calc(${h(d.secs)}% - 5px)`, '10px', '10px') : s.bar(`${x(i)}%`, '0px', '34px', `max(3px, ${h(d.secs)}%)`))} />)}
      </div>
      <div {...stylex.props(s.days)}>{days.map((d) => <span key={d.day} {...stylex.props(s.day)}><span>{new Date(`${d.day}T12:00`).toLocaleDateString(locale, { weekday: 'short' }).replace('.', '')}</span><span {...stylex.props(s.strong)}>{minutes(Math.round(d.secs / 60))}</span></span>)}</div></>}
    </Stack>
  );
}
