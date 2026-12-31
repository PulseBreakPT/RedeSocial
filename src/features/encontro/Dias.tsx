// A votação dos dias: lê-se de relance quem pode quando, e responde-se com um toque em cada dia.
import { Check } from 'lucide-react';
import { holiday } from '../../../core/sinais';
import type { Out } from '../../api/backend';
import { useDo, useGet } from '../../api/queries';
import { locale, t } from '../../lib/i18n';
import { clashes } from '../../lib/sense';
import { clock, firstName, fullDate, plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Button, Card, Heading, Icon } from '../../ui/controls';
import { Faces } from '../../ui/Faces';
import { Line, Pad, Stack, Text } from '../../ui/kit';
import { INK } from '../ink';
import './dias.css';

type Meeting = Out<'getEvent'>;
const part = (at: number, o: Intl.DateTimeFormatOptions) => new Date(at).toLocaleDateString(locale, o).replace('.', '');
/** Os dias propostos. Cada um diz em quais pode; quem organiza fecha com o que junta mais gente. */
export function Days({ e }: { e: Meeting }) {
  const vote = useDo('voteDays', { also: ['posts'] }), choose = useDo('pickDay', { also: ['posts'], ok: t('Dia escolhido. Avisámos toda a gente.') }), none = useDo('rsvp', { also: ['posts'] }), { data: mineAll } = useGet('getEvents', { when: 'meus' }), days = e.days; if (!days || e.cancelled) return null;
  const mine = days.filter((d) => d.mine).map((d) => d.id), open = days.filter((d) => d.at > Date.now()), most = Math.max(1, ...days.map((d) => d.n)), silent = e.guests.filter((g) => g.state === 'convidado').map((g) => firstName(g.person.name)), /* Empatados todos, não há nenhum a destacar. */ split = days.some((d) => !d.best), busy = vote.isPending || none.isPending;
  const send = (list: string[]) => vote.mutate({ id: e.id, days: list });
  const close = async (d: (typeof days)[number]) => { if (await ask({ title: t('Fica para {when}?', { when: fullDate(d.at) }), text: d.n ? t('Avisamos toda a gente. Quem podia nesse dia fica logo na lista.') : t('Ainda ninguém disse que podia nesse dia. Avisamos toda a gente à mesma.'), yes: t('Marcar') })) choose.mutate({ id: e.id, day: d.id }); };
  return <Card label={t('Escolher o dia')}><Pad><Stack gap={12}><div><Heading>{t('Em que dias podes?')}</Heading><Text kind="muted">{e.canEdit ? t('Quando te parecer bem, fecha o dia. Quem podia fica logo na lista.') : t('Escolhe todos os que te dão jeito. Depois, {name} fecha o dia.', { name: firstName(e.host.name) })}</Text></div>
    <ul className="e-dias" style={INK}>{days.map((d) => { const past = d.at <= Date.now(), hit = clashes({ id: e.id, at: d.at, cancelled: false, mine: e.mine }, mineAll ?? [])[0], free = holiday(d.at); return <li key={d.id} data-passou={past || undefined}>
      <label><input type="checkbox" checked={d.mine} disabled={past || busy} onChange={(k) => send(k.target.checked ? [...mine, d.id] : mine.filter((x) => x !== d.id))} />
        <time dateTime={new Date(d.at).toISOString()}><small>{part(d.at, { weekday: 'short' })}</small><b>{new Date(d.at).getDate()}</b><small>{part(d.at, { month: 'short' })}</small></time>
        <span className="e-dia-meio"><span className="e-dia-hora"><strong>{clock(d.at)}</strong>{d.best && split && <em>{t('Dá a mais gente')}</em>}{free && <em data-leve="">{t(free)}</em>}</span>
          <span className="e-barra" aria-hidden><i style={{ translate: `${Math.round((d.n / most) * 100) - 100}% 0` }} /></span>
          <span className="e-dia-quem">{past ? t('Este dia já passou') : d.n ? <><Faces who={d.who} size={24} of={d.n} />{d.n === 1 ? t('{name} pode', { name: d.who[0] ? firstName(d.who[0].name) : t('Uma pessoa') }) : t('{n} podem', { n: d.n })}</> : t('Ainda ninguém')}</span>
          {hit && <span className="e-dia-choque">{t('Já vais a {name} a essa hora', { name: hit.name })}</span>}</span>
        <i className="e-visto" aria-hidden><Icon as={Check} size={18} /></i></label>
      {e.canEdit && !past && <Button small variant={d.best && split ? 'yes' : 'secondary'} disabled={choose.isPending} aria-label={t('Marcar para {when}', { when: fullDate(d.at) })} onClick={() => void close(d)}>{t('Marcar')}</Button>}
    </li>; })}</ul>
    <Line gap={8} wrap>{open.length > 1 && open.some((d) => !d.mine) && <Button small disabled={busy} onClick={() => send(open.map((d) => d.id))}>{t('Posso em todos')}</Button>}{!mine.length && !e.canEdit && e.mine !== 'nao' && <Button small variant="text" disabled={busy} onClick={() => none.mutate({ id: e.id, state: 'nao' })}>{t('Não posso em nenhum')}</Button>}<Text as="span" kind="small">{e.mine === 'nao' && !mine.length ? t('Disseste que não podes. Se mudares de ideias, basta escolheres um dia.') : mine.length ? t('Disseste que podes em {n}.', { n: plural(mine.length, 'dia', 'dias') }) : ''}</Text></Line>
    {e.canEdit && silent.length > 0 && <Text kind="small">{silent.length > 3 ? t('Ainda não responderam: {names} e mais {n}.', { names: silent.slice(0, 2).join(', '), n: silent.length - 2 }) : silent.length === 1 ? t('Ainda não respondeu: {names}.', { names: silent[0]! }) : t('Ainda não responderam: {names}.', { names: silent.join(', ') })}</Text>}
  </Stack></Pad></Card>;
}
