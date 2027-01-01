// Privacidade, termos, regras, cookies, contactos e aviso legal: a mesma página, com o texto que o endereço pede.
import * as stylex from '@stylexjs/stylex';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router';
import { TERMS, TERMS_DATE } from '../../core/termsVersion';
import { DEMO } from '../api/backend';
import { rich, Part } from '../legal/Blocks';
import { Casos, type Caso } from '../legal/Casos';
import { Frame } from '../legal/Frame';
import { CalendarDays, Compass, Database, Flag, KeyRound, MessageCircle, Phone, UsersRound } from 'lucide-react';
import { CONTACT, DOCS, MISSING } from '../legal/textos';
import { t } from '../lib/i18n';
import { deckTheme } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, GoButton } from '../ui/controls';
import { Line } from '../ui/kit';
import LegalChanges from '../legal/LegalChanges';

const s = stylex.create({
  text: { display: 'grid', gap: 8, maxWidth: 820, fontSize: 16, lineHeight: 1.6 },
  short: { display: 'grid', gap: 8, padding: { default: 16, [bp.phone]: 18 }, borderRadius: 16, backgroundColor: c.inset }, shortTitle: { fontFamily: font.big, fontSize: 20, fontWeight: 700, letterSpacing: '-.03em' },
  list: { display: 'grid', gap: 8, paddingLeft: 18, listStyle: 'disc' }, note: { fontSize: 14, lineHeight: 1.5, color: c.muted },
  part: { display: 'grid', gap: 12 }, h2: { fontSize: { default: 31, [bp.phone]: 25 }, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.035em' },
});
const Vitrina = lazy(() => import('../features/pecas/Vitrina').then((m) => ({ default: m.Vitrina })));
/** Só os documentos legais partilham este módulo; ajuda, denúncias e licenças têm rotas próprias. */
export default function Legal() { return <Text />; }
/** O que se pode fazer já em cada página, sem ter de procurar no texto. */
const NEXT: Record<string, () => [string, string][]> = {
  '/privacidade': () => [['/definicoes/dados', t('Levar os meus dados')], ['/definicoes/privacidade', t('Escolher quem vê')], ['/apagar-conta', t('Apagar a conta')]],
  '/regras': () => [['/denunciar', t('Denunciar conteúdo')], ['/definicoes/casos', t('Ver as minhas denúncias')]], '/termos': () => [['/definicoes/casos', t('Recorrer de uma decisão')]],
  '/direitos-de-autor': () => [['/denunciar?motivo=direitos', t('Fazer um pedido')]], '/sobre': () => [['/entrar', t('Criar conta')], ['/ajuda', t('Como funciona')]],
};
/** Nas páginas que servem para encontrar um caminho, os caminhos vêm primeiro. */
const WAYS: Record<string, () => [string, Caso[]]> = {
  '/contactos': () => [t('De que precisas?'), [[Phone, t('Alguém está em perigo'), t('Liga já o 112'), 'tel:112'], [Flag, t('Vi uma coisa que não devia estar aqui'), t('Denunciar conteúdo'), '/denunciar'], [KeyRound, t('Não consigo entrar'), t('Recuperar a conta'), '/ajuda#palavra-passe'], [Database, t('Quero os meus dados'), t('Levar uma cópia'), '/definicoes/dados']]],
  '/sobre': () => [t('Por onde queres começar?'), [[Compass, t('Ver o que se conta'), t('Publicações, fotografias e vídeos'), '/explorar'], [CalendarDays, t('Combinar alguma coisa'), t('Do café ao jantar de anos'), '/eventos'], [UsersRound, t('Encontrar a tua gente'), t('Comunidades com regras próprias'), '/grupos'], [MessageCircle, t('Pôr a conversa em dia'), t('Mensagens e chamadas'), '/mensagens']]],
};
function Copied({ text }: { text: string }) { const [done, setDone] = useState(false); return <Button onClick={() => void navigator.clipboard.writeText(text).then(() => setDone(true), () => {})}>{done ? t('Copiado') : t('Copiar o contacto')}</Button>; }
function Text() {
  const { pathname, hash, search } = useLocation(), doc = DOCS.find((d) => d.path === pathname.replace(/\/+$/, '')) ?? DOCS[0]!, gaps = JSON.stringify(doc).includes(MISSING);
  useEffect(() => { const el = hash && document.getElementById(hash.slice(1)); if (el) el.scrollIntoView(); else scrollTo(0, 0); }, [pathname, hash]);
  return (
    <Frame path={doc.path} title={doc.title} lead={doc.lead} facts={[t('{n} min de leitura', { n: Math.max(1, Math.round(JSON.stringify(doc.parts).split(/\s+/).length / 200)) }), ...(doc.guide ? [] : [t('Em vigor desde {date}', { date: new Date(`${TERMS_DATE}T12:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) }), t('Versão {version}', {version:TERMS})])]} parts={doc.path==='/termos'?[{id:'alteracoes',title:t('O que mudou')},...doc.parts]:doc.parts}><article data-folhas {...stylex.props(s.text)}>
      {doc.path==='/termos'&&<LegalChanges from={new URLSearchParams(search).get('desde')}/>}
      <div data-breve {...stylex.props(deckTheme, s.short)}><h2 {...stylex.props(s.shortTitle)}>{t('Em poucas palavras')}</h2><ul {...stylex.props(s.list)}>{doc.short.map((k) => <li key={k}>{rich(k)}</li>)}</ul>{(NEXT[doc.path] || doc.path === '/contactos') && <Line gap={8} wrap>{NEXT[doc.path]?.().map(([to, name]) => <GoButton key={to} small variant={to === '/entrar' ? 'primary' : 'secondary'} to={to}>{name}</GoButton>)}{doc.path === '/contactos' && CONTACT.includes('@') && <Copied text={CONTACT.replace(/^\[([^\]]+)\].*$/, '$1')} />}</Line>}</div>
      {doc.path === '/sobre' && <Suspense fallback={<div style={{ minHeight: 560 }} />}><Vitrina /></Suspense>}
      {WAYS[doc.path] && (([title, list]) => <Casos title={title} list={list} />)(WAYS[doc.path]!())}
      {((DEMO && !doc.guide) || gaps) && <div {...stylex.props(s.note)}>{DEMO && !doc.guide && <p>{t('Estás na demonstração: não há servidor e tudo o que fazes fica só neste navegador. O texto descreve a rede com servidor. Aqui, a meteorologia é pedida pelo teu navegador.')}</p>}{gaps && <p>{t('O que está assinalado como «Por preencher» fica completo antes de a rede abrir a pessoas reais.')}</p>}</div>}
      {doc.parts.map((p) => <section key={p.id} id={p.id} {...stylex.props(s.part)}><h2 {...stylex.props(s.h2)}>{p.title} <Link to={`#${p.id}`} className="x-ancora" aria-label={t('Ligação para {name}', { name: p.title })}>#</Link></h2>{p.body.map((b, i) => <Part key={i} block={b} />)}</section>)}
    </article></Frame>
  );
}
