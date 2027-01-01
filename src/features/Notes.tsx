import * as stylex from '@stylexjs/stylex';
import { SendHorizontal } from 'lucide-react';
import { useState } from 'react';
import type { Person } from '../../core/types';
import { rpc } from '../api/backend';
import { useDo } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, firstName } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Button, Field, GoButton, IconButton, type FaceSize } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Chips, Line, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';

/** O que mais se anda a fazer, para dizer com um toque. Dura duas horas, que é o tempo de ser verdade. */
const MOODS = ['☕ Em pausa', '🎧 A ouvir música', '📚 A estudar', '💼 A trabalhar', '🍽️ À mesa', '🚗 Em viagem', '🏖️ De folga'];
const MAX = 60, QUICK = ['❤️', '😂', '👏', '😮', '☕', '🤗'];
const s = stylex.create({
  box: { position: 'relative', display: 'block', width: 'fit-content' },
  // O balão nasce da cara: assenta no topo dela e a cauda são duas bolhas, como um pensamento.
  say: { position: 'absolute', zIndex: 1, bottom: 'calc(100% - 12px)', left: '50%', translate: '-50% 0', width: 'max-content', maxWidth: 100, paddingBlock: 4, paddingInline: 12, borderRadius: 16, backgroundColor: 'light-dark(#ffffff, #191b22)', color: 'light-dark(#171a21, #ffffff)', boxShadow: `0 0 0 1px ${c.edge}, 0 4px 12px -4px #171a2140`, fontSize: 12, fontWeight: 600, lineHeight: 1.25, textAlign: 'center',
    '::after': { content: '""', position: 'absolute', left: 16, bottom: -5, width: 9, height: 9, borderRadius: '50%', backgroundColor: 'inherit', boxShadow: `0 1px 0 ${c.edge}` } },
  big: { maxWidth: 190, paddingBlock: 8, paddingInline: 16, borderRadius: 16, fontSize: 16, '::after': { left: 30, bottom: -6, width: 13, height: 13 } }, empty: { color: 'light-dark(#6b6264, #b0b6c3)' },
  // Num perfil sai para o lado, para não tapar a frase da capa.
  side: { left: 'calc(100% - 20px)', bottom: { default: 'calc(100% - 50px)', [bp.phone]: 'calc(100% - 45px)' }, translate: 'none', maxWidth: 'min(200px, calc(100vw - 160px))', textAlign: 'left', '::after': { left: 4, bottom: -4 } }, clip: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' },
  moods: { display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 12 },
  tap: { cursor: 'pointer', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 },
  stage: { display: 'grid', justifyItems: 'center', gap: 8, paddingTop: 56, paddingBottom: 16, color: c.muted, fontSize: 14 }, name: { color: c.ink, fontSize: 16 }, form: { display: 'flex', alignItems: 'center', gap: 8 }, grow: { flexGrow: 1 }, quick: { flexGrow: 1, display: 'flex', justifyContent: 'center', gap: 2 }, emoji: { width: 46, height: 46, borderRadius: '50%', fontSize: 25, lineHeight: 1, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link },
});

/** O balão de uma nota. Com `open`, é um botão. Fica por cima de quem o contém, que tem de ser `relative`. */
export function Say({ text, hint, big, side, open, label }: { text?: string | undefined; /** O que se lê quando não há nota. */ hint?: string; big?: boolean; side?: boolean; open?: () => void; label?: string }) {
  const look = stylex.props(s.say, big && s.big, side && s.side, !text && s.empty, !!open && s.tap), body = <span {...stylex.props(s.clip)}>{text || hint}</span>;
  return open ? <button type="button" aria-label={label} onClick={open} {...look}>{body}</button> : <span {...look}>{body}</span>;
}
/** Uma cara com a nota por cima. */
export const NoteFace = ({ who, size, hint, text = who.note?.text, big }: { who: Person; size: FaceSize; hint?: string; text?: string | undefined; big?: boolean }) => <span {...stylex.props(s.box)}><Avatar who={who} size={size} presence={who.friendship !== 'eu'} />{(text || hint) && <Say text={text} {...(hint && { hint })} {...(big && { big })} />}</span>;

