// A história segue sozinha e a pessoa volta logo ao que estava a fazer. Se falhar, nada se perde: tenta-se outra vez ou volta-se ao editor.
import { CloudOff, PenLine, RotateCcw } from 'lucide-react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';
import { Miniatura, type Face } from './Miniatura';
import { daBarra, pinga } from '../../ui/gota';
import { useMark } from '../../ui/motion';
import './envio.css';

const sobe = pinga(daBarra);
/** `part` vai de 0 a 1 enquanto o ficheiro sobe. Com ele completo falta só a rede guardar a história. */
export function Envio({ of, part, error, onRetry, onEdit }: { of: Face; part: number; error: string; onRetry: () => void; onEdit: () => void }) {
  const n = Math.round(part * 100), sending = part < 1; useMark('data-envio'); useMark('data-envio-falhou', !!error);
  return createPortal(
    <section ref={sobe} className="env" data-falhou={!!error || undefined} aria-label={t('A tua história')}>
      <span className="env-capa"><Miniatura of={of} width={36} />{error && <i><Icon as={CloudOff} size={18} /></i>}</span>
      <div role={error ? 'alert' : 'status'}><b>{error ? t('A tua história não seguiu') : t('A enviar a tua história')}</b><small>{error ? t(error) : n < 10 ? t('Podes continuar o que estavas a fazer.') : sending ? t('Podes continuar. Vai em {n}%.', { n: Math.floor(n / 10) * 10 }) : t('Está quase.')}</small></div>
      {error ? <span className="env-atos"><button type="button" onClick={onEdit}><Icon as={PenLine} size={16} />{t('Voltar a ela')}</button><button type="button" data-forte onClick={onRetry}><Icon as={RotateCcw} size={16} />{t('Tentar outra vez')}</button></span>
        : <span className="env-barra" role="progressbar" aria-label={t('Envio da história')} aria-valuemin={0} aria-valuemax={100} {...(sending && { 'aria-valuenow': n })} data-certo={sending || undefined} style={{ '--feito': part } as CSSProperties} />}
    </section>, document.body);
}
