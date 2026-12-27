import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { TERMS } from '../../core/termsVersion';
import { ONLINE_SAFETY_REMINDER } from '../legal/onlineSafety';
import { CheckRow } from '../ui/kit';
import { Button, GoButton } from '../ui/controls';

const s = stylex.create({
  strip: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', paddingBlock: 10, paddingInline: { default: 40, [bp.phone]: 16 }, backgroundColor: c.soft, color: c.ink, fontSize: 14, fontWeight: 500 }, grow: { flexGrow: 1, flexBasis: 220 },
});
export default function TermsPrompt({version,online}:{version:string;online:boolean}) {
  const [accepted,setAccepted]=useState(false), go=useDo('acceptTerms',{ok:t('Termos aceites.')});
  return <section aria-label={t('Termos e regras')} {...stylex.props(s.strip)}>
    <span {...stylex.props(s.grow)}>{t('Antes de publicar ou enviar conteúdo, lê e aceita os termos e regras em vigor. Podes continuar a consultar a rede, denunciar, gerir privacidade e apagar a conta. As mensagens e publicações anteriormente agendadas precisam de nova confirmação.')} ({version}) <strong>{t('Em segurança na Internet')}: </strong>{t(ONLINE_SAFETY_REMINDER)}</span>
    <GoButton small to="/termos">{t('Ler os termos')}</GoButton><GoButton small to="/regras">{t('Ler as regras')}</GoButton>
    {version!==TERMS ? <Button small onClick={()=>location.reload()}>{t('Atualizar para ler a versão em vigor')}</Button> : <>
      <CheckRow label={t('Aceito os Termos e as Regras da comunidade.')} checked={accepted} onChange={setAccepted}/>
      <Button small variant="primary" disabled={!accepted||!online||go.isPending} onClick={()=>go.mutate({version:TERMS,accepted:true})}>{t('Aceitar e continuar a publicar')}</Button>
    </>}
  </section>;
}
