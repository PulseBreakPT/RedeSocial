import { Cake } from 'lucide-react';
import type { Birthday } from '../../core/types';
import { useGet, useMe } from '../api/queries';
import { BirthdayRow, Wall } from '../features/birthdays';
import { Aside } from '../features/people';
import { Columns, Failed } from '../features/PostList';
import { inDays } from '../features/birthdays';
import { firstName, plural } from '../lib/util';
import { Page } from '../layout/Page';
import { locale, t } from '../lib/i18n';
import { Avatar, Card, Empty, GoButton, Heading } from '../ui/controls';
import { Pad, Row } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

export default function Birthdays() {
  const me = useMe(), { data, error } = useGet('getBirthdays'), { data: bonds } = useGet('getBonds', { days: 30 }), today = data?.filter((b) => b.days === 0) ?? [], months: [string, Birthday[]][] = [];
  // A ordem vem do motor, por dias que faltam. O mês de hoje pode aparecer duas vezes: o que falta e, no fim, o que já passou.
  for (const b of data ?? []) if (b.days > 0) { const m = b.date.slice(0, 2), last = months.at(-1); if (last?.[0] === m) last[1].push(b); else months.push([m, [b]]); }
  const next = data?.find((b) => b.days > 0), title = (m: string) => { const w = new Date(`2024-${m}-15T12:00`).toLocaleDateString(locale, { month: 'long' }); return w[0]!.toUpperCase() + w.slice(1); };
  return (
    <Page title={t('Aniversários')} trail={[[t('Amigos'), '/amigos']]} sub={next ? t('A seguir: {name}, {when}', { name: firstName(next.person.name), when: inDays(next.days).toLowerCase() }) : t('Só aparece quem escolheu mostrar o dia aos amigos')} actions={<GoButton to="/definicoes/privacidade">{me.settings.aniversario === 'amigos' || me.settings.aniversario === 'proximos' ? t('Quem vê o meu') : t('Mostrar o meu')}</GoButton>}>
      <Columns side={<Aside />}>
        {error ? <Failed error={error} /> : !data ? <Card><RowsSkeleton /></Card> : <>
          {today.length > 0 && <Card><Pad><Heading>{t('Hoje')}</Heading></Pad><ul>{today.map((b) => <BirthdayRow key={b.person.id} b={b} />)}</ul></Card>}
          <Wall who={me.id} />
          {months.map(([k, list], i) => <Card key={k + i}><Pad><Heading>{title(k)}</Heading></Pad><ul>{list.map((b) => <BirthdayRow key={b.person.id} b={b} />)}</ul></Card>)}
          {!!bonds?.length && <Card><Pad><Heading>{t('Amizades que fazem anos')}</Heading></Pad><ul>{bonds.map((b) => <Row key={b.person.id} lead={<Avatar who={b.person} size={46} />} title={b.person.name} sub={`${plural(b.years, 'ano', 'anos')} · ${inDays(b.days)}`} to={`/nos/${b.person.id}`} />)}</ul></Card>}
          {!data.length && <Card><Empty icon={Cake} title={t('Ainda sem aniversários')}>{t('Quando os teus amigos mostrarem o dia em que fazem anos, aparecem aqui.')}</Empty></Card>}
        </>}
      </Columns>
    </Page>
  );
}
