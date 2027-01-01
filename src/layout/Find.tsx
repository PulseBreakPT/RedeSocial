// A pesquisa do computador abre no sítio: antes de escrever, quem está por cá e o que se procurou; depois, pessoas, comunidades e etiquetas.
import { Clock, Hash, Search, TrendingUp, X } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { useGet, useGetIf } from '../api/queries';
import { INK } from '../features/ink';
import { Near } from '../features/Near';
import { t } from '../lib/i18n';
import {useRemoteTerm} from '../lib/remoteSearch';
import { past } from '../lib/past';
import { plural } from '../lib/util';
import { prefetch } from '../routes';
import { c } from '../theme/tokens.stylex';
import { Avatar, Icon, IconButton } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { match } from './commands';
import { trendName, trendTo, type Trend } from '../features/Trending';
import './find.css';

interface Hit { id: string; label: string; note?: string; to: string; lead: ReactNode; end?: ReactNode; drop?: () => void }
const symbol = (icon: typeof Search) => <span className="pq-simbolo"><Icon as={icon} size={19} /></span>;
export function Find({ q, by, done }: { q: string; /** O campo a que se encosta. */ by: HTMLElement; done: () => void }) {
  const navigate = useNavigate(), [selected,setSelected]=useState<string>(), [old, setOld] = useState(past.read), { data: people } = useGet('getPeople'), { data: groups } = useGet('getGroups'), { data: trends } = useGet('getTrends'), remoteQ=useRemoteTerm(q.trim()), result=useGetIf((remoteQ?.length??0)>1, 'suggest', { q: remoteQ || '-', kind: 'pessoa' }), more=(remoteQ?.length??0)>1?result.data:undefined;
  const sets = useMemo((): [string, Hit[]][] => {
    const tag = (x: Trend): Hit => ({ id: `t-${x.tag}`, label: trendName(x), note: plural(x.posts, 'publicação', 'publicações'), to: trendTo(x), lead: symbol(x.word ? TrendingUp : Hash), end: <Faces who={x.who} size={24} /> }), go = (x: string) => `/pesquisa?q=${encodeURIComponent(x)}`;
    if (!q) return ([[t('Pesquisas recentes'), old.slice(0, 5).map((x): Hit => ({ id: `r-${x}`, label: x, to: go(x), lead: symbol(Clock), drop: () => { const n = old.filter((k) => k !== x); past.write(n); setOld(n); } }))], [t('Em alta'), (trends ?? []).slice(0, 4).map(tag)]] as [string, Hit[]][]).filter(([, l]) => l.length);
    const best = <T,>(l: T[], score: (x: T) => number, n: number) => l.map((x) => ({ x, n: score(x) })).filter((k) => k.n > 0).sort((a, b) => b.n - a.n).slice(0, n).map((k) => k.x), all = [...new Map([...people ?? [], ...more?.people ?? []].map((p) => [p.id, p])).values()], name = q.replace(/^[@#]/, '');
    return ([[t('Pessoas'), q[0] === '#' ? [] : best(all, (p) => match(name, p.name, p.handle), 5).map((p): Hit => ({ id: `p-${p.id}`, label: p.name, note: p.friendship === 'amigo' ? t('Amigos') : p.mutual ? plural(p.mutual, 'amigo em comum', 'amigos em comum') : `@${p.handle}`, to: `/perfil/${p.handle}`, lead: <Avatar who={p} size={40} presence /> }))], [t('Comunidades'), q[0] === '#' || q[0] === '@' ? [] : best(groups ?? [], (g) => match(name, g.name), 3).map((g): Hit => ({ id: `g-${g.id}`, label: g.name, note: plural(g.members, 'membro', 'membros'), to: `/grupos/${g.id}`, lead: <Avatar who={g} size={40} square />, end: <Faces who={g.friends} size={24} /> }))], [t('Etiquetas'), q[0] === '@' ? [] : best(trends ?? [], (x) => match(name, x.word ?? x.tag), 3).map(tag)], ['', [{ id: 'tudo', label: t('Procurar «{q}» em todo o Lusorae', { q }), to: go(q), lead: symbol(Search) }]]] as [string, Hit[]][]).filter(([, l]) => l.length);
  }, [q, people, groups, trends, more, old]);
  const flat = sets.flatMap(([, l]) => l), at=flat.findIndex(h=>h.id===selected), now = flat[at], open = (h: Hit) => { if (q) past.add(q); done(); void navigate(h.to, { viewTransition: true }); };
  useEffect(() => setSelected(undefined), [q]);
  // O campo continua a ser dele: as setas andam pela lista e a tecla Enter abre o que estiver escolhido.
  useEffect(() => {
    const field = by.querySelector('input'); if (!field) return;
    const key = (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && flat.length) { e.preventDefault(); setSelected(previous=>{const n=flat.findIndex(h=>h.id===previous);return flat[(n+d+flat.length+(n<0&&d<0?1:0))%flat.length]?.id;}); } else if (e.key === 'Enter' && now && !e.isComposing) { e.preventDefault(); open(now); } };
    for (const [k, v] of Object.entries({ role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'sugestoes', autocomplete: 'off' })) field.setAttribute(k, v); if (now) field.setAttribute('aria-activedescendant', `sugestao-${now.id}`); else field.removeAttribute('aria-activedescendant');
    if (now) prefetch(now.to); field.addEventListener('keydown', key); return () => { field.removeEventListener('keydown', key); for (const k of ['role', 'aria-expanded', 'aria-controls', 'aria-activedescendant']) field.removeAttribute(k); };
  });
  const { left, bottom } = by.getBoundingClientRect();
  return createPortal(
    <div className="pq-caixa" style={{ ...INK, '--float': c.float, left, top: bottom + 8 } as CSSProperties} onPointerDown={(e) => e.preventDefault()}>
      {!q && <div onClick={(e) => { if ((e.target as Element).closest('button')) done(); }}><Near small /></div>}
      <div id="sugestoes" role="listbox" aria-label={t('Sugestões')}>{sets.map(([name, l]) => <div key={name} role="group" aria-label={name || t('Pesquisar')}>{name && <div aria-hidden className="pq-nome">{name}</div>}{l.map((h) => <div key={h.id} id={`sugestao-${h.id}`} role="option" aria-selected={h === now} className="pq-linha" onPointerMove={() => { if(h.id!==selected)setSelected(h.id); }} onClick={() => open(h)}>{h.lead}<span className="pq-diz"><b>{h.label}</b>{h.note && <small>{h.note}</small>}</span>{h.end}{h.drop && <IconButton label={t('Esquecer {v}', { v: h.label })} icon={X} size={16} onClick={(e) => { e.stopPropagation(); h.drop!(); }} />}</div>)}</div>)}</div>
    </div>, document.body);
}
