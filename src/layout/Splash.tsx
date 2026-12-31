import * as stylex from '@stylexjs/stylex';
import { useRouteError } from 'react-router';
import { Mark, Wordmark } from '../ui/Mark';
import { deckTheme } from '../theme/themes';
import { c, font } from '../theme/tokens.stylex';
import { t } from '../lib/i18n';
import { isGone } from '../lib/renew';
import { ownHtml } from '../lib/trusted';
import { Button } from '../ui/controls';

const s = stylex.create({
  page: { minHeight: '100dvh', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 12, padding: 16, textAlign: 'center', backgroundColor: c.deck, color: c.ink },
  brand: { fontFamily: font.big, fontWeight: 700, fontSize: 39, letterSpacing: '-.05em' },
  text: { maxWidth: '44ch', color: c.muted },
});

/** A moldura que o index.html já trouxe desenhada: enquanto se espera continua a mesma, sem piscar. */
const opening = typeof document === 'undefined' ? undefined : document.querySelector('[data-abertura]')?.outerHTML;
export const Splash = ({ error, retry }: { error?: string; retry?: () => void }) => (opening && !error ? <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: ownHtml(opening) }} /> : <div role="status" data-moldura data-mar {...stylex.props(deckTheme, s.page)}><Mark size={84} /><span {...stylex.props(s.brand)}><Wordmark /></span>{error && <><p {...stylex.props(s.text)}>{t(error)}</p><Button variant="primary" onClick={retry}>{t('Tentar outra vez')}</Button></>}</div>);
export const Loading = () => <Splash />;

export function Crash() {
  // Esta fronteira também pode surgir depois de a pessoa já estar a escrever
  // noutra parte da app. Nunca recarregar automaticamente durante o render.
  const error = useRouteError(), missingModule = isGone(error);
  if (import.meta.env.DEV && error instanceof Error) console.error(error);
  return (
    <div role="alert" data-moldura {...stylex.props(deckTheme, s.page)}>
      <h1>{t(missingModule ? 'Não foi possível carregar esta página' : 'Algo correu mal, desculpa')}</h1>
      <p {...stylex.props(s.text)}>{t(missingModule ? 'Pode haver uma versão nova ou uma falha de ligação. O que ainda não foi guardado pode perder-se ao recarregar.' : 'A página não abriu, desculpa. O que ainda não foi guardado pode perder-se ao recarregar.')}</p>
      <Button variant="primary" onClick={() => location.reload()}>{t(missingModule ? 'Recarregar página' : 'Tentar outra vez')}</Button>
    </div>
  );
}
