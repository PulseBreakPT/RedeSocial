// Quem fez o que o Largo usa: letras, mapas, meteorologia e código. A lista de código faz-se sozinha em cada publicação.
import * as stylex from '@stylexjs/stylex';
import { useEffect, useState } from 'react';
import { ChevronDown, ScrollText } from 'lucide-react';
import { rich, Part } from '../legal/Blocks';
import { Frame } from '../legal/Frame';
import { flow, LETTERS } from '../legal/letras';
import { t } from '../lib/i18n';
import { plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { fold } from '../../core/text';
import { Empty, Icon } from '../ui/controls';
import { SearchField, Text } from '../ui/kit';

type Made = typeof import('virtual:licencas')['default'];
const s = stylex.create({
  text: { display: 'grid', gap: 12, maxWidth: 820, fontSize: 16, lineHeight: 1.6 }, part: { display: 'grid', gap: 16 }, h2: { fontSize: { default: 31, [bp.phone]: 25 }, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.035em' },
  list: { borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.edge }, row: { borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.edge },
  head: { width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 8, textAlign: 'left', color: c.ink, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2, borderRadius: 8 },
  name: { flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere', fontWeight: 600 }, small: { color: c.muted, fontSize: 14, fontWeight: 500 }, turn: { color: c.muted, transitionProperty: 'rotate', transitionDuration: '260ms' }, up: { rotate: '180deg' },
  open: { display: 'grid', gap: 12, paddingBottom: 16 }, licence: { maxHeight: 320, overflow: 'auto', padding: 16, borderRadius: 12, backgroundColor: c.inset, color: c.second, fontFamily: 'inherit', fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
});
/** Uma linha que abre o aviso e o texto da licença. O texto só se desenha quando se pede. */
function Row({ name, note, by, text, url }: { name: string; note: string; by: string[]; text: string; url: string }) {
  const [open, setOpen] = useState(false);
  return <li {...stylex.props(s.row)}><button type="button" aria-expanded={open} onClick={() => setOpen(!open)} {...stylex.props(s.head)}><span {...stylex.props(s.name)}>{name}</span><span {...stylex.props(s.small)}>{note}</span><Icon as={ChevronDown} size={18} style={[s.turn, open && s.up]} /></button>
    {open && <div {...stylex.props(s.open)}>{by.map((k) => <p key={k} {...stylex.props(s.small)}>{k}</p>)}<pre tabIndex={0} aria-label={t('Licença de {name}', { name })} {...stylex.props(s.licence)}>{flow(text)}</pre><p>{rich(`[${t('Ver a origem')}](${url})`)}</p></div>}</li>;
}
const DATA = [{ list: ['Mapas: © contribuidores do [OpenStreetMap](https://www.openstreetmap.org/copyright), licença ODbL.', 'Meteorologia: [MET Norway](https://api.met.no/) e [Open-Meteo](https://open-meteo.com/), licença CC BY 4.0.', 'Nomes de terras: [GeoNames](https://www.geonames.org/), licença CC BY 4.0.'] }];
export default function Licences() {
  const [made, setMade] = useState<Made>(), [font, setFont] = useState(''), [lost, setLost] = useState(false), [q, setQ] = useState('');
  useEffect(() => { scrollTo(0, 0); void import('virtual:licencas').then((m) => setMade(m.default), () => setLost(true)); void fetch(`${import.meta.env.BASE_URL}fonts/LICENCAS.txt`).then((r) => (r.ok ? r.text() : ''), () => '').then((v) => setFont(v.slice(Math.max(0, v.indexOf('SIL OPEN FONT LICENSE'))).split(/\n(?=Copyright )/)[0]!.trim())); }, []);
  const code = (id: string, title: string, lead: string, site: boolean) => { const every = made?.list.filter((k) => k.site === site), list = every?.filter((k) => fold(`${k.name} ${k.licence}`).includes(fold(q.trim()))); if (q.trim() && !list?.length) return null; return <section id={id} {...stylex.props(s.part)}><h2 {...stylex.props(s.h2)}>{title}</h2><p>{lead}{every && ` ${t('São {n}.', { n: plural(every.length, 'peça', 'peças') })}`}</p><ul {...stylex.props(s.list)}>{list?.map((k) => <Row key={k.name + k.version} name={k.name} note={`${k.licence}, ${k.version}`} by={k.by} text={made!.texts[k.text]!} url={k.url} />)}</ul></section>; };
  return (
    <Frame path="/licencas" title={t('Licenças')} lead={t('O Lusorae também se faz com o que outras pessoas criaram e partilharam. Aqui está quem são. Obrigado a todas.')} facts={made ? [plural(made.list.length, 'peça de código', 'peças de código'), plural(LETTERS.length, 'letra', 'letras')] : []}
      parts={[{ id: 'letras', title: t('Letras') }, { id: 'dados', title: t('Mapas e dados') }, { id: 'navegador', title: t('No teu navegador') }, { id: 'servidor', title: t('No servidor') }]}>
      <article data-folhas {...stylex.props(s.text)}>
        <section id="letras" {...stylex.props(s.part)}><h2 {...stylex.props(s.h2)}>{t('Letras')}</h2><p>{t('Todas com a licença SIL Open Font 1.1. Carrega numa para veres o aviso e o texto.')}</p><ul {...stylex.props(s.list)}>{LETTERS.map((k) => <Row key={k.name} name={k.name} note={t(k.use)} by={[k.by]} text={font} url={k.url} />)}</ul></section>
        <p><a href={`${import.meta.env.BASE_URL}fonts/LICENCAS-CODIGO.txt`}>{t('Consultar os avisos originais completos e licenças do código (texto)')}</a></p>
        <section id="dados" {...stylex.props(s.part)}><h2 {...stylex.props(s.h2)}>{t('Mapas e dados')}</h2>{DATA.map((k, i) => <Part key={i} block={k} />)}</section>
        {lost ? <Empty icon={ScrollText} title={t('A lista não abriu')}>{t('Vê a ligação e tenta outra vez daqui a nada.')}</Empty> : <><div><SearchField label={t('Procurar uma peça de código ou uma licença')} value={q} maxLength={60} onChange={setQ} /><div role="status"><Text kind="muted">{q.trim() && made && (made.list.some((k) => fold(`${k.name} ${k.licence}`).includes(fold(q.trim()))) ? '' : t('Não encontrámos nada com esse nome.'))}</Text></div></div>{code('navegador', t('No teu navegador'), t('O código que chega ao teu aparelho quando abres o Lusorae.'), true)}{code('servidor', t('No servidor'), t('O código que só corre do nosso lado.'), false)}</>}
      </article>
    </Frame>
  );
}
