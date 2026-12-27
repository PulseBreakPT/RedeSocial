import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { TERMS } from '../../core/termsVersion';
import { t } from '../lib/i18n';
import { compareLegalDocuments, previousDocuments, type LegalSectionChange } from './changes';
import { rich } from './Blocks';
import { DOCS } from './textos';
import './legal-changes.css';

type Result={status:'loading'|'unknown'|'error'|'ready'; items?:LegalSectionChange[]};
export default function LegalChanges({from}:{from:string|null}){
  const [result,setResult]=useState<Result>({status:from?'loading':'unknown'});
  useEffect(()=>{
    let active=true;
    if(!from){setResult({status:'unknown'});return;}
    setResult({status:'loading'});
    void previousDocuments(from).then(value=>{if(active)setResult(value?{status:'ready',items:compareLegalDocuments(value,DOCS)}:{status:'unknown'});},()=>{if(active)setResult({status:'error'});});
    return()=>{active=false;};
  },[from]);
  return <section className="lus-legal-changes" id="alteracoes" aria-label={t('O que mudou')}>
    <h2>{t('O que mudou')}</h2>
    <p>{t('Versão em vigor')}: <span className="lus-legal-version">{TERMS}</span></p>
    {from&&<p>{t('Versão anterior')}: <span className="lus-legal-version">{from}</span></p>}
    {result.status==='loading'&&<p role="status">{t('A comparar as versões…')}</p>}
    {result.status==='unknown'&&<p>{t('Não foi possível identificar uma versão anterior exata. Consulta os documentos em vigor; não presumimos que já tenhas aceitado uma versão específica.')}</p>}
    {result.status==='error'&&<p role="status">{t('Não foi possível carregar a comparação. Os documentos em vigor continuam disponíveis nesta página.')}</p>}
    {result.status==='ready'&&(!result.items?.length?<p>{t('Não foram encontradas diferenças nos documentos versionados.')}</p>:result.items.map(section=><article key={section.path+':'+section.id} className="lus-legal-change">
      <h3>{section.document} · {section.section}</h3>
      <Link to={section.path+(section.id?'#'+section.id:'')}>{t('Consultar a secção em vigor')}</Link>
      {section.changes.map((change,i)=><div className="lus-legal-diff" key={i}>
        <strong>{change.label} · {t(change.before?(change.after?'Alterado':'Retirado'):'Adicionado')}</strong>
        {change.after&&<p>{rich(change.after)}</p>}
        {change.before&&<details><summary>{t('Texto anterior')}</summary><p>{change.before.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\*\*/g,'')}</p></details>}
      </div>)}
    </article>))}
    <p>{t('A consulta das alterações não constitui aceitação. Depois de as reveres, volta ao Lusorae para escolher se aceitas os termos e regras.')}</p>
  </section>;
}
