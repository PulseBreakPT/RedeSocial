// Aniversários: cartão do dia, próximos da coluna da direita e mural de parabéns.
import { floor, floorOf } from '../ui/floor';
import { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { PartyPopper, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Birthday } from '../../core/types';
import { fire, useDo, useGet, useMe } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { ago, firstName, plural } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Go, Heading, IconButton, PAPERS } from '../ui/controls';
import { Pad, Row, Stack, Text, Chips } from '../ui/kit';
import { openPlan } from './gather';
import { INK } from './ink';
import './plus.css';

const s = stylex.create({
  partyFace: { display: 'block', width: 'fit-content', marginTop: -72, padding: 4, borderRadius: '50%', backgroundColor: c.paper, position: 'relative' },
  wall: { display: 'grid', gap: 12 }, wish: { display: 'flex', alignItems: 'flex-start', gap: 12, padding: 12, borderRadius: 12, backgroundColor: c.inset }, text: { flexGrow: 1 },
});
/** "12 de abril", a partir de MM-DD. O ano bissexto serve para o 29 de fevereiro existir. */
export const dateName = (d: string) => new Date(`2024-${d}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
export const inDays = (n: number) => (n === 0 ? t('Hoje') : n === 1 ? t('Amanhã') : t('Daqui a {n}', { n: plural(n, 'dia', 'dias') }));

export function WishButton({ b, small }: { b: Birthday; small?: boolean }) {
  const go = useDo('wish', { ok: t('Os teus parabéns já seguiram.') }), name = firstName(b.person.name);
  return <Button small={small} done={b.wished} disabled={b.wished || go.isPending} onClick={async () => { const text = await ask({ title: t('Dar os parabéns a {name}', { name }), text: t('Fica no mural de {name}, que os amigos também veem.', { name }), field: { label: t('Mensagem'), value: t('Parabéns, {name}!', { name }), long: true, max: 500, min: 1 }, yes: t('Enviar') }); if (text) go.mutate({ who: b.person.id, text }); }}>{b.wished ? t('Já deste os parabéns') : t('Dar os parabéns')}</Button>;
}
export function BirthdayRow({ b, more }: { b: Birthday; more?: ReactNode }) { return <Row lead={<Avatar who={b.person} size={48} />} title={b.person.name} sub={`${dateName(b.date)}, ${inDays(b.days).toLowerCase()}`} to={`/perfil/${b.person.handle}`}>{b.days === 0 ? <WishButton b={b} small /> : b.days <= 60 ? <IconButton label={t('Combinar os anos de {name}', { name: b.person.name })} icon={PartyPopper} onClick={() => openParty(b)} /> : undefined}{more}</Row>; }
/** Quem faz anos hoje, em grande: escreve-se e envia-se ali mesmo. */
export function Party({ b, more }: { b: Birthday; more?: ReactNode }) {
  const me = useMe(), name = firstName(b.person.name), go = useDo('wish', { ok: t('Os teus parabéns já seguiram.') }), ready = [t('Parabéns, {name}!', { name }), t('Que contes muitos!'), t('Um dia muito feliz.')], [text, setText] = useState(ready[0]!);
  return <Card label={t('Anos de {name}', { name })}><div className="x-festa"><div aria-hidden data-mar="capa" className={`x-faixa ${stylex.props(PAPERS[b.person.tone] ?? PAPERS[0]).className}`} style={floor(floorOf(b.person), 1.6)}><b>{t('Hoje é dia de festa')}</b></div>
    <Go to={`/perfil/${b.person.handle}`} aria-label={t('Perfil de {name}', { name: b.person.name })} style={s.partyFace}><Avatar who={b.person} size={128} /></Go><div className="x-mais">{more}</div>
    <Heading>{t('{name} faz anos hoje', { name })}</Heading>{b.wished ? <Text kind="muted">{t('Já deste os parabéns. Fica no mural, à vista dos amigos.')}</Text> : <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) go.mutate({ who: b.person.id, text: text.trim() }); }}><Stack gap={12}><Chips row label={t('Começa por uma destas')} value={text} onChange={setText} options={ready.map((k) => [k, k] as const)} /><div className="x-parabens" style={INK}><Avatar who={me} size={40} /><textarea aria-label={t('A tua mensagem para {name}', { name })} rows={1} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /><Button type="submit" variant="primary" disabled={!text.trim() || go.isPending}>{t('Enviar')}</Button></div></Stack></form>}</div></Card>;
}
/** Só entre quem se convidar: assim também serve para uma surpresa. */
const openParty = (b: Birthday) => { const d = new Date(); d.setDate(d.getDate() + b.days); openPlan({ what: t('Anos de {name}', { name: firstName(b.person.name) }), date: +d, who: [] }); };

export function Wall({ who, name }: { who: string; name?: string }) {
  const { data } = useGet('getWall', { who }); if (!data || (!data.wishes.length && (!data.open || !name))) return null;
  return <Card><Pad><Stack><Heading>{name ? t('Mural de parabéns de {name}', { name }) : t('O teu mural de parabéns')}</Heading>{!data.wishes.length ? <Text kind="muted">{t('Ainda ninguém escreveu. Começa tu.')}</Text> : <ul {...stylex.props(s.wall)}>{data.wishes.map((w) => <li key={w.id} {...stylex.props(s.wish)}><Go to={`/perfil/${w.person.handle}`} aria-label={t('Perfil de {name}', { name: w.person.name })}><Avatar who={w.person} size={40} /></Go><div {...stylex.props(s.text)}><Text kind="strong">{w.person.name}</Text><Text>{w.text}</Text><Text kind="small">{ago(w.at)}</Text></div>{w.canDelete && <IconButton label={t('Apagar esta mensagem')} icon={Trash2} bad size={17} onClick={() => fire('deleteWish', { id: w.id })} />}</li>)}</ul>}</Stack></Pad></Card>;
}
