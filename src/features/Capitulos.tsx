// A história de uma amizade por capítulos: um por ano, com o que mais o marcou. Abre-se e lê-se o que se foi dizendo.
import { AtSign, Cake, CalendarDays, ChevronDown, CornerDownRight, MessageCircle, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { Out } from '../api/backend';
import type { Person } from '../../core/types';
import { REACTION } from '../lib/reactions';
import { locale, t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Avatar, Card, Go, Heading, Icon } from '../ui/controls';
import { Pad } from '../ui/kit';
import { Photo } from '../ui/media';
import { INK } from './ink';
import './capitulos.css';

type Chapter = Out<'getUs'>['chapters'][number];
const KIND: Record<string, [string, LucideIcon]> = { comentario: ['Comentou', MessageCircle], resposta: ['Respondeu', CornerDownRight], marcacao: ['Marcou', AtSign], mural: ['Nos anos', Cake] };
const NAME: Record<Chapter['mark'], string> = { encontros: 'O ano dos encontros', fotografias: 'O ano das fotografias', conversas: 'O ano das conversas', reacoes: 'De olho um no outro', calmo: 'Um ano mais calmo' };
const dated = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
export function Capitulos({ me, who, since, list }: { me: Person; who: Person; since: number; list: Chapter[] }) {
  return <Card><Pad><Heading>{t('A vossa história')}</Heading></Pad><ol className="cp-lista" style={INK}>{list.map((k, i) => <One key={k.year} k={k} n={i + 1} me={me} who={who} since={since} open={i === list.length - 1} />)}</ol></Card>;
}
function One({ k, n, me, who, since, open }: { k: Chapter; n: number; me: Person; who: Person; since: number; open: boolean }) {
  const [on, setOn] = useState(open), name = firstName(who.name), facts = [k.met > 0 && plural(k.met, 'encontro', 'encontros'), k.shots > 0 && plural(k.shots, 'fotografia', 'fotografias'), k.talk > 0 && plural(k.talk, 'conversa', 'conversas')].filter((x): x is string => !!x), has = k.moments.length > 0;
  return <li><header><span aria-hidden>{n}</span><div><small>{k.year}</small><h3>{k.began ? t('Como tudo começou') : t(NAME[k.mark])}</h3><p>{[k.began && t('Ficaram amigos a {day}.', { day: dated(since) }), facts.length ? t('{list} dos dois.', { list: new Intl.ListFormat(locale).format(facts) }) : !k.began && t('Nem todos os anos são iguais.')].filter(Boolean).join(' ')}</p></div></header>
    {k.photos.length > 0 && <div className="cp-retratos">{k.photos.map((p) => <Go key={p.id} to={p.href} aria-label={t('Ver a publicação')}><Photo id={p.id} /></Go>)}</div>}
    {k.events.length > 0 && <ul className="cp-encontros">{k.events.map((e) => <li key={e.id}><Go to={e.href}><Icon as={CalendarDays} size={16} /><span>{e.text}</span><small>{dated(e.at)}</small></Go></li>)}</ul>}
    {has && <><button type="button" className="cp-abre" aria-expanded={on} onClick={() => setOn(!on)}>{on ? t('Fechar') : t('Ver o que disseram')}<Icon as={ChevronDown} size={16} /></button>
      {on && <ul className="cp-ditos">{k.moments.map((m) => { const [label, icon] = m.reaction ? REACTION[m.reaction] : KIND[m.kind] ?? KIND.comentario!; return <li key={m.id} data-meu={m.mine || undefined}><Avatar who={m.mine ? me : who} size={32} /><Go to={m.href} aria-label={`${m.mine ? t('Tu') : name}: ${t(label)}. ${m.text}`}><small><Icon as={icon} size={14} filled={m.reaction === 'gosto'} />{t(label)}, {dated(m.at)}</small>{m.text}</Go></li>; })}</ul>}</>}
  </li>;
}
