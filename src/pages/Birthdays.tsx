import './palco.css';
import { MyDay } from '../features/society';
import { FaceRail } from '../features/social';
import { BellRing, CalendarPlus, Cake, Eye } from 'lucide-react';
import type { Birthday } from '../../core/types';
import { useGet, useMe } from '../api/queries';
import { BirthdayRow, dateName, Wall, Party } from '../features/birthdays';
import { Aside } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { inDays } from '../features/birthdays';
import { firstName, plural } from '../lib/util';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { Avatar, Card, Empty, Go, GoButton, Heading } from '../ui/controls';
import { Menu, Pad, Row } from '../ui/kit';
import { openWhen, useMarks } from '../features/marks';
import { ics } from '../lib/ics';
import { download } from '../lib/util';
import { useView } from '../lib/view';
import { RowsSkeleton } from '../ui/Skeleton';
import { Ano } from '../features/montra/conta';
import '../features/plus.css';
import './birthdays.css';

export default function Birthdays() {
  const me = useMe(), { data, error } = useGet('getBirthdays'), { data: bonds } = useGet('getBonds', { days: 30 }), bell = useMarks('lembraAnos'), [only, setOnly] = useView<string>('mes', ''), today = data?.filter((b) => b.days === 0) ?? [], months: [string, Birthday[]][] = [];
  // A ordem vem do motor, por dias que faltam. O mês de hoje pode aparecer duas vezes: o que falta e, no fim, o que já passou.
  for (const b of data ?? []) if (b.days > 0) { const m = b.date.slice(0, 2), last = months.at(-1); if (last?.[0] === m) last[1].push(b); else months.push([m, [b]]); }
  const next = data?.find((b) => b.days > 0), title = (m: string) => { const w = new Date(`2024-${m}-15T12:00`).toLocaleDateString(locale, { month: 'long' }); return w[0]!.toUpperCase() + w.slice(1); };
  const when = (b: Birthday) => { const d = new Date(); d.setHours(9, 0, 0, 0); d.setDate(d.getDate() + b.days); return +d; }, more = (b: Birthday) => { const at = bell.when(b.person.id), day = when(b), before = (n: number, label: string) => [label, day - n * 864e5] as [string, number]; return <Menu label={t('Opções dos anos de {name}', { name: b.person.name })} size={18} items={[b.days > 0 && { label: at ? t('Combinado, já está marcado') : t('Lembrar-me'), icon: BellRing, on: !!at, run: () => openWhen({ title: t('Anos de {name}', { name: firstName(b.person.name) }), now: at, options: [before(0, t('No próprio dia')), before(1, t('Na véspera')), before(7, t('Uma semana antes'))], pick: (n) => bell.set(b.person.id, n > 0, n ? t('Lembramos-te.') : t('Combinado, já não te lembramos.'), n) }) }, { label: t('Pôr no meu calendário'), note: t('Repete-se todos os anos'), icon: CalendarPlus, run: () => download('aniversario.ics', ics({ id: `anos-${b.person.id}`, at: day, until: day + 36e5, name: t('Anos de {name}', { name: b.person.name }), yearly: true })) }]} />; }, sorted = [...new Set(data?.map((b) => b.date.slice(0, 2)))].sort();
  return (
    <Page title={t('Aniversários')} trail={[[t('Amigos'), '/amigos']]} sub={next ? t('A seguir: {name}, {when}', { name: firstName(next.person.name), when: inDays(next.days).toLowerCase() }) : t('Aparece quem quis mostrar o dia aos amigos')} actions={<GoButton to="/definicoes/privacidade" icon={Eye}>{me.settings.aniversario === 'amigos' || me.settings.aniversario === 'proximos' ? t('Quem vê o meu') : t('Mostrar o meu')}</GoButton>} above={next && !today.length && <Go to={`/perfil/${next.person.handle}`} className="q-falta" {...{ 'aria-label': t('Anos de {name}', { name: next.person.name }) }}><Avatar who={next.person} size={128} /><b>{next.days}</b><span><strong>{t(next.days === 1 ? 'dia para os anos de {name}' : 'dias para os anos de {name}', { name: firstName(next.person.name) })}</strong><small>{dateName(next.date)}</small></span></Go>}>
      <Columns side={<Aside />}>
        {error ? <Failed error={error} /> : !data ? <Card><RowsSkeleton /></Card> : <>
          {today.map((b) => <Party key={b.person.id} b={b} more={more(b)} />)}
          <Wall who={me.id} />{data.length > 0 && <FaceRail title={t('A seguir')} people={data.filter((b) => b.days > 0).slice(0, 12).map((b) => b.person)} say={(p) => inDays(data.find((b) => b.person.id === p.id)!.days)} />}<MyDay />
          {sorted.length > 2 && <Ano data={data} on={sorted.includes(only) ? only : ''} pick={setOnly} />}
          {months.filter(([k]) => !sorted.includes(only) || k === only).map(([k, list], i) => <Card key={k + i} data-peca="mes"><Pad><Heading>{title(k)}</Heading></Pad><ul>{list.map((b) => <BirthdayRow key={b.person.id} b={b} more={more(b)} />)}</ul></Card>)}
          {!!bonds?.length && <Card><Pad><Heading>{t('Amizades que fazem anos')}</Heading></Pad><ul>{bonds.map((b) => <Row key={b.person.id} lead={<Avatar who={b.person} size={48} />} title={b.person.name} sub={`${plural(b.years, 'ano', 'anos')}, ${inDays(b.days).toLowerCase()}`} to={`/nos/${b.person.id}`} />)}</ul></Card>}
          {!data.length && <Card><Empty icon={Cake} title={t('Ainda não há aniversários')}>{t('Assim que os teus amigos mostrarem o dia em que fazem anos, aparecem aqui, para não te esqueceres de nenhum.')}</Empty></Card>}
        </>}
      </Columns>
    </Page>
  );
}
