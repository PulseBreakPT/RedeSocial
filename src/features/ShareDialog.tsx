import * as stylex from '@stylexjs/stylex';
import { Check, CirclePlus, Copy, type LucideIcon, MessageCircle } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import type { Post } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { rpc } from '../api/backend';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { copy, fold } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button, Icon, inputStyle } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { SearchField, Sr, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { beforeShare, linkOf } from './PostCard';
import { INK } from './ink';
import './share.css';
import '../ui/canto.css';

const TINT = { ...INK, '--solid': c.solid, '--on-solid': c.onSolid } as CSSProperties;
export const openShare = async (post: Post) => await beforeShare(post) && show((close) => <Share url={linkOf(post)} post={post.id} onClose={close} />);
export const openShareLink = (url: string, title: string) => show((close) => <Share url={url} title={title} onClose={close} />);
/** Copia e transforma-se num visto durante dois segundos. */
export function CopyButton({ text, small, children }: { text: string; small?: boolean; children: ReactNode }) {
  const [ok, setOk] = useState(false); useEffect(() => { if (!ok) return; const k = setTimeout(() => setOk(false), 2000); return () => clearTimeout(k); }, [ok]);
  return <><Button {...(small && { small })} icon={Copy} done={ok} onClick={() => void copy(text).then((v) => (v ? setOk(true) : toast(text)))}>{ok ? t('Copiada') : children}</Button><span role="status">{ok && <Sr>{t('Ligação copiada.')}</Sr>}</span></>;
}
/** Um atalho redondo com o nome por baixo. */
const Way = ({ icon, label, run, done }: { icon: LucideIcon; label: string; run: () => void; done?: boolean }) => <button type="button" onClick={run} data-feito={done || undefined}><span><Icon as={done ? Check : icon} size={22} /></span>{label}</button>;
/** Enviar por mensagem a várias conversas de uma vez, copiar a ligação ou usar o menu do sistema. Quem já se escolheu fica à vista mesmo a procurar outro nome. */
function Share({ url, post, title, onClose }: { url: string; post?: string; title?: string; onClose: () => void }) {
  const { data: chats } = useGet('getChats'), { data: people } = useGet('getPeople'), [q, setQ] = useState(''), [ids, setIds] = useState<string[]>([]), [text, setText] = useState(''), [busy, setBusy] = useState(false), [ok, setOk] = useState(false), send = useDo('sendMessage'), f = fold(q);
  const open = chats?.filter((c) => c.canWrite && !c.secret && !c.archived) ?? [], taken = new Set(open.filter((c) => !c.isGroup).map((c) => c.people[0]?.id)), every = [...open.map((c) => ({ id: c.id, name: c.name, who: c.isGroup ? c : c.people[0] ?? c, group: c.isGroup })), ...(people?.filter((p) => p.friendship === 'amigo' && !taken.has(p.id)) ?? []).map((p) => ({ id: `com:${p.id}`, name: p.name, who: p, group: false }))], rows = every.filter((r) => ids.includes(r.id) || fold(r.name).includes(f)), none = !!f && !rows.some((r) => fold(r.name).includes(f));
  useEffect(() => { if (!ok) return; const k = setTimeout(() => setOk(false), 2000); return () => clearTimeout(k); }, [ok]);
  const go = async (e: FormEvent) => { e.preventDefault(); if (busy) return; setBusy(true); try { for (const id of ids) { const chat = id.startsWith('com:') ? (await rpc('openChat', { who: id.slice(4) })).id : id; await send.mutateAsync({ chat, text: post ? text : [text, url].filter(Boolean).join('\n'), ...(post && { post, kind: 'publicacao' as const }) }); } toast(ids.length === 1 ? t('Enviado.') : t('Enviado a {n} conversas.', { n: ids.length })); onClose(); } catch { setBusy(false); } };
  return (
    <Dialog title={t('Enviar')} onClose={onClose} foot={<div className="p-pe" style={INK}>{ids.length ? <form onSubmit={go}><input aria-label={t('Juntar uma mensagem (opcional)')} placeholder={t('Junta uma mensagem…')} value={text} maxLength={500} enterKeyHint="send" onChange={(e) => setText(e.target.value)} {...stylex.props(inputStyle)} /><Button type="submit" variant="primary" disabled={busy}>{ids.length > 1 ? t('Enviar a {n}', { n: ids.length }) : t('Enviar')}</Button></form>
      : <div className="p-vias">{post && <Way icon={CirclePlus} label={t('Na tua história')} run={() => { onClose(); void import('./Stories').then((m) => m.openStoryMaker({ link: url })); }} />}<Way icon={Copy} done={ok} label={ok ? t('Copiada') : t('Copiar ligação')} run={() => void copy(url).then((v) => (v ? setOk(true) : toast(url)))} /><Way icon={MessageCircle} label={t('No WhatsApp')} run={() => void window.open(`https://wa.me/?text=${encodeURIComponent([title, url].filter(Boolean).join(' '))}`, '_blank', 'noopener')} /><span role="status">{ok && <Sr>{t('Ligação copiada.')}</Sr>}</span></div>}</div>}>
      <Stack>
        <SearchField label={t('Procurar conversas')} value={q} onChange={setQ} />
        {none && <Text kind="muted">{t('Não tens conversas com esse nome.')}</Text>}{chats && people && !every.length && <Text kind="muted">{t('Quando tiveres amigos ou conversas, aparecem aqui. Para já, podes copiar a ligação.')}</Text>}
        <ul className="p-grelha" style={TINT}>{rows.slice(0, 60).map((r) => { const on = ids.includes(r.id); return <li key={r.id}><label data-escolhido={on || undefined}><input type="checkbox" checked={on} onChange={() => { feel('toque'); setIds((l) => on ? l.filter((x) => x !== r.id) : [...l, r.id]); }} /><span className="p-cara"><Avatar who={r.who} size={64} square={r.group} presence={!r.group} px={24} shut={!on} seal={<i aria-hidden><Icon as={Check} size={15} /></i>} /></span><span className="p-nome">{r.name}</span></label></li>; })}</ul>
      </Stack>
    </Dialog>
  );
}
