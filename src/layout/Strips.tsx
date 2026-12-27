import * as stylex from '@stylexjs/stylex';
import { Moon, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { useMe, useMethods } from '../api/queries';
import { t } from '../lib/i18n';
import { bp, c } from '../theme/tokens.stylex';
import { newer } from '../lib/pwa';
import { outbox } from '../lib/outbox';
import { Button, GoButton, Icon } from '../ui/controls';

const s = stylex.create({
  termsFallback: { display: 'grid', gap: 8, minWidth: 0, paddingBlock: 12, paddingInline: { default: 40, [bp.phone]: 12 }, backgroundColor: c.soft, color: c.ink, fontSize: 13, lineHeight: 1.45, overflowWrap: 'anywhere' },
  termsActions: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, minWidth: 0 },
  termsButton: { width: '100%', minWidth: 0, minHeight: 44, whiteSpace: 'normal', overflowWrap: 'anywhere', paddingInline: 8 },
  termsFull: { gridColumn: '1 / -1', minWidth: 0 },
  strip: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', paddingBlock: 10, paddingInline: { default: 40, [bp.phone]: 16 }, backgroundColor: c.soft, color: c.ink, fontSize: 14, fontWeight: 500 }, grow: { flexGrow: 1, flexBasis: 220 },
});
/** O aviso que já se fechou não volta, mesmo depois de atualizar a página. */
function useKept(key: string) { const [v, set] = useState(() => { try { return localStorage.getItem(key); } catch { return null; } }); return [v, (n: string) => { set(n); try { localStorage.setItem(key, n); } catch { /* só nesta visita */ } }] as const; }
/** Carregar a confirmação apenas para contas pendentes; uma falha não bloqueia a navegação. */
function TermsPrompt({version,online}:{version:string;online:boolean}) {
  const [Prompt,setPrompt]=useState<ComponentType<{version:string;online:boolean}>>(), [failed,setFailed]=useState(false);
  useEffect(()=>{let mounted=true;void import('./TermsPrompt').then(m=>{if(mounted)setPrompt(()=>m.default);},()=>{if(mounted)setFailed(true);});return()=>{mounted=false;};},[]);
  if(Prompt)return <Prompt version={version} online={online}/>;
  return <section role="status" {...stylex.props(s.termsFallback)}><span>{t('Aceita a versão atual para publicar ou enviar conteúdo.')} ({version}) {failed?t('Não foi possível carregar a confirmação.'):t('A carregar a confirmação…')}</span><div {...stylex.props(s.termsActions)}><GoButton small full style={s.termsButton} to="/termos">{t('Ler os termos')}</GoButton><GoButton small full style={s.termsButton} to="/regras">{t('Ler as regras')}</GoButton>{failed&&<div {...stylex.props(s.termsFull)}><Button small full style={s.termsButton} onClick={()=>location.reload()}>{t('Atualizar')}</Button></div>}</div></section>;
}
/** Faixas no topo: avisos da equipa, conta por autorizar, descanso definido por um responsável, email por confirmar. */
export function Strips({ online }: { online: boolean }) {
  const me = useMe(), { server } = useMethods(), fresh = newer.use(), waiting = outbox.use().filter((w) => w.user === me.id).length;
  const [shut, setShut] = useKept('largo:aviso');
  const ageNeedsReview=!Number.isFinite(me.age)||me.age<13;
  return (
    <>
      {!online && <div role="status" {...stylex.props(s.strip)}><span {...stylex.props(s.grow)}>{server ? t('Sem ligação. Vês o que já estava guardado; o resto segue assim que voltar.') : t('Ficaste sem rede.')}{waiting > 0 && ` ${t('Mensagens por enviar: {n}.', { n: waiting })}`}</span></div>}
      {fresh && <div role="status" {...stylex.props(s.strip)}><span {...stylex.props(s.grow)}>{t('Há uma versão nova do Lusorae.')}</span><Button small variant="primary" onClick={() => location.reload()}>{t('Atualizar')}</Button></div>}
      {me.pendingTerms && <TermsPrompt key={me.id+':'+me.pendingTerms} version={me.pendingTerms} online={online}/>}
      {me.site?.map((k) => (k.fixed || shut !== k.id) && <div key={k.id} role="status" {...stylex.props(s.strip)}><span {...stylex.props(s.grow)}>{k.text}</span>{k.href && <GoButton small to={k.href}>{t('Ver')}</GoButton>}{!k.fixed && <Button small onClick={() => setShut(k.id)}>{t('Fechar')}</Button>}</div>)}
      {me.blockedNow && <div role="status" {...stylex.props(s.strip)}><Icon as={me.guard === 'ativa' ? Moon : ShieldAlert} size={19} /><span {...stylex.props(s.grow)}>{t(me.blockedNow)}</span>{me.guard === 'ativa' && (me.asked ? <span>{t('Já pediste mais tempo. Agora é esperar.')}</span> : <Button small onClick={() => void import('../features/care-extras').then((m) => m.openAskTime())}>{t('Pedir mais tempo')}</Button>)}{ageNeedsReview ? <GoButton small to="/definicoes/apoio?pedido=correcao-idade">{t('Pedir correção da idade')}</GoButton> : me.guard !== 'ativa' && <GoButton small to="/definicoes/familia">{me.guard === 'pedido' ? t('Ver pedido') : t('Pedir autorização')}</GoButton>}</div>}
    </>
  );
}
