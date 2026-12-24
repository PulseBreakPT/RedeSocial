// Aniversários: cartão do dia, próximos da coluna da direita e mural de parabéns.
import * as stylex from '@stylexjs/stylex';
import { Cake, PartyPopper, Trash2 } from 'lucide-react';
import type { Birthday } from '../../core/types';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { ago, firstName, plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Go, GoButton, Heading, Icon, IconButton } from '../ui/controls';
import { Line, Pad, Row, Stack, Text } from '../ui/kit';
import { openPlan } from './gather';

const s = stylex.create({
  // Contorno que dá três voltas e para.
  glow: { marginInline: { default: 24, [bp.phone]: 12 }, marginBottom: 16, borderRadius: 16, borderWidth: 2, borderStyle: 'solid', borderColor: 'transparent', backgroundImage: `linear-gradient(${c.paper}, ${c.paper}), conic-gradient(from var(--volta), ${c.edge} 62%, ${c.link} 84%, ${c.edge})`, backgroundOrigin: 'border-box', backgroundClip: 'padding-box, border-box' as 'padding-box', animationName: 'volta', animationDuration: '2.6s', animationTimingFunction: 'linear', animationIterationCount: 3 },
  day: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, borderTopWidth: 0, paddingBlock: 18, paddingInline: { default: 24, [bp.phone]: 16 }, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule }, cake: { display: 'grid', placeItems: 'center', flexShrink: 0, width: 46, height: 46, borderRadius: '50%', backgroundColor: c.soft, color: c.link }, words: { flexGrow: 1, flexBasis: 140 },
  wall: { display: 'grid', gap: 10 }, wish: { display: 'flex', alignItems: 'flex-start', gap: 12, padding: 12, borderRadius: 12, backgroundColor: c.inset }, text: { flexGrow: 1 },
});
/** "12 de abril", a partir de MM-DD. O ano bissexto serve para o 29 de fevereiro existir. */
export const dateName = (d: string) => new Date(`2024-${d}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
export const inDays = (n: number) => (n === 0 ? t('Hoje') : n === 1 ? t('Amanhã') : t('Daqui a {n}', { n: plural(n, 'dia', 'dias') }));

export function WishButton({ b, small }: { b: Birthday; small?: boolean }) {
  const go = useDo('wish', { ok: t('Parabéns enviados.') }), name = firstName(b.person.name);
  return <Button small={small} done={b.wished} disabled={b.wished || go.isPending} onClick={async () => { const text = await ask({ title: t('Dar os parabéns a {name}', { name }), text: t('Fica no mural de {name}, que os amigos também veem.', { name }), field: { label: t('Mensagem'), value: t('Parabéns, {name}!', { name }), long: true, max: 500, min: 1 }, yes: t('Enviar') }); if (text) go.mutate({ who: b.person.id, text }); }}>{b.wished ? t('Já deste os parabéns') : t('Dar os parabéns')}</Button>;
}
/** No início, só no próprio dia: o teu e o dos teus amigos. */
export function BirthdayToday() {
  const me = useMe(), { data } = useGet('getBirthdays'), { data: wall } = useGet('getWall', { who: me.id }), list = data?.filter((b) => b.days === 0) ?? [];
  return <>
    {wall?.today && <Card label={t('O teu aniversário')} style={[s.day, s.glow]}><span {...stylex.props(s.cake)}><Icon as={Cake} size={23} /></span><div {...stylex.props(s.words)}><Text kind="strong">{t('Parabéns, {name}!', { name: firstName(me.name) })}</Text><Text kind="muted">{wall.wishes.length ? plural(wall.wishes.length, 'pessoa escreveu no teu mural', 'pessoas escreveram no teu mural') : t('Que tenhas um dia bom.')}</Text></div>{wall.wishes.length > 0 && <GoButton to="/aniversarios">{t('Ver mural')}</GoButton>}</Card>}
    {list.map((b) => <Card key={b.person.id} label={t('Aniversário de {name}', { name: b.person.name })} style={s.day}><Go to={`/perfil/${b.person.handle}`} aria-label={t('Perfil de {name}', { name: b.person.name })}><Avatar who={b.person} size={44} /></Go><div {...stylex.props(s.words)}><Text kind="strong">{t('{name} faz anos hoje', { name: b.person.name })}</Text><Line gap={6}><Icon as={Cake} size={15} /><Text kind="muted">{dateName(b.date)}</Text></Line></div><WishButton b={b} /></Card>)}
  </>;
}
export function BirthdayRow({ b }: { b: Birthday }) { return <Row lead={<Avatar who={b.person} size={46} />} title={b.person.name} sub={`${dateName(b.date)} · ${inDays(b.days)}`} to={`/perfil/${b.person.handle}`}>{b.days === 0 ? <WishButton b={b} small /> : b.days <= 60 ? <IconButton label={t('Combinar os anos de {name}', { name: b.person.name })} icon={PartyPopper} onClick={() => openParty(b)} /> : undefined}</Row>; }
/** Só entre quem se convidar: assim também serve para uma surpresa. */
const openParty = (b: Birthday) => { const d = new Date(); d.setDate(d.getDate() + b.days); openPlan({ what: t('Anos de {name}', { name: firstName(b.person.name) }), date: +d, who: [] }); };

export function Wall({ who, name }: { who: string; name?: string }) {
  const { data } = useGet('getWall', { who }); if (!data || (!data.wishes.length && (!data.open || !name))) return null;
  return <Card><Pad><Stack><Heading>{name ? t('Mural de parabéns de {name}', { name }) : t('O teu mural de parabéns')}</Heading>{!data.wishes.length ? <Text kind="muted">{t('Ainda ninguém escreveu. Sê a primeira pessoa.')}</Text> : <ul {...stylex.props(s.wall)}>{data.wishes.map((w) => <li key={w.id} {...stylex.props(s.wish)}><Go to={`/perfil/${w.person.handle}`} aria-label={t('Perfil de {name}', { name: w.person.name })}><Avatar who={w.person} size={38} /></Go><div {...stylex.props(s.text)}><Text kind="strong">{w.person.name}</Text><Text>{w.text}</Text><Text kind="small">{ago(w.at)}</Text></div>{w.canDelete && <IconButton label={t('Apagar esta mensagem')} icon={Trash2} size={17} onClick={() => fire('deleteWish', { id: w.id })} />}</li>)}</ul>}</Stack></Pad></Card>;
}
