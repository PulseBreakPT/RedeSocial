import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { TERMS } from '../../core/termsVersion';
import { ONLINE_SAFETY_REMINDER } from '../legal/onlineSafety';
import { CheckRow } from '../ui/kit';
import { Button, GoButton } from '../ui/controls';
import './terms-prompt.css';

type Props = {version:string;online:boolean;previous?:string};
const rights = new Set(['/termos','/privacidade','/regras','/cookies','/direitos-de-autor','/contactos','/aviso-legal','/licencas','/ajuda','/denunciar','/apagar-conta','/definicoes/privacidade','/definicoes/dados','/definicoes/conta','/definicoes/apoio','/definicoes/casos']);
export const reviewPath=(previous?:string)=>previous ? '/termos?desde='+encodeURIComponent(previous)+'#alteracoes' : '/termos#alteracoes';

export default function TermsPrompt({version,online,previous}:Props) {
  const [accepted,setAccepted]=useState(false), [deferred,setDeferred]=useState(false), [reopen,setReopen]=useState(false);
  const go=useDo('acceptTerms',{ok:t('Termos aceites.')});
  const {pathname}=useLocation(), ref=useRef<HTMLDialogElement>(null), title=useId(), titleRef=useRef<HTMLHeadingElement>(null);
  const open=reopen||(!deferred&&!rights.has(pathname.replace(/\/+$/,'')));
  const review=reviewPath(previous);
  useEffect(()=>{
    const dialog=ref.current;
    if(!open||!dialog)return;
    if(!dialog.open)dialog.showModal();
    titleRef.current?.focus();
    return ()=>{if(dialog.open)dialog.close();};
  },[open]);
  function readOnly(){setAccepted(false);setReopen(false);setDeferred(true);}
  if(!open)return <section aria-label={t('Termos e regras')} className="lus-terms-reminder">
    <p>{t('Aceita a versão atual para publicar ou enviar conteúdo.')}</p>
    <Button small onClick={()=>setReopen(true)}>{t('Rever alterações')}</Button>
  </section>;
  return createPortal(<dialog ref={ref} className="lus-terms-dialog" aria-labelledby={title} aria-modal="true" data-folha
    onCancel={e=>e.preventDefault()} onPointerDown={e=>{if(e.target===e.currentTarget)e.preventDefault();}}>
    <header className="lus-terms-head">
      <span>{t('Termos e regras')}</span>
      <h2 tabIndex={-1} ref={titleRef} id={title}>{t('Atualização dos termos e regras')}</h2>
      <p className="lus-terms-version">{t('Versão')}: {version}</p>
    </header>
    <div className="lus-terms-body">
      <p>{t('Antes de publicar ou enviar conteúdo, lê e aceita os termos e regras em vigor. Podes continuar a consultar a rede, denunciar, gerir privacidade e apagar a conta. As mensagens e publicações anteriormente agendadas precisam de nova confirmação.')}</p>
      <p className="lus-terms-safety"><strong>{t('Em segurança na Internet')}: </strong>{t(ONLINE_SAFETY_REMINDER)}</p>
      <div className="lus-terms-links">
        <GoButton small full to={review}>{t('Ver o que mudou')}</GoButton>
        <GoButton small full to="/regras">{t('Ler as regras')}</GoButton>
        <GoButton small full to="/privacidade">{t('Ler a política de privacidade')}</GoButton>
        <GoButton small full to="/apagar-conta">{t('Apagar a conta')}</GoButton>
      </div>
    </div>
    <footer className="lus-terms-foot">
      {version!==TERMS ? <Button full variant="primary" onClick={()=>location.reload()}>{t('Atualizar para ler a versão em vigor')}</Button> : <>
        <CheckRow label={t('Aceito os Termos e as Regras da comunidade.')} checked={accepted} onChange={setAccepted}/>
        <Button full variant="primary" disabled={!accepted||!online||go.isPending} onClick={()=>go.mutate({version:TERMS,accepted:true})}>{t('Aceitar e continuar a publicar')}</Button>
      </>}
      <Button full variant="secondary" onClick={readOnly}>{t('Continuar apenas a consultar')}</Button>
    </footer>
  </dialog>,document.body);
}
