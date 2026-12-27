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
  strip: {
    display: 'grid', gridTemplateColumns: { default: 'minmax(0, 1fr) minmax(0, 280px)', [bp.compact]: 'minmax(0, 1fr)' },
    alignItems: 'start', gap: { default: '12px 24px', [bp.phone]: 10 },
    minWidth: 0, paddingBlock: { default: 14, [bp.phone]: 12 }, paddingInline: { default: 40, [bp.phone]: 12 },
    backgroundColor: c.soft, color: c.ink, fontSize: { default: 14, [bp.phone]: 13 }, lineHeight: 1.45,
  },
  copy: { minWidth: 0, display: 'grid', gap: 7, overflowWrap: 'anywhere' },
  title: { margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.3, letterSpacing: '-.015em' },
  paragraph: { margin: 0, color: c.ink },
  safety: { borderInlineStartWidth: 2, borderInlineStartStyle: 'solid', borderInlineStartColor: c.link, paddingInlineStart: 10, color: c.second, margin: 0 },
  version: { margin: 0, color: c.muted, fontSize: 11, lineHeight: 1.35, overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' },
  actions: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, minWidth: 0 },
  fullRow: { gridColumn: '1 / -1', minWidth: 0 },
  wrapButton: { width: '100%', minWidth: 0, maxWidth: '100%', minHeight: 44, paddingInline: 8, whiteSpace: 'normal', overflowWrap: 'anywhere' },
});
export default function TermsPrompt({version,online}:{version:string;online:boolean}) {
  const [accepted,setAccepted]=useState(false), go=useDo('acceptTerms',{ok:t('Termos aceites.')});
  return <section aria-label={t('Termos e regras')} {...stylex.props(s.strip)}>
    <div {...stylex.props(s.copy)}>
      <h2 {...stylex.props(s.title)}>{t('Atualização dos termos e regras')}</h2>
      <p {...stylex.props(s.paragraph)}>{t('Antes de publicar ou enviar conteúdo, lê e aceita os termos e regras em vigor. Podes continuar a consultar a rede, denunciar, gerir privacidade e apagar a conta. As mensagens e publicações anteriormente agendadas precisam de nova confirmação.')}</p>
      <p {...stylex.props(s.safety)}><strong>{t('Em segurança na Internet')}: </strong>{t(ONLINE_SAFETY_REMINDER)}</p>
      <p {...stylex.props(s.version)}>{t('Versão')}: {version}</p>
    </div>
    <div {...stylex.props(s.actions)}>
      <GoButton small full style={s.wrapButton} to="/termos">{t('Ler os termos')}</GoButton>
      <GoButton small full style={s.wrapButton} to="/regras">{t('Ler as regras')}</GoButton>
      {version!==TERMS ? <div {...stylex.props(s.fullRow)}><Button small full variant="primary" style={s.wrapButton} onClick={()=>location.reload()}>{t('Atualizar para ler a versão em vigor')}</Button></div> : <>
        <div {...stylex.props(s.fullRow)}><CheckRow label={t('Aceito os Termos e as Regras da comunidade.')} checked={accepted} onChange={setAccepted}/></div>
        <div {...stylex.props(s.fullRow)}><Button small full variant="primary" style={s.wrapButton} disabled={!accepted||!online||go.isPending} onClick={()=>go.mutate({version:TERMS,accepted:true})}>{t('Aceitar e continuar a publicar')}</Button></div>
      </>}
    </div>
  </section>;
}
