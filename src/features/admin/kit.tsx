// Peças do painel da equipa: folhas, barras, linhas e a grelha das horas. Uma só cor para os dados; o resto é tinta.
import { Download, Table2 } from 'lucide-react';
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { locale, t } from '../../lib/i18n';
import { count, download } from '../../lib/util';
import { Button } from '../../ui/controls';
import { Sr, Text } from '../../ui/kit';
import { c, ease, font } from '../../theme/tokens.stylex';
import './admin.css';

/** As cores do tema, para o `admin.css`. Vai na raiz do painel e na ficha, que se abre fora dela. */
export const TINTA = { '--ink': c.ink, '--second': c.second, '--muted': c.muted, '--paper': c.paper, '--inset': c.inset, '--hover': c.hover, '--edge': c.edge, '--rule': c.rule, '--field': c.field, '--link': c.link, '--soft': c.soft, '--act': c.act, '--on-act': c.onAct, '--solid': c.solid, '--live': c.live, '--danger': c.danger, '--font-big': font.big, '--ease-out': ease.out } as CSSProperties;


export const Panel = ({ title, sub, action, calm, children }: { title: string; sub?: ReactNode; action?: ReactNode; calm?: boolean; children: ReactNode }) => <section aria-label={title} className={`a-panel ${calm ? 'a-calm' : ''}`}><header className="a-head"><div><h2 className="a-h2">{title}</h2>{sub && <Text kind="muted">{sub}</Text>}</div>{action}</header>{children}</section>;
/** Números soltos, sem caixas à volta. */
export const Facts = ({ list }: { list: (readonly [string, ReactNode, string?])[] }) => <dl className="a-facts">{list.map(([name, value, note]) => <div key={name} className="a-fact"><dt className="a-dt">{name}</dt><dd className="a-dd">{value}</dd>{note && <dd className="a-note" style={{ margin: 0 }}>{note}</dd>}</div>)}</dl>;

/** Quanto tempo passou, dito como se diz: "40 min", "3 h", "2 dias". */
export const lasted = (ms: number | null) => { if (ms === null) return '—'; const m = Math.round(ms / 6e4); return m < 60 ? `${Math.max(1, m)} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : t('{n} dias', { n: Math.round(m / 1440) }); };
/** Folha para abrir no Excel. Um texto que comece por = ou + não chega a ser lido como fórmula. */
export function csv(name: string, rows: (string | number)[][]) { const cell = (v: string | number) => (typeof v === 'number' ? String(v) : `"${v.replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`); download(name, new Blob([`\ufeff${rows.map((r) => r.map(cell).join(';')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' })); }

/** O teto do gráfico: um número redondo, sempre com quatro degraus inteiros. */
export const ceiling = (max: number) => { const step = Math.max(1, max / 4), p = 10 ** Math.floor(Math.log10(step)); return [1, 2, 5, 10].find((k) => k * p >= step)! * p * 4; };
const path = (list: number[], top: number) => list.map((v, i) => `${list.length < 2 ? 0 : (i / (list.length - 1)) * 100},${100 - (v / top) * 100}`).join(' ');
export function Trend({ name, now, was, label, legend, low, file }: { name: string; now: number[]; /** O período anterior, do mesmo tamanho. */ was?: number[]; label: (i: number) => string; legend?: [string, string]; low?: boolean; file?: string }) {
  const [at, setAt] = useState<number>(), [table, setTable] = useState(false), n = now.length, top = ceiling(Math.max(...now, ...was ?? [])), x = (i: number) => `${(i / Math.max(1, n - 1)) * 100}%`, i = at === undefined ? undefined : Math.min(n - 1, at);
  const move = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))))); }, key = (e: KeyboardEvent) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setAt(Math.max(0, Math.min(n - 1, (i ?? n - 1) + (i === undefined ? 0 : d)))); } if (e.key === 'Escape') setAt(undefined); };
  return (
    <>
      {table ? <div className="a-scroll" tabIndex={0} role="region" aria-label={t('{name} em tabela', { name })}><table className="a-table"><thead><tr><th className="a-th">{t('Quando')}</th><th className="a-th a-num">{name}</th>{was && <th className="a-th a-num">{t('Antes')}</th>}</tr></thead><tbody>{now.map((v, k) => <tr key={k}><td className="a-td">{label(k)}</td><td className="a-td a-num">{v.toLocaleString(locale)}</td>{was && <td className="a-td a-num">{was[k]!.toLocaleString(locale)}</td>}</tr>).reverse()}</tbody></table></div>
      : <div><div role="slider" tabIndex={0} aria-label={name} aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={i ?? n - 1} aria-valuetext={`${label(i ?? n - 1)}: ${now[i ?? n - 1]}`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(undefined)} onBlur={() => setAt(undefined)} onKeyDown={key} className={`a-plot ${low ? 'a-low' : ''}`}>
        {[0, 1, 2, 3, 4].filter((k) => !low || k % 2 === 0).map((k) => <span key={k}><i aria-hidden className={`a-rule ${!k ? 'a-base' : ''}`} style={{ bottom: `${k * 25}%` }} /><span aria-hidden className="a-y" style={{ bottom: `${k * 25}%` }}>{count((top / 4) * k)}</span></span>)}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="a-svg">{was && <polyline points={path(was, top)} vectorEffect="non-scaling-stroke" className="a-was" />}<polygon points={`0,100 ${path(now, top)} 100,100`} className="a-area" /><polyline points={path(now, top)} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" className="a-now" /></svg>
        <i aria-hidden className="a-dot" style={{ left: x(i ?? n - 1), bottom: `${((now[i ?? n - 1] ?? 0) / top) * 100}%` }} />
        {i !== undefined && <><i aria-hidden className="a-cross" style={{ left: x(i) }} /><div aria-hidden className={`a-tip ${i > n / 2 ? 'a-tip-left' : 'a-tip-right'}`} style={{ left: x(i) }}><span>{label(i)}</span><span className="a-tip-big">{now[i]!.toLocaleString(locale)}</span>{was && <span>{t('Antes: {n}', { n: was[i]!.toLocaleString(locale) })}</span>}</div></>}
      </div><div aria-hidden className="a-x" style={{ marginTop: 8 }}><span>{label(0)}</span><span>{label(Math.floor((n - 1) / 2))}</span><span>{label(n - 1)}</span></div></div>}
      <div className="a-foot">{legend && was ? <div className="a-legend"><span className="a-key"><i className="a-stroke" />{legend[0]}</span><span className="a-key"><i className="a-stroke a-dash" />{legend[1]}</span></div> : <span />}<div className="a-tools"><Button small icon={Table2} aria-pressed={table} onClick={() => setTable(!table)}>{table ? t('Ver em gráfico') : t('Ver em tabela')}</Button>{file && <Button small icon={Download} onClick={() => csv(file, [[t('Quando'), name, ...(was ? [t('Antes')] : [])], ...now.map((v, k) => [label(k), v, ...(was ? [was[k]!] : [])])])}>{t('Guardar')}</Button>}</div></div>
    </>
  );
}
export function Bars({ list, say = count }: { list: [string, number][]; say?: (n: number) => string }) { const top = Math.max(1, ...list.map(([, n]) => n)); return <ul className="a-bars">{list.map(([name, n]) => <li key={name} className="a-bar"><span className="a-bar-top"><span>{name}</span><span className="a-figure">{say(n)}</span></span><span aria-hidden className="a-track"><span className="a-fill" style={{ width: `${Math.max(n ? 1 : 0, (n / top) * 100)}%` }} /></span></li>)}</ul>; }

