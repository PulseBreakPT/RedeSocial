import { CirclePlus, Copy, Share2, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { Post } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { rpc } from '../api/backend';
import { t } from '../lib/i18n';
import { copy, firstName, fold } from '../lib/util';
import { Avatar, Button, Field, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Line, SearchField, Sr, Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { linkOf } from './PostCard';
import './share.css';

/** Quem já se escolheu fica à vista no topo, na ordem em que entrou. Toca-se para tirar. */
const Picked = ({ rows, drop }: { rows: { id: string; name: string; who: Parameters<typeof Avatar>[0]['who']; group: boolean }[]; drop: (id: string) => void }) => <ul aria-label={t('Vai para')} data-fluxo className="p-para">{rows.map((r) => <li key={r.id}><button type="button" aria-label={t('Retirar {name}', { name: r.name })} onClick={() => drop(r.id)}><Avatar who={r.who} size={48} square={r.group} /><Icon as={X} size={14} /><small aria-hidden>{firstName(r.name)}</small></button></li>)}</ul>;
export const openShare = (post: Post) => show((close) => <Share url={linkOf(post)} post={post.id} onClose={close} />);
export const openShareLink = (url: string, title: string) => show((close) => <Share url={url} title={title} onClose={close} />);
/** Enviar por mensagem a várias conversas de uma vez, copiar a ligação ou usar o menu do sistema. */
/** Copia e transforma-se num visto durante dois segundos. */
export function CopyButton({ text, small, children }: { text: string; small?: boolean; children: ReactNode }) {
  const [ok, setOk] = useState(false); useEffect(() => { if (!ok) return; const k = setTimeout(() => setOk(false), 2000); return () => clearTimeout(k); }, [ok]);
  return <><Button {...(small && { small })} icon={Copy} done={ok} onClick={() => void copy(text).then((v) => (v ? setOk(true) : toast(text)))}>{ok ? t('Copiada') : children}</Button><span role="status">{ok && <Sr>{t('Ligação copiada.')}</Sr>}</span></>;
}
function Share({ url, post, title, onClose }: { url: string; post?: string; title?: string; onClose: () => void }) {
  const { data: chats } = useGet('getChats'), { data: people } = useGet('getPeople'), [q, setQ] = useState(''), [ids, setIds] = useState<string[]>([]), [text, setText] = useState(''), [busy, setBusy] = useState(false), send = useDo('sendMessage'), f = fold(q);
  const open = chats?.filter((c) => c.canWrite && !c.secret && !c.archived) ?? [], taken = new Set(open.filter((c) => !c.isGroup).map((c) => c.people[0]?.id)), every = [...open.map((c) => ({ id: c.id, name: c.name, who: c.isGroup ? c : c.people[0] ?? c, group: c.isGroup })), ...(people?.filter((p) => p.friendship === 'amigo' && !taken.has(p.id)) ?? []).map((p) => ({ id: `com:${p.id}`, name: p.name, who: p, group: false }))], rows = every.filter((r) => fold(r.name).includes(f)), mates = ids.flatMap((k) => every.find((r) => r.id === k) ?? []);
  const go = async () => { setBusy(true); try { for (const id of ids) { const chat = id.startsWith('com:') ? (await rpc('openChat', { who: id.slice(4) })).id : id; await send.mutateAsync({ chat, text: post ? text : [text, url].filter(Boolean).join('\n'), ...(post && { post, kind: 'publicacao' as const }) }); } toast(ids.length === 1 ? t('Enviado.') : t('Enviado a {n} conversas.', { n: ids.length })); onClose(); } catch { setBusy(false); } };
  return (
    <Dialog title={t('Enviar')} onClose={onClose} foot={<><CopyButton text={url}>{t('Copiar ligação')}</CopyButton>{'share' in navigator && <Button icon={Share2} onClick={() => void navigator.share({ url, ...(title && { title }) }).catch(() => {})}>{t('Outras aplicações')}</Button>}<Button variant="primary" disabled={!ids.length || busy} onClick={go}>{ids.length > 1 ? t('Enviar a {n}', { n: ids.length }) : t('Enviar')}</Button></>}>
      <Stack>
        {post && <Button icon={CirclePlus} onClick={() => { onClose(); void import('./Stories').then((m) => m.openStoryMaker({ link: url })); }}>{t('Pôr na minha história')}</Button>}
        {ids.length > 0 && <><Picked rows={mates} drop={(k) => setIds(ids.filter((x) => x !== k))} /><Field label={t('Juntar uma mensagem (opcional)')} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} /></>}
        <SearchField label={t('Procurar conversas')} value={q} onChange={setQ} />
        <Stack gap={2}>{rows.slice(0, 40).map((r) => <CheckRow key={r.id} checked={ids.includes(r.id)} onChange={(on) => setIds((ids) => on ? [...ids, r.id] : ids.filter((x) => x !== r.id))} label={<Line gap={12}><Avatar who={r.who} size={38} square={r.group} />{r.name}</Line>} />)}{!rows.length && <Text kind="muted">{t('Não tens conversas com esse nome.')}</Text>}</Stack>
      </Stack>
    </Dialog>
  );
}
