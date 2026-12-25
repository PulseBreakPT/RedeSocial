// A vida do Largo em números: cada coisa que cá existe, e como as pessoas se dão. São só somas, nunca nomes.
import { Download } from 'lucide-react';
import { useMe, useGet } from '../../api/queries';
import { t } from '../../lib/i18n';
import { count } from '../../lib/util';
import { useView } from '../../lib/view';
import { Button } from '../../ui/controls';
import { Line, Select, Text } from '../../ui/kit';
import { RowsSkeleton } from '../../ui/Skeleton';
import { Failed } from '../PostList';
import { Bars, csv, DAYS_ASK, Facts, Panel, than } from './kit';

type Days = '7' | '30' | '90';
const useDays = () => useView<Days>('dias', '30', ['7', '30', '90']);
const Pick = ({ days, set }: { days: Days; set: (v: Days) => void }) => <Select compact label={t('Período')} value={days} onChange={set} options={DAYS_ASK.map(([k, n]) => [k, t(n)])} />;
export function Life() {
  const me = useMe(), [days, setDays] = useDays(), { data: d, error } = useGet('getLife', { days }); if (error) return <Failed error={error} />; if (!d) return <RowsSkeleton />;
  return <><Panel calm title={t('A vida do Largo')} sub={t('Tudo o que cá existe, em somas. De conversas, álbuns e cápsulas só se sabe quantas são.')} action={<Line gap={8} wrap><Pick days={days} set={setDays} />{me.can?.includes('exportar') && <Button small icon={Download} onClick={() => csv('largo-vida.csv', [[t('Área'), t('O quê'), t('Agora'), t('Antes')], ...d.parts.flatMap((g) => g.facts.map((f) => [t(g.name), t(f.name), f.n, f.was ?? '']))])}>{t('Guardar')}</Button>}</Line>}>{null}</Panel>
    <div className="af-life">{d.parts.map((g) => <Panel key={g.name} title={t(g.name)}><table className="a-table"><thead><tr><th className="a-th">{t('O quê')}</th><th className="a-th a-num">{t('Agora')}</th><th className="a-th a-num">{t('Antes')}</th></tr></thead><tbody>{g.facts.map((f) => <tr key={f.id} title={than(f.n, f.was)}><td className="a-td">{t(f.name)}{f.note && <span className="al-below">{f.note}</span>}</td><td className="a-td a-num"><strong>{count(f.n)}</strong></td><td className="a-td a-num af-was">{f.was === undefined ? '' : count(f.was)}</td></tr>)}</tbody></table></Panel>)}</div>
    <div className="av-two"><Panel title={t('De onde são')} sub={t('Só terras com cinco pessoas ou mais')}>{d.cities.length ? <Bars list={d.cities.map((c) => [c.name, c.n])} /> : <Text kind="muted">{t('Ainda não há terras com cinco pessoas.')}</Text>}</Panel><div className="av-pile"><Panel title={t('O que as pessoas escolhem')}><Bars list={d.prefs.map((p) => [t(p.name), p.n])} /></Panel>{d.themes.length > 0 && <Panel title={t('Temas das conversas')}><Bars list={d.themes.map((p) => [t(p.name), p.n])} /></Panel>}</div></div></>;
}
export function Social() {
  const me = useMe(), [days, setDays] = useDays(), { data: d, error } = useGet('getSocial', { days }); if (error) return <Failed error={error} />; if (!d) return <RowsSkeleton />; const pc = (n: number | null) => (n === null ? '—' : `${n}%`), h = d.health;
  return <><Panel title={t('Saúde das conversas')} sub={t('Se as pessoas se respondem, e com que modos')} action={<Pick days={days} set={setDays} />}><Facts list={[[t('Publicações com resposta'), pc(h.answered), h.answered === null ? t('são precisas dez publicações') : undefined], [t('Pares que se responderam'), count(h.both)], [t('Comentários'), count(h.comments)], [t('Denúncias por ódio, assédio ou violência'), h.hot === null ? '—' : `${h.hot}%`, h.hot === null ? t('são precisos cinquenta comentários') : t('dos comentários')]] as [string, React.ReactNode, string?][]} /></Panel>
    <Panel title={t('Como vive cada grupo')} sub={t('Um grupo com menos de dez pessoas não mostra números, para não se perceber quem é')} action={me.can?.includes('exportar') && <Button small icon={Download} onClick={() => csv('largo-grupos.csv', [[t('Grupo'), t('Pessoas'), t('Vieram cá'), t('Disseram alguma coisa'), t('Amigos'), t('Sem amigos')], ...d.segments.filter((s) => s.n !== null).map((s) => [t(s.name), s.n!, s.active!, s.spoke!, s.friends!, s.alone!])])}>{t('Guardar')}</Button>}>{d.segments.every((s) => s.n === null) ? <Text>{t('Ainda não há dez pessoas em nenhum grupo.')}</Text> : <div className="a-scroll af-wide" tabIndex={0} role="region" aria-label={t('Como vive cada grupo')}><table className="a-table"><thead><tr><th className="a-th">{t('Grupo')}</th><th className="a-th a-num">{t('Pessoas')}</th><th className="a-th a-num">{t('Vieram cá')}</th><th className="a-th a-num">{t('Disseram algo')}</th><th className="a-th a-num">{t('Amigos')}</th><th className="a-th a-num">{t('Sem amigos')}</th></tr></thead><tbody>{d.segments.map((s) => <tr key={s.name}><td className="a-td">{t(s.name)}</td>{s.n === null ? <td className="a-td a-num af-was" colSpan={5}>{t('menos de dez pessoas')}</td> : <><td className="a-td a-num">{count(s.n)}</td><td className="a-td a-num">{s.active}%</td><td className="a-td a-num">{s.spoke}%</td><td className="a-td a-num">{s.friends}</td><td className="a-td a-num">{s.alone}%</td></>}</tr>)}</tbody></table></div>}<Text kind="small">{t('Amigos é o número a meio: metade tem mais, metade tem menos.')}</Text></Panel>
  </>;
}
