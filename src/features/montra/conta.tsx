import type { LucideIcon } from 'lucide-react';
import { AtSign, Cake, Eye, MapPin, MessageCircle } from 'lucide-react';
import type { Birthday, Me, Notice, NoticeGroup, Person } from '../../../core/types';
import { locale, t } from '../../lib/i18n';
import { firstName, plural } from '../../lib/util';
import { Card, Go, Heading, Icon } from '../../ui/controls';
import { Faces } from '../../ui/Faces';
import { Pad, Text } from '../../ui/kit';
import { Board } from './pecas';

const OPEN: Record<string, number> = { todos: 3, amigos: 2, proximos: 1, ninguem: 0 }, SAYS = ['Ninguém', 'Só próximos', 'Amigos', 'Toda a gente'];
/** Quem vê e quem pode o quê, de relance. Cada linha leva ao sítio onde se muda. */
export function QuemVe({ me }: { me: Me }) {
  const s = me.settings, rows: [LucideIcon, string, number][] = [[Eye, t('As tuas publicações'), s.privado ? 2 : 3], [MessageCircle, t('Mandar-te mensagem'), OPEN[s.mensagens] ?? 3], [AtSign, t('Chamar por ti'), OPEN[s.mencoes] ?? 3], [Cake, t('O dia dos teus anos'), OPEN[s.aniversario ?? 'ninguem'] ?? 0], [MapPin, t('Onde estás no mapa'), OPEN[s.mapa] ?? 0]], sum = rows.reduce((n, r) => n + r[2], 0);
  return <Board title={t('Quem vê o quê')} hint={t(sum > 11 ? 'O teu perfil está bastante aberto. Se preferires, fecha o que quiseres.' : sum > 6 ? 'Está equilibrado: umas coisas para todos, outras só para amigos.' : 'Está reservado: quase tudo fica entre amigos.')}><div className="m-corpo"><div className="m-linhas" style={{ marginTop: 0 }}>{rows.map(([icon, name, n]) => <Go key={name} to="/definicoes/privacidade"><Icon as={icon} size={20} /><span>{name}</span><small>{t(SAYS[n]!)}</small><b className="m-nivel" aria-hidden>{[1, 2, 3].map((k) => <i key={k} data-on={k <= n || undefined} />)}</b></Go>)}</div></div></Board>;
}
/** A que horas costumas andar por aqui, a partir do que está à vista. */
export function Ritmo({ times }: { times: number[] }) {
  if (times.length < 5) return null;
  const by = Array.from({ length: 24 }, (_, h) => times.filter((k) => new Date(k).getHours() === h).length), top = Math.max(...by), peak = by.indexOf(top), part = peak < 6 ? 'de madrugada' : peak < 13 ? 'de manhã' : peak < 20 ? 'à tarde' : 'à noite';
  return <Board title={t('O teu ritmo')} hint={t('É {when} que andas mais por aqui, à volta das {h} horas.', { when: t(part), h: peak })}><div className="m-corpo"><div className="m-barras" role="img" aria-label={by.map((n, h) => n && `${h}h: ${n}`).filter(Boolean).join(', ')}>{by.map((n, h) => <i key={h} data-on={h === peak || undefined} style={{ height: `${(n / top) * 100}%` }} />)}</div><div className="m-regua" aria-hidden><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div></div></Board>;
}
/** Os doze meses, com quantos amigos fazem anos em cada um. Tocar num mostra só esse. */
export function Ano({ data, on, pick }: { data: Birthday[]; on: string; pick: (m: string) => void }) {
  const by = Array.from({ length: 12 }, (_, i) => { const m = String(i + 1).padStart(2, '0'), who = data.filter((b) => b.date.startsWith(m)).map((b) => b.person); return { m, who, n: who.length }; }), now = new Date().getMonth(), long = (m: string) => new Date(`2024-${m}-15T12:00`).toLocaleDateString(locale, { month: 'long' });
  return <Card data-peca="preto" label={t('O ano dos teus amigos')}><Pad><Heading>{t('O ano dos teus amigos')}</Heading><Text kind="muted">{on ? t('Só {month}. Toca outra vez para ver o ano todo.', { month: long(on) }) : t('Toca num mês para ver só esse.')}</Text></Pad><div className="y-ano" role="group" aria-label={t('Mês')}>{by.map(({ m, n, who }, i) => <button key={m} type="button" disabled={!n} data-agora={i === now || undefined} aria-pressed={on === m} aria-label={`${long(m)}, ${plural(n, 'aniversário', 'aniversários')}`} onClick={() => pick(on === m ? '' : m)}><b>{long(m).slice(0, 3).replace(/^./, (k) => k.toUpperCase())}</b><Faces who={who} size={28} on="deck" /></button>)}</div></Card>;
}
/** Quem te procurou e de que se trata, tudo somado. Tocar num assunto mostra só esse. */
export function Procuraram({ list, group, names, pick }: { list: Notice[]; group: (n: Notice) => NoticeGroup; names: Record<string, string>; pick: (k: NoticeGroup) => void }) {
  const week = list.filter((n) => n.at > Date.now() - 7 * 864e5), kinds = new Map<NoticeGroup, number>(), met = new Map<string, { p: Person; n: number }>();
  for (const n of week) { kinds.set(group(n), (kinds.get(group(n)) ?? 0) + 1); for (const p of n.who) { const k = met.get(p.id); if (k) k.n++; else met.set(p.id, { p, n: 1 }); } }
  const parts = [...kinds].sort((a, b) => b[1] - a[1]), who = [...met.values()].sort((a, b) => b.n - a.n).slice(0, 3);
  if (parts.length < 2) return null;
  return <Board title={t('A tua semana em resumo')} hint={who.length ? t('Quem mais te procurou: {names}.', { names: who.map((k) => firstName(k.p.name)).join(', ') }) : undefined}><div className="m-temas">{parts.map(([k, n]) => <button key={k} type="button" onClick={() => pick(k)}><b>{n}</b><span>{t(names[k]!)}</span><i aria-hidden><i style={{ width: `${Math.max(8, (n / parts[0]![1]) * 100)}%` }} /></i></button>)}</div></Board>;
}