function Mine({ me, onClose }: { me: Person; onClose: () => void }) {
  const [text, setText] = useState(me.note?.text ?? ''), [hours, setHours] = useState('24'), [close, setClose] = useState(!!me.note?.close), set = useDo('setNote', { done: onClose }), said = text.trim(), save = () => { if (said) set.mutate({ text: said, ...(hours !== '24' && { hours: Number(hours) }), ...(close && { close }) }); };
  return <Dialog title={t('A tua nota')} onClose={onClose} foot={<>{me.note && <Button variant="danger" disabled={set.isPending} onClick={() => set.mutate({ text: '' })}>{t('Apagar nota')}</Button>}<Button variant="primary" disabled={!said || set.isPending} onClick={save}>{t('Partilhar')}</Button></>}>
    <div {...stylex.props(s.stage)}><NoteFace who={me} size={128} text={said} hint={t('Nota…')} big /></div>
    <form onSubmit={(e) => { e.preventDefault(); save(); }}><Field label={t('O que andas a fazer?')} value={text} maxLength={MAX} hint={t('Restam {n} caracteres.', { n: MAX - text.length })} onChange={(e) => setText(e.target.value)} /></form>
    <div role="group" aria-label={t('O teu estado, com um toque')} {...stylex.props(s.moods)}>{MOODS.map((k) => <Button key={k} small aria-pressed={said === k} onClick={() => { setText(k); setHours('2'); }}>{t(k)}</Button>)}</div>
    <br /><Stack><Stack gap={8}><Text kind="strong">{t('Quanto tempo fica')}</Text><Chips label={t('Quanto tempo fica')} options={[['2', t('2 horas')], ['8', t('8 horas')], ['24', t('24 horas')]]} value={hours} onChange={setHours} /></Stack><Switch label={t('Só para amigos próximos')} hint={t('Os outros amigos não sabem que escreveste')} checked={close} onChange={setClose} /></Stack>
  </Dialog>;
}
function Theirs({ who, onClose }: { who: Person; onClose: () => void }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), name = firstName(who.name);
  const send = async (text: string) => { if (!text.trim() || busy) return; setBusy(true); try { const chat = await rpc('openChat', { who: who.id }); await rpc('sendMessage', { chat: chat.id, text: text.trim(), note: true }); toast(t('A resposta já seguiu para {name}.', { name }), { to: `/mensagens/${chat.id}` }); onClose(); } catch (e) { toast((e as Error).message); setBusy(false); } };
  return <Dialog title={t('Nota de {name}', { name })} onClose={onClose}>
    <div {...stylex.props(s.stage)}><NoteFace who={who} size={128} big /><strong {...stylex.props(s.name)}>{who.name}</strong>{who.note && <span>{ago(who.note.at)}{who.note.close && `, ${t('só para amigos próximos')}`}</span>}</div>
    <Line gap={4}><span role="group" aria-label={t('Responder com um toque')} {...stylex.props(s.quick)}>{QUICK.map((x) => <button key={x} type="button" aria-label={t('Responder {x}', { x })} disabled={busy} onClick={() => void send(x)} {...stylex.props(s.emoji)}>{x}</button>)}</span></Line>
    <form onSubmit={(e) => { e.preventDefault(); void send(text); }} {...stylex.props(s.form)}><Field label={t('Responder a {name}', { name })} value={text} maxLength={1000} style={s.grow} onChange={(e) => setText(e.target.value)} /><IconButton type="submit" label={t('Enviar resposta')} icon={SendHorizontal} disabled={!text.trim() || busy} /></form>
    <GoButton variant="text" to={`/perfil/${who.handle}`}>{t('Ver perfil')}</GoButton>
  </Dialog>;
}
export const openNote = (who: Person) => show((close) => (who.friendship === 'eu' ? <Mine me={who} onClose={close} /> : <Theirs who={who} onClose={close} />));
