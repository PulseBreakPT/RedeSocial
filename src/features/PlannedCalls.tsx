// Chamadas com hora marcada e chamadas a que se entra por uma ligação.
import { When } from '../ui/When';
import * as stylex from '@stylexjs/stylex';
import { CalendarClock, CalendarPlus, Check, Link2, Lock, LockOpen, Phone, Plus, QrCode, Repeat, Trash2, Video, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Message } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { ics } from '../lib/ics';
import { absolute, clock, dayLabel, download, firstName, plural, toLocal } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Button, Empty, Field, Go, Icon, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Faces } from '../ui/Faces';
import { Chips, Line, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { call } from './call-state';
import { CopyButton, openShareLink } from './ShareDialog';

const s = stylex.create({
  vou: { color: 'light-dark(#017936, #6fd492)' }, nao: { color: c.danger },
  box: { display: 'grid', gap: 8, width: { default: 284, [bp.phone]: 256 }, maxWidth: '100%', padding: 16 }, top: { display: 'flex', alignItems: 'center', gap: 8 }, date: { display: 'grid', placeItems: 'center', flexShrink: 0, width: 48, height: 52, borderRadius: 16, backgroundColor: c.paper, color: c.ink, boxShadow: `inset 0 0 0 1px ${c.edge}`, fontSize: 12, fontWeight: 600, lineHeight: 1.1, textTransform: 'uppercase' }, n: { display: 'block', fontSize: 20, fontWeight: 700, letterSpacing: '-.03em' }, off: { textDecorationLine: 'line-through', opacity: 0.7 }, two: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 },
  bar: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, paddingBlock: 8, paddingInline: 12, borderRadius: 16, backgroundColor: c.inset }, cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, when: { display: 'block', color: c.muted }, go: { flexGrow: 1, minWidth: 0, minHeight: 44, marginBlock: -4, display: 'flex', alignItems: 'center', gap: 8, borderRadius: 12, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link }, text: { flexGrow: 1, minWidth: 0, fontSize: 14, lineHeight: 1.35 }, title: { display: 'block', fontWeight: 700 }, icon: { color: c.link, display: 'inline-block', verticalAlign: '-2px', marginInlineEnd: 4 },
  link: { display: 'grid', gap: 8, paddingBlock: 12, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule }, form: { display: 'grid', gap: 8, padding: 16, borderRadius: 16, backgroundColor: c.inset },
});
/** Volta a desenhar quando chega a altura: o botão de entrar aparece sozinho. */
function useDue(at: number) { const [, tick] = useState(0); useEffect(() => { const wait = at - 10 * 6e4 - Date.now(); if (wait <= 0 || wait > 864e5) return; const k = setTimeout(() => tick((n) => n + 1), wait + 500); return () => clearTimeout(k); }, [at]); return Date.now() >= at - 10 * 6e4 && Date.now() < at + 36e5; }
export function PlanBubble({ m, chat }: { m: Message; chat: string }) {
  const p = m.plan!, say = useDo('answerPlan'), drop = useDo('cancelPlan', { ok: t('Chamada desmarcada. Fica para outro dia.') }), due = useDue(p.at) && !p.cancelled;
  return <div {...stylex.props(s.box)}><div {...stylex.props(s.top)}><Day at={p.at} /><span {...stylex.props(s.text)}><strong {...stylex.props(s.title, p.cancelled && s.off)}>{p.title}</strong>{dayLabel(p.at)}, {clock(p.at)}, {p.video ? t('com câmara') : t('só voz')}{p.every && <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icon as={Repeat} size={13} />{t('Todas as semanas')}</span>}</span></div>
    {p.cancelled ? <Text kind="muted">{t('Esta chamada já não está disponível.')}</Text> : p.over ? <Text kind="muted">{t('Já passou.')}</Text> : <>{p.going.length > 0 && <Line gap={8}><Faces who={p.going} size={24} /><Text as="span" kind="small">{plural(p.going.length, 'pessoa vai', 'pessoas vão')}</Text></Line>}{p.cant.length > 0 && <Text kind="small">{p.cant.length > 3 ? plural(p.cant.length, 'pessoa não pode', 'pessoas não podem') : t(p.cant.length === 1 ? '{names} não pode' : '{names} não podem', { names: p.cant.map((k) => firstName(k.name)).join(', ') })}</Text>}
      {due ? <Button variant="yes" icon={p.video ? Video : Phone} onClick={() => call({ kind: 'chamada', chat, video: p.video })}>{t('Entrar na chamada')}</Button> : <div {...stylex.props(s.two)}><Button small variant={p.mine === 'vou' ? 'yes' : 'secondary'} style={p.mine !== 'vou' && s.vou} icon={Check} aria-pressed={p.mine === 'vou'} onClick={() => say.mutate({ id: m.id, on: true })}>{t('Vou')}</Button><Button small variant={p.mine === 'nao' ? 'no' : 'secondary'} style={p.mine !== 'nao' && s.nao} icon={X} aria-pressed={p.mine === 'nao'} onClick={() => say.mutate({ id: m.id, on: false })}>{t('Não vou')}</Button></div>}
      <Button small variant="text" icon={CalendarPlus} onClick={() => download(`${p.title}.ics`, ics({ id: m.id, at: p.at, until: p.at + 36e5, name: p.title, place: absolute(`/mensagens/${chat}`), weekly: !!p.every }))}>{t('Guardar na agenda')}</Button>
      {p.canCancel && <Button small variant="danger" onClick={async () => { if (await ask({ title: t('Queres desmarcar a chamada?'), text: p.every ? t('Avisamos quem disse que ia. As das próximas semanas também ficam sem efeito.') : t('Avisamos quem disse que ia.'), yes: t('Desmarcar'), danger: true })) drop.mutate({ id: m.id }); }}>{t('Desmarcar')}</Button>}</>}
  </div>;
}
export const openPlanCall = (chat: string) => show((close) => <PlanMaker chat={chat} onClose={close} />);
function PlanMaker({ chat, onClose }: { chat: string; onClose: () => void }) {
  const [title, setTitle] = useState(''), [at, setAt] = useState(() => { const d = new Date(Date.now() + 864e5); d.setHours(21, 0, 0, 0); return toLocal(d.getTime()); }), [video, setVideo] = useState(true), [weekly, setWeekly] = useState(false), go = useDo('planCall', { done: onClose });
  return <Dialog title={t('Marcar uma chamada')} onClose={onClose} foot={<Button variant="primary" icon={CalendarClock} disabled={!at || go.isPending} onClick={() => { const when = new Date(at).getTime(); if (when <= Date.now()) toast(t('Essa hora já lá vai. Escolhe outra.')); else go.mutate({ chat, at: when, video, title: title.trim(), ...(weekly && { every: 'semana' as const }) }); }}>{t('Marcar')}</Button>}><Stack><Field label={t('O que têm para pôr em dia? (opcional)')} maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} /><When label={t('Quando')} value={at} onChange={(e) => setAt(e)} /><Switch label={t('Com a câmara ligada')} checked={video} onChange={setVideo} /><Switch label={t('Repetir todas as semanas')} hint={at ? t('Sempre à {day}, à mesma hora', { day: new Date(at).toLocaleDateString(locale, { weekday: 'long' }) }) : ''} checked={weekly} onChange={setWeekly} /><Text kind="muted">{t('Fica na conversa, para cada um dizer se vai. Dez minutos antes, damos um toque a quem disse que sim.')}</Text></Stack></Dialog>;
}
/** O dia em ponto grande: a mesma folha na conversa e por cima da lista. */
const Day = ({ at }: { at: number }) => { const d = new Date(at); return <span aria-hidden {...stylex.props(s.date)}><span><span {...stylex.props(s.n)}>{d.getDate()}</span>{d.toLocaleDateString(locale, { month: 'short' }).replace('.', '')}</span></span>; };
/** A próxima chamada marcada, por cima da lista das conversas. */
export function NextPlan() {
  const { data } = useGet('getPlans'), p = data?.[0], due = useDue(p?.plan.at ?? 0); if (!p) return null; const to = `/mensagens/${p.chat.id}?em=${p.id}`;
  return <div {...stylex.props(s.bar)}><Go to={to} style={s.go}><Day at={p.plan.at} /><span {...stylex.props(s.text)}><strong {...stylex.props(s.title, s.cut)}>{p.plan.title}</strong><span {...stylex.props(s.when, s.cut)}><Icon as={p.plan.video ? Video : Phone} size={14} style={s.icon} />{dayLabel(p.plan.at)}, {clock(p.plan.at)}, {p.chat.name}</span></span></Go>{due && <Button small variant="yes" onClick={() => call({ kind: 'chamada', chat: p.chat.id, video: p.plan.video })}>{t('Entrar')}</Button>}</div>;
}
export const callUrl = (code: string) => absolute(`/chamada/${code}`);
/** A ligação que também abre no navegador de quem não tem conta. */
export const visitUrl = (token: string) => absolute(`/visita/${token}`);
export const openCallLinks = () => show((close) => <CallLinks onClose={close} />);
function CallLinks({ onClose }: { onClose: () => void }) {
  const { data } = useGet('getCallLinks'), [title, setTitle] = useState(''), [video, setVideo] = useState(true), [hours, setHours] = useState('0'), make = useDo('makeCallLink', { done: () => setTitle('') }), lock = useDo('lockCallLink'), open = useDo('openCallLink'), drop = useDo('dropCallLink', { ok: t('A ligação já não funciona.') });
  return <Dialog title={t('Chamadas por ligação')} onClose={onClose}><Stack gap={12}>
    <form onSubmit={(e) => { e.preventDefault(); if (!make.isPending) make.mutate({ title: title.trim(), video, ...(hours !== '0' && { hours: Number(hours) }) }); }} {...stylex.props(s.form)}><Field label={t('Nome da chamada')} placeholder={t('Primos, clube do livro…')} maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} /><Switch label={t('Com a câmara ligada')} checked={video} onChange={setVideo} /><Chips label={t('Até quando funciona')} options={[['0', t('Até eu a tirar')], ['24', t('24 horas')], ['168', t('7 dias')]]} value={hours} onChange={setHours} /><div><Button type="submit" variant="primary" icon={Plus} disabled={make.isPending}>{t('Criar ligação')}</Button></div></form>
    <Text kind="muted">{t('Entra quem tiver a ligação, até oito pessoas. Se fechares a porta, só tu entras.')}</Text>
    {data && !data.length ? <Empty icon={Link2} title={t('Ainda não criaste nenhuma')} /> : <ul>{data?.map((l) => { const url = l.door ? visitUrl(l.door) : callUrl(l.code); return <li key={l.code} {...stylex.props(s.link)}><Line gap={8}><Icon as={l.video ? Video : Phone} /><span {...stylex.props(s.text)}><strong {...stylex.props(s.title)}>{l.title}</strong>{l.inside ? plural(l.inside, 'pessoa lá dentro', 'pessoas lá dentro') : t('Ainda não está lá ninguém')}{l.until && `, ${t('até {when}', { when: `${dayLabel(l.until).toLowerCase()}, ${clock(l.until)}` })}`}</span><IconButton label={l.locked ? t('Abrir a porta') : t('Fechar a porta')} icon={l.locked ? Lock : LockOpen} aria-pressed={l.locked} disabled={lock.isPending} onClick={() => lock.mutate({ code: l.code, on: !l.locked })} /><IconButton label={t('Tirar a ligação')} icon={Trash2} bad onClick={async () => { if (await ask({ title: t('Tirar a ligação?'), text: t('Quem a tiver já não consegue entrar.'), yes: t('Tirar'), danger: true })) drop.mutate({ code: l.code }); }} /></Line><Switch label={t('Entra quem não tem conta')} hint={t('Abre no navegador. Cada pessoa bate à porta e tu decides.')} checked={!!l.door} onChange={(on) => open.mutate({ code: l.code, on })} /><Line gap={8} wrap><Button small variant="yes" onClick={() => { onClose(); call({ kind: 'chamada', link: l.code, video: l.video }); }}>{t('Entrar')}</Button><CopyButton small text={url}>{t('Copiar')}</CopyButton><Button small onClick={() => openShareLink(url, l.title)}>{t('Enviar')}</Button><Button small icon={QrCode} onClick={() => void import('./qr').then((x) => x.openQr(url, l.title))}>{t('Código QR')}</Button></Line></li>; })}</ul>}
  </Stack></Dialog>;
}