const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
/** A que horas há mais gente à conversa, para a equipa saber quando faz mais falta. */
export function Hours({ week }: { week: number[][] }) {
  const all = week.flat(), top = Math.max(...all), peak = all.indexOf(top), [at, setAt] = useState<number>(), k = at ?? peak, d = Math.floor(k / 24), h = k % 24;
  if (!top) return <Text kind="muted">{t('Ainda não há movimento neste período.')}</Text>;
  return <><p className="a-bar-top"><span>{at === undefined && `${t('Mais movimento:')} `}<strong>{t('{day}, às {h}h', { day: t(DAYS[d]!), h })}</strong></span><span className="a-figure">{t('{n} ao todo', { n: week[d]![h]! })}</span></p>
    <div aria-hidden className="a-week" onPointerLeave={() => setAt(undefined)}>{week.map((row, i) => [<span key={`d${i}`} className="a-day-name">{DAYS[i]!.slice(0, 3)}</span>, ...row.map((v, j) => <span key={`${i}-${j}`} onPointerEnter={() => setAt(i * 24 + j)} onPointerDown={() => setAt(i * 24 + j)} className="a-cell" style={{ '--v': `${v ? Math.round(14 + (v / top) * 86) : 0}%` } as CSSProperties} />)])}<span />{Array.from({ length: 24 }, (_, j) => <span key={j} className="a-hour">{j % 6 ? '' : `${j}h`}</span>)}</div>
    <Sr>{week.map((row, i) => `${t(DAYS[i]!)}: ${row.reduce((a, b) => a + b, 0)}`).join('. ')}</Sr></>;
}

export const list = 'au-list';
export const Note = ({ children, who }: { children: ReactNode; who?: ReactNode }) => <div className="au-note"><div className="au-grow">{children}{who && <Text kind="small">{who}</Text>}</div></div>;
export const Part = ({ title, children }: { title: string; children: ReactNode }) => <div className="au-part"><h3 className="au-h3">{title}</h3>{children}</div>;
/** O que se abre por cima do painel tem de levar as cores consigo. */
export const Inside = ({ children }: { children: ReactNode }) => <div style={TINTA}>{children}</div>;
export const DAYS_ASK = [['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']] as const;
/** Quantos agora e quantos antes, dito por palavras. */
export const than = (n: number, was?: number) => (was === undefined ? '' : was === n ? t('Igual ao período anterior') : t(n > was ? 'Mais {n} do que antes' : 'Menos {n} do que antes', { n: Math.abs(n - was).toLocaleString(locale) }));
/** O título de uma secção que não traz o seu próprio. */
export const Lead = ({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) => <header className="ax-lead"><div><h2 className="ax-h2">{title}</h2><Text kind="muted">{sub}</Text></div>{children}</header>;
