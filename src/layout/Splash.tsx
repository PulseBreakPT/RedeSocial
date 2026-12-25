import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import { useRouteError } from 'react-router';
import { BRAND } from '../brand';
import { deckTheme } from '../theme/themes';
import { c, font } from '../theme/tokens.stylex';
import { t } from '../lib/i18n';
import { renew } from '../lib/renew';
import { Button } from '../ui/controls';

const load = stylex.keyframes({'50%':{opacity:0.45}});
const s = stylex.create({
  outline:{display:'grid',width:'min(300px,78vw)',gap:10,textAlign:'left'}, bone:{height:12,borderRadius:8,backgroundColor:'#ffffff23',animationName:load,animationDuration:'1.4s',animationIterationCount:'infinite'}, short:{width:'62%'}, card:{display:'grid',gap:12,padding:16,borderRadius:16,backgroundColor:'#ffffff0b'},
  page: { minHeight: '100dvh', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 16, padding: 24, textAlign: 'center', backgroundColor: c.deck, color: c.ink },
  brand: { fontFamily: font.big, fontWeight: 700, fontSize: 39, letterSpacing: '-.05em' },
  text: { maxWidth: '44ch', color: c.muted },
});

export const Splash = ({ error, retry }: { error?: string; retry?: () => void }) => <div role="status" aria-busy={!error} aria-label={error?undefined:t('A carregar Largo')} data-mar {...stylex.props(deckTheme, s.page)}><span {...stylex.props(s.brand)}>{BRAND}</span>{!error && <div aria-hidden {...stylex.props(s.outline)}><div {...stylex.props(s.card)}><i {...stylex.props(s.bone,s.short)}/><i {...stylex.props(s.bone)}/><i {...stylex.props(s.bone)}/></div><div {...stylex.props(s.card)}><i {...stylex.props(s.bone,s.short)}/><i {...stylex.props(s.bone)}/></div></div>}{error && <><p {...stylex.props(s.text)}>{t(error)}</p><Button variant="primary" onClick={retry}>{t('Tentar outra vez')}</Button></>}</div>;
export const Loading = () => <Splash />;

export function Crash() {
  const error = useRouteError(), [again] = useState(() => renew(error)); if (again) return <Splash />;
  if (import.meta.env.DEV && error instanceof Error) console.error(error);
  return (
    <div role="alert" {...stylex.props(deckTheme, s.page)}>
      <h1>{t('Algo correu mal, desculpa')}</h1>
      <p {...stylex.props(s.text)}>{t('A página não abriu, desculpa. O que escreveste e guardaste não se perdeu.')}</p>
      <Button variant="primary" onClick={() => location.reload()}>{t('Tentar outra vez')}</Button>
    </div>
  );
}
