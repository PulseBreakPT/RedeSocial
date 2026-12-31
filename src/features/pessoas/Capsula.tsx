// Uma cápsula do tempo: fechada, conta o que falta e quem já lá pôs a sua parte; no dia, abre-se com um gesto.
import { Check, Lock, LockOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Out } from '../../api/backend';
import { t } from '../../lib/i18n';
import { firstName, plural } from '../../lib/util';
import { Avatar, Button, Icon } from '../../ui/controls';
import { INK } from '../ink';
import { useSay } from '../montra/gente';
import './capsula.css';

type Capsule = Out<'getCapsules'>[number];
/** Quanto falta, no tamanho que se percebe: dias, depois meses, depois anos. */
export function left(open: number, now = Date.now()): [string, string] {
  const days = Math.max(1, Math.ceil((open - now) / 864e5)), months = Math.round(days / 30.44), pair = (n: number, one: string, many: string): [string, string] => plural(n, one, many).split(' ') as [string, string];
  return days < 60 ? pair(days, 'dia', 'dias') : months < 24 ? pair(months, 'mês', 'meses') : pair(Math.round(days / 365.25), 'ano', 'anos');
}
/** Quem já pôs a sua parte tem um visto; a quem falta, lembra-se com uma mensagem que só segue se a pessoa a mandar. */
export function Fechada({ c, date, menu, children }: { c: Capsule; date: string; menu: ReactNode; children: ReactNode }) {
  const say = useSay(), all = [c.owner, ...c.with], has = new Set(c.from.map((p) => p.id)), [n, unit] = left(c.open), part = Math.min(100, Math.max(2, ((Date.now() - c.at) / Math.max(1, c.open - c.at)) * 100)), late = all.filter((p) => p.friendship === 'amigo' && !has.has(p.id));
  return <div className="ps-capsula" style={INK}><header><i><Icon as={Lock} size={22} /></i><div><h2>{c.title}</h2><small>{t('Abre a {date}', { date })}</small></div>{menu}</header>
    <div className="ps-falta"><p><b>{n}</b><span>{t('{unit} para abrir', { unit })}</span></p><div role="progressbar" aria-label={t('Tempo que já passou')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part)}><span style={{ width: `${part}%` }} /></div></div>
    {all.length > 1 && <ul>{all.map((p) => { const on = has.has(p.id), me = p.friendship === 'eu', name = me ? t('Tu') : firstName(p.name); return <li key={p.id} data-pos={on || undefined}><span><Avatar who={p} size={48} />{on && <i><Icon as={Check} size={12} /></i>}</span><b>{name}</b><small>{on ? t('Já pôs') : me ? t('Faltas tu') : t('Ainda não')}</small></li>; })}</ul>}
    <div className="ps-pe">{children}{late.length > 0 && c.added && <Button small onClick={() => void say(late[0]!.id, t('{name}, ainda não puseste a tua parte na cápsula “{title}”. Tens até {date}.', { name: firstName(late[0]!.name), title: c.title, date }))}>{t('Lembrar {name}', { name: firstName(late[0]!.name) })}</Button>}</div>
  </div>;
}
/** O dia chegou. O que lá está só aparece quando a pessoa quiser. */
export const PorAbrir = ({ c, date, open }: { c: Capsule; date: string; open: () => void }) => <div className="ps-abrir" style={INK}><i><Icon as={LockOpen} size={28} /></i><h2>{c.title}</h2><p>{t('Fechada a {date}.', { date })} {c.from.length > 1 ? t('Lá dentro está a parte de {n} pessoas.', { n: c.from.length }) : t('Chegou o dia de ver o que lá está.')}</p><Button variant="primary" onClick={open}>{t('Abrir a cápsula')}</Button></div>;
