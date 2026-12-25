// Aniversários: cartão do dia, próximos da coluna da direita e mural de parabéns.
import * as stylex from '@stylexjs/stylex';
import { PartyPopper, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Birthday } from '../../core/types';
import { fire, useDo, useGet } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { ago, firstName, plural } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Go, Heading, IconButton } from '../ui/controls';
import { Pad, Row, Stack, Text } from '../ui/kit';
import { openPlan } from './gather';

const s = stylex.create({
  wall: { display: 'grid', gap: 12 }, wish: { display: 'flex', alignItems: 'flex-start', gap: 12, padding: 12, borderRadius: 12, backgroundColor: c.inset }, text: { flexGrow: 1 },
});
/** "12 de abril", a partir de MM-DD. O ano bissexto serve para o 29 de fevereiro existir. */
export const dateName = (d: string) => new Date(`2024-${d}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
export const inDays = (n: number) => (n === 0 ? t('Hoje') : n === 1 ? t('Amanhã') : t('Daqui a {n}', { n: plural(n, 'dia', 'dias') }));

export function WishButton({ b, small }: { b: Birthday; small?: boolean }) {
  const go = useDo('wish', { ok: t('Os teus parabéns já seguiram.') }), name = firstName(b.person.name);
  return <Button small={small} done={b.wished} disabled={b.wished || go.isPending} onClick={async () => { const text = await ask({ title: t('Dar os parabéns a {name}', { name }), text: t('Fica no mural de {name}, que os amigos também veem.', { name }), field: { label: t('Mensagem'), value: t('Parabéns, {name}!', { name }), long: true, max: 500, min: 1 }, yes: t('Enviar') }); if (text) go.mutate({ who: b.person.id, text }); }}>{b.wished ? t('Já deste os parabéns') : t('Dar os parabéns')}</Button>;
}
export function BirthdayRow({ b, more }: { b: Birthday; more?: ReactNode }) { return <Row lead={<Avatar who={b.person} size={48} />} title={b.person.name} sub={`${dateName(b.date)} · ${inDays(b.days)}`} to={`/perfil/${b.person.handle}`}>{b.days === 0 ? <WishButton b={b} small /> : b.days <= 60 ? <IconButton label={t('Combinar os anos de {name}', { name: b.person.name })} icon={PartyPopper} onClick={() => openParty(b)} /> : undefined}{more}</Row>; }
/** Só entre quem se convidar: assim também serve para uma surpresa. */
const openParty = (b: Birthday) => { const d = new Date(); d.setDate(d.getDate() + b.days); openPlan({ what: t('Anos de {name}', { name: firstName(b.person.name) }), date: +d, who: [] }); };

export function Wall({ who, name }: { who: string; name?: string }) {
  const { data } = useGet('getWall', { who }); if (!data || (!data.wishes.length && (!data.open || !name))) return null;
  return <Card><Pad><Stack><Heading>{name ? t('Mural de parabéns de {name}', { name }) : t('O teu mural de parabéns')}</Heading>{!data.wishes.length ? <Text kind="muted">{t('Ainda ninguém escreveu. Começa tu.')}</Text> : <ul {...stylex.props(s.wall)}>{data.wishes.map((w) => <li key={w.id} {...stylex.props(s.wish)}><Go to={`/perfil/${w.person.handle}`} aria-label={t('Perfil de {name}', { name: w.person.name })}><Avatar who={w.person} size={40} /></Go><div {...stylex.props(s.text)}><Text kind="strong">{w.person.name}</Text><Text>{w.text}</Text><Text kind="small">{ago(w.at)}</Text></div>{w.canDelete && <IconButton label={t('Apagar esta mensagem')} icon={Trash2} bad size={17} onClick={() => fire('deleteWish', { id: w.id })} />}</li>)}</ul>}</Stack></Pad></Card>;
}
