// O código de seis números, uma casa por algarismo. Por baixo está o OTP Field do Base UI: colar, preencher pelo SMS e apagar para trás já vêm de lá.
// As casas cheias fundem-se numa só forma. Se o código está errado, parte-se; se está certo, encolhe até ser o visto.
import { OTPField } from '@base-ui/react/otp-field';
import { Check } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';
import { INK } from '../ink';
import type { Ponto } from './ponto';
import './casas.css';

const SIZE = 6;
export default function Casas({ label, value, onChange, send, ponto }: { label: string; value: string; onChange: (v: string) => void; /** Só o código falta: segue sozinho ao último algarismo. */ send?: boolean; ponto?: Ponto | undefined }) {
  const id = useId(), goo = `g${id.replace(/\W/g, '')}`, box = useRef<HTMLDivElement>(null), before = useRef(ponto), digits = value.replace(/\D/g, '');
  // Depois de um código errado as casas voltam vazias e com o cursor na primeira: é só escrever outra vez.
  useEffect(() => { if (before.current === 'erro' && !ponto && !digits) box.current?.querySelector('input')?.focus(); before.current = ponto; }, [ponto, digits]);
  // No telemóvel é o teclado que oferece o código; aqui o botão só faz falta a quem usa rato.
  const paste = async () => { try { const code = (await navigator.clipboard.readText()).replace(/\D/g, '').slice(0, SIZE); if (code) onChange(code); } catch { /* sem licença para ler: cola-se com o teclado */ } box.current?.querySelector('input')?.focus(); };
  return <div className="cs" style={INK} ref={box} data-ponto={ponto}>
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}><filter id={goo}><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" /><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" /></filter></svg>
    <div className="cs-topo"><label htmlFor={id}>{label}</label>{typeof navigator !== 'undefined' && !!navigator.clipboard?.readText && !ponto && <button type="button" className="cs-colar" onClick={() => void paste()}>{t('Colar')}</button>}</div>
    <div className="cs-palco">
      <div className="cs-gota" aria-hidden="true" style={{ filter: `url(#${goo})` }}>{Array.from({ length: SIZE }, (_, i) => <i key={i} data-cheia={i < digits.length || undefined} data-junta={i + 1 < digits.length || undefined} />)}{ponto === 'ver' && <b />}</div>
      <OTPField.Root id={id} length={SIZE} value={digits} onValueChange={onChange} required readOnly={!!ponto} autoSubmit={!!send} className="cs-casas">
        {Array.from({ length: SIZE }, (_, i) => <OTPField.Input key={i} aria-label={i ? t('Algarismo {n} de {total}', { n: i + 1, total: SIZE }) : undefined} />)}
      </OTPField.Root>
      {ponto === 'certo' && <span className="cs-certo"><Icon as={Check} size={20} />{t('Confirmado')}</span>}
    </div>
    <span className="cs-diz" role="status">{ponto === 'certo' ? t('Código confirmado') : ''}</span>
  </div>;
}
