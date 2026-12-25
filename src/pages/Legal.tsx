// Privacidade, termos, regras, cookies, contactos e aviso legal: a mesma página, com o texto que o endereço pede.
import * as stylex from '@stylexjs/stylex';
import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { TERMS } from '../../core/terms';
import { DEMO } from '../api/backend';
import { Frame } from '../legal/Frame';
import { DOCS, MISSING, type Block } from '../legal/textos';
import { lang, t } from '../lib/i18n';
import { bp, c, font } from '../theme/tokens.stylex';
import Denounce from './Denounce';

const s = stylex.create({
  text: { display: 'grid', gap: 40, maxWidth: 780, fontSize: 16, lineHeight: 1.6 },
  short: { display: 'grid', gap: 10, padding: { default: 24, [bp.phone]: 18 }, borderRadius: 18, backgroundColor: c.inset }, shortTitle: { fontFamily: font.big, fontSize: 18, fontWeight: 750, letterSpacing: '-.03em' },
  list: { display: 'grid', gap: 8, paddingLeft: 18, listStyle: 'disc' }, note: { fontSize: 14, lineHeight: 1.5, color: c.muted },
  part: { display: 'grid', gap: 14 }, h2: { fontSize: { default: 24, [bp.phone]: 22 }, fontWeight: 750, lineHeight: 1.2, letterSpacing: '-.035em' },
  rows: { borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.edge }, row: { display: 'grid', gridTemplateColumns: { default: '236px minmax(0, 1fr)', [bp.phone]: 'minmax(0, 1fr)' }, gap: { default: 20, [bp.phone]: 4 }, paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.edge }, term: { fontWeight: 700, lineHeight: 1.5 }, detail: { color: c.second, overflowWrap: 'anywhere' },
  a: { color: c.link, fontWeight: 600, textDecorationLine: 'underline', textUnderlineOffset: 3 }, missing: { paddingInline: 6, borderRadius: 6, backgroundColor: c.soft, color: c.link, fontWeight: 650 },
});
const TOKEN = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)|⟦(.+?)⟧/g;
/** Negrito, ligações e o que falta preencher. Os textos são nossos: não passa por aqui nada escrito por outros. */
function rich(v: string): ReactNode[] {
  const out: ReactNode[] = []; let at = 0;
  for (const m of v.matchAll(TOKEN)) { out.push(v.slice(at, m.index)); at = m.index + m[0].length; const [, bold, name, to, gap] = m, key = m.index; out.push(bold ? <strong key={key}>{bold}</strong> : gap ? <mark key={key} {...stylex.props(s.missing)}>{gap}</mark> : to!.startsWith('/') ? <Link key={key} to={to!} {...stylex.props(s.a)}>{name}</Link> : <a key={key} href={to} {...(!to!.startsWith('mailto:') && { target: '_blank', rel: 'noreferrer' })} {...stylex.props(s.a)}>{name}</a>); }
  return [...out, v.slice(at)];
}
const Part = ({ block: b }: { block: Block }) => typeof b === 'string' ? <p>{rich(b)}</p>
  : 'list' in b ? <ul {...stylex.props(s.list)}>{b.list.map((k) => <li key={k}>{rich(k)}</li>)}</ul>
    : <dl {...stylex.props(s.rows)}>{b.rows.map(([k, v]) => <div key={k} {...stylex.props(s.row)}><dt {...stylex.props(s.term)}>{k}</dt><dd {...stylex.props(s.detail)}>{rich(v)}</dd></div>)}</dl>;

/** Um só ficheiro para tudo o que se abre sem conta, para o arranque não ter de conhecer mais nenhum. */
export default function Legal() { return /denunciar\/*$/.test(useLocation().pathname) ? <Denounce /> : <Text />; }
function Text() {
  const { pathname, hash } = useLocation(), doc = DOCS.find((d) => d.path === pathname.replace(/\/+$/, '')) ?? DOCS[0]!, gaps = JSON.stringify(doc).includes(MISSING);
  useEffect(() => { const el = hash && document.getElementById(hash.slice(1)); if (el) el.scrollIntoView(); else scrollTo(0, 0); }, [pathname, hash]);
  return (
    <Frame path={doc.path} title={doc.title} lead={doc.lead}><article {...stylex.props(s.text)}>
      <div {...stylex.props(s.short)}><h2 {...stylex.props(s.shortTitle)}>{t('Em poucas palavras')}</h2><ul {...stylex.props(s.list)}>{doc.short.map((k) => <li key={k}>{rich(k)}</li>)}</ul></div>
      {(lang !== 'pt' || DEMO || gaps) && <div {...stylex.props(s.note)}>{lang !== 'pt' && <p>{t('Este texto só existe em português, e é essa a versão que vale.')}</p>}{DEMO && <p>{t('Estás na demonstração: não há servidor e tudo o que fazes fica só neste navegador. O texto descreve a rede com contas reais. Aqui, a meteorologia é pedida pelo teu navegador.')}</p>}{gaps && <p>{t('O que está assinalado como «Por preencher» fica completo antes de a rede abrir a pessoas reais.')}</p>}</div>}
      {doc.parts.map((p) => <section key={p.id} id={p.id} {...stylex.props(s.part)}><h2 {...stylex.props(s.h2)}>{p.title}</h2>{p.body.map((b, i) => <Part key={i} block={b} />)}</section>)}
      <p {...stylex.props(s.note)}>{t('Em vigor desde {date}.', { date: new Date(`${TERMS}T12:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
    </article></Frame>
  );
}
