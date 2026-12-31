// O código de seis números, uma casa por algarismo. Por baixo está o OTP Field do Base UI: colar, preencher pelo SMS e apagar para trás já vêm de lá.
import { OTPField } from '@base-ui/react/otp-field';
import { useId } from 'react';
import { t } from '../../lib/i18n';
import { INK } from '../ink';
import './casas.css';

const SIZE = 6;
export default function Casas({ label, value, onChange, send }: { label: string; value: string; onChange: (v: string) => void; /** Só o código falta: segue sozinho ao último algarismo. */ send?: boolean }) {
  const id = useId();
  return <div className="cs" style={INK}><label htmlFor={id}>{label}</label>
    <OTPField.Root id={id} length={SIZE} value={value.replace(/\D/g, '')} onValueChange={onChange} required autoSubmit={!!send} className="cs-casas">
      {Array.from({ length: SIZE }, (_, i) => <OTPField.Input key={i} aria-label={i ? t('Algarismo {n} de {total}', { n: i + 1, total: SIZE }) : undefined} />)}
    </OTPField.Root>
  </div>;
}
