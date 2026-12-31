// Ajuda: perguntas frequentes, com pesquisa. Abre-se sem conta, porque quem mais precisa pode não conseguir entrar.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { fold } from '../../core/text';
import { Part, rich } from '../legal/Blocks';
import { HELP, type Ask } from '../legal/ajuda';
import { Casos } from '../legal/Casos';
import { Frame } from '../legal/Frame';
import { Eye, HeartHandshake, KeyRound, ShieldAlert } from 'lucide-react';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Button } from '../ui/controls';
import { Line, SearchField, Sr, Text } from '../ui/kit';

const s = stylex.create({
  text: { display: 'grid', gap: 12, maxWidth: 820, fontSize: 16, lineHeight: 1.6 }, h2: { fontSize: { default: 31, [bp.phone]: 25 }, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.035em', marginBottom: 8 },
  ask: { borderRadius: 12, backgroundColor: { default: 'transparent', ':hover': c.inset }, paddingInline: 16, marginInline: -16 }, q: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 60, paddingBlock: 12, borderRadius: 12, fontSize: 16, fontWeight: 600, lineHeight: 1.4, cursor: 'pointer', color: { default: c.ink, ':hover': c.link }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
  a: { display: 'grid', gap: 16, paddingBottom: 20, color: c.second }, sign: { flexShrink: 0, display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: '50%', backgroundColor: c.hover, fontSize: 20, fontWeight: 600, color: c.ink },
});
const said = (k: Ask) => fold(`${k.q} ${k.also ?? ''} ${JSON.stringify(k.a).replace(/\]\([^)]*\)/g, '')}`);

function One({ ask, open }: { ask: Ask; open: boolean }) {
  const [on, setOn] = useState(open), [good, setGood] = useState<boolean>(); useEffect(() => setOn(open), [open]);
  return <details id={ask.id} open={on} onToggle={(e) => setOn(e.currentTarget.open)} {...stylex.props(s.ask)}><summary {...stylex.props(s.q)}><h3>{ask.q}</h3><span aria-hidden {...stylex.props(s.sign)}>{on ? '−' : '+'}</span></summary><div {...stylex.props(s.a)}>{ask.a.map((b, i) => <Part key={i} block={b} />)}<div role="status">{good === undefined ? <Line gap={8} wrap><Text as="span" kind="small">{t('Deu para perceber?')}</Text><Button variant="yes" small onClick={() => setGood(true)}>{t('Sim')}</Button><Button variant="no" small onClick={() => setGood(false)}>{t('Não')}</Button></Line> : good ? <Text kind="small">{t('Ainda bem.')}</Text> : <p>{rich(`[${t('Conta-nos o que falta')}](/contactos)`)}</p>}</div></div></details>;
}
export default function Help() {
  const { hash } = useLocation(), at = hash.slice(1), [search, setSearch] = useState({ at, q: '' });
  // Um salto para outra pergunta não pode ficar escondido pela pesquisa anterior.
  const q = search.at === at ? search.q : '';
  if (search.at !== at) setSearch({ at, q: '' });
  const setQ = (value: string) => setSearch({ at, q: value }), words = useMemo(() => { const all = fold(q).split(/[^a-z0-9]+/).filter(Boolean), long = all.filter((w) => w.length > 2); return long.length ? long : all; }, [q]);
  // Primeiro as que têm todas as palavras; se não houver, as que têm alguma.
  const all = (k: Ask) => words.every((w) => said(k).includes(w)), some = (k: Ask) => words.some((w) => said(k).includes(w)), fits = HELP.some((g) => g.asks.some(all)) ? all : some;
  const found = HELP.map((g) => ({ ...g, asks: g.asks.filter(fits) })).filter((g) => g.asks.length), n = found.reduce((sum, g) => sum + g.asks.length, 0);
  useEffect(() => { const el = at && document.getElementById(at); if (el) el.scrollIntoView(); else scrollTo(0, 0); }, [at]);
  return (
    <Frame path="/ajuda" title={t('Ajuda')} lead={t('As dúvidas que toda a gente tem, com respostas simples. Não precisas de ter conta para as ler.')} facts={[plural(HELP.reduce((n, g) => n + g.asks.length, 0), 'resposta', 'respostas')]} parts={words.length ? [] : HELP}><div data-folhas {...stylex.props(s.text)}>
      <div><SearchField label={t('Procurar na ajuda')} value={q} onChange={setQ} /><div role="status"><Sr>{words.length ? plural(n, 'resultado', 'resultados') : ''}</Sr></div></div>
      {!words.length && <Casos title={t('O que mais se pergunta')} list={[[KeyRound, t('Não consigo entrar'), t('Recuperar a palavra-passe'), '#palavra-passe'], [ShieldAlert, t('Alguém entrou na minha conta'), t('O que fazer primeiro'), '#roubada'], [Eye, t('Quem vê o que publico'), t('Escolher para quem é'), '#quem-ve'], [HeartHandshake, t('Não estou bem'), t('Com quem podes falar já'), '#ajuda-urgente']]} />}
      {found.map((g) => <section key={g.id} id={g.id}><h2 {...stylex.props(s.h2)}>{g.title}</h2>{g.asks.map((k) => <One key={k.id} ask={k} open={k.id === at || (words.length > 0 && n < 4)} />)}</section>)}
      <section><h2 {...stylex.props(s.h2)}>{n ? t('Não encontraste o que procuravas?') : t('Não encontrámos nada com essas palavras')}</h2><p>{n ? rich(`[${t('Escreve-nos')}](/contactos)`) : t('Tenta com outras palavras. Se não der, escreve-nos na página Contactos.')}</p></section>
    </div></Frame>
  );
}
