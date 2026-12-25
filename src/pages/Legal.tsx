// Privacidade, termos, regras, cookies, contactos e aviso legal: a mesma página, com o texto que o endereço pede.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { TERMS } from '../../core/terms';
import { DEMO } from '../api/backend';
import { rich, Part } from '../legal/Blocks';
import { Frame } from '../legal/Frame';
import { CONTACT, DOCS, MISSING } from '../legal/textos';
import { lang, t } from '../lib/i18n';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, GoButton } from '../ui/controls';
import { Line } from '../ui/kit';
import Denounce from './Denounce';
import Help from './Help';

const s = stylex.create({
  text: { display: 'grid', gap: 40, maxWidth: 780, fontSize: 16, lineHeight: 1.6 },
  short: { display: 'grid', gap: 10, padding: { default: 24, [bp.phone]: 18 }, borderRadius: 18, backgroundColor: c.inset }, shortTitle: { fontFamily: font.big, fontSize: 18, fontWeight: 750, letterSpacing: '-.03em' },
  list: { display: 'grid', gap: 8, paddingLeft: 18, listStyle: 'disc' }, note: { fontSize: 14, lineHeight: 1.5, color: c.muted },
  part: { display: 'grid', gap: 14 }, h2: { fontSize: { default: 24, [bp.phone]: 22 }, fontWeight: 750, lineHeight: 1.2, letterSpacing: '-.035em' },
});
/** Um só ficheiro para tudo o que se abre sem conta, para o arranque não ter de conhecer mais nenhum. */
export default function Legal() { const at = useLocation().pathname.replace(/\/+$/, ''); return at === '/denunciar' ? <Denounce /> : at === '/ajuda' ? <Help /> : <Text />; }
/** O que se pode fazer já em cada página, sem ter de procurar no texto. */
const NEXT: Record<string, () => [string, string][]> = {
  '/privacidade': () => [['/definicoes/dados', t('Levar os meus dados')], ['/definicoes/privacidade', t('Escolher quem vê')], ['/definicoes/conta', t('Apagar a conta')]],
  '/regras': () => [['/denunciar', t('Denunciar conteúdo')], ['/definicoes/casos', t('Ver as minhas denúncias')]], '/termos': () => [['/definicoes/casos', t('Recorrer de uma decisão')]],
  '/contactos': () => [['/ajuda', t('Ajuda')], ['/denunciar', t('Denunciar conteúdo')]], '/direitos-de-autor': () => [['/denunciar?motivo=direitos', t('Fazer um pedido')]], '/sobre': () => [['/entrar', t('Criar conta')], ['/ajuda', t('Como funciona')]],
};
function Copied({ text }: { text: string }) { const [done, setDone] = useState(false); return <Button onClick={() => void navigator.clipboard.writeText(text).then(() => setDone(true), () => {})}>{done ? t('Copiado') : t('Copiar o contacto')}</Button>; }
function Text() {
  const { pathname, hash } = useLocation(), doc = DOCS.find((d) => d.path === pathname.replace(/\/+$/, '')) ?? DOCS[0]!, gaps = JSON.stringify(doc).includes(MISSING);
  useEffect(() => { const el = hash && document.getElementById(hash.slice(1)); if (el) el.scrollIntoView(); else scrollTo(0, 0); }, [pathname, hash]);
  return (
    <Frame path={doc.path} title={doc.title} lead={doc.lead}><article {...stylex.props(s.text)}>
      <div {...stylex.props(s.short)}><h2 {...stylex.props(s.shortTitle)}>{t('Em poucas palavras')}</h2><ul {...stylex.props(s.list)}>{doc.short.map((k) => <li key={k}>{rich(k)}</li>)}</ul>{(NEXT[doc.path] || doc.path === '/contactos') && <Line gap={8} wrap>{NEXT[doc.path]?.().map(([to, name]) => <GoButton key={to} small to={to}>{name}</GoButton>)}{doc.path === '/contactos' && CONTACT.includes('@') && <Copied text={CONTACT.replace(/^\[([^\]]+)\].*$/, '$1')} />}</Line>}</div>
      {(lang !== 'pt' || (DEMO && !doc.guide) || gaps) && <div {...stylex.props(s.note)}>{lang !== 'pt' && <p>{doc.guide ? t('Este texto só existe em português.') : t('Este texto só existe em português, e é essa a versão que vale.')}</p>}{DEMO && !doc.guide && <p>{t('Estás na demonstração: não há servidor e tudo o que fazes fica só neste navegador. O texto descreve a rede com contas reais. Aqui, a meteorologia é pedida pelo teu navegador.')}</p>}{gaps && <p>{t('O que está assinalado como «Por preencher» fica completo antes de a rede abrir a pessoas reais.')}</p>}</div>}
      {doc.parts.map((p) => <section key={p.id} id={p.id} {...stylex.props(s.part)}><h2 {...stylex.props(s.h2)}>{p.title}</h2>{p.body.map((b, i) => <Part key={i} block={b} />)}</section>)}
      {!doc.guide && <p {...stylex.props(s.note)}>{t('Em vigor desde {date}.', { date: new Date(`${TERMS}T12:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>}
    </article></Frame>
  );
}
