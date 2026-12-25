import { Lock, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Chat, Message } from '../../core/types';
import { useAuthDo, useDo, useGet } from '../api/queries';
import type { Secret } from '../lib/e2e';
import { t } from '../lib/i18n';
import { fold } from '../lib/util';
import { Avatar, Button, Empty, Field, IconButton } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { CheckRow, Line, SearchField, Stack, Switch, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { toast } from '../ui/toast';
import { chatFace, unlocked } from './chat-lib';
import { memo } from './story/kinds';

export function Unlock({ onOpen }: { onOpen?: () => void }) {
  const [proof, setProof] = useState(''), go = useAuthDo('confirm', { done: () => { unlocked.set(Date.now() + 5 * 6e4); onOpen?.(); } });
  return <form onSubmit={(e: FormEvent) => { e.preventDefault(); go.mutate({ proof }); }} style={{ margin: 'auto', padding: 24, maxWidth: 380, width: '100%' }}><Empty icon={Lock} title={t('Conversa trancada')}>{t('Escreve a palavra-passe da tua conta. Fica aberta cinco minutos.')}</Empty><Stack><Field label={t('Palavra-passe')} type="password" autoComplete="current-password" value={proof} onChange={(e) => setProof(e.target.value)} /><Button type="submit" variant="primary" full disabled={go.isPending}>{t('Abrir')}</Button></Stack></form>;
}
export const openForward = (m: Message | Message[]) => show((close) => <ForwardTo list={[m].flat()} onClose={close} />);
function ForwardTo({ list, onClose }: { list: Message[]; onClose: () => void }) {
  const { data: chats } = useGet('getChats'), { data: people } = useGet('getPeople'), [q, setQ] = useState(''), [ids, setIds] = useState<string[]>([]), go = useDo('forward'), f = fold(q), open = chats?.filter((c) => c.canWrite && !c.secret && !c.request) ?? [], taken = new Set(open.filter((c) => !c.isGroup).map((c) => c.people[0]?.id));
  const rows = [...open.map((c) => ({ id: c.id, name: c.name, who: chatFace(c), group: c.isGroup })), ...(people?.filter((p) => p.friendship === 'amigo' && !taken.has(p.id)) ?? []).map((p) => ({ id: `com:${p.id}`, name: p.name, who: p, group: false }))].filter((r) => fold(r.name).includes(f));
  const send = async () => { const to = ids.filter((k) => !k.startsWith('com:')), who = ids.filter((k) => k.startsWith('com:')).map((k) => k.slice(4)); try { for (const m of list) { if (to.length) await go.mutateAsync({ id: m.id, to }); if (who.length) await go.mutateAsync({ id: m.id, to: who, kind: 'pessoa' }); } toast(list.length > 1 ? t('{n} mensagens reencaminhadas.', { n: list.length }) : t('Reencaminhada.')); onClose(); } catch { /* o aviso já apareceu */ } };
  return <Dialog title={list.length > 1 ? t('Reencaminhar {n} mensagens para', { n: list.length }) : t('Reencaminhar para')} onClose={onClose} foot={<Button variant="primary" disabled={!ids.length || go.isPending} onClick={() => void send()}>{t('Enviar')}</Button>}><Stack><SearchField label={t('Procurar conversas')} value={q} onChange={setQ} /><Stack gap={2}>{rows.slice(0, 40).map((r) => <CheckRow key={r.id} checked={ids.includes(r.id)} onChange={(on) => setIds(on ? [...ids, r.id].slice(0, 20) : ids.filter((x) => x !== r.id))} label={<Line gap={12}><Avatar who={r.who} size={40} square={r.group} />{r.name}</Line>} />)}</Stack></Stack></Dialog>;
}
export function PollMaker({ onDone, onClose }: { onDone: (q: string, poll: { options: string[]; multi: boolean }) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), [list, setList] = useState(['', '']), [multi, setMulti] = useState(false), ok = list.map((x) => x.trim()).filter(Boolean);
  return <Dialog title={t('Nova sondagem')} onClose={onClose} foot={<Button variant="primary" disabled={!q.trim() || ok.length < 2} onClick={() => { onDone(q.trim(), { options: ok, multi }); onClose(); }}>{t('Enviar')}</Button>}><Stack><Field label={t('Pergunta')} maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} />{list.map((x, i) => <Line key={i} end gap={8}><Field label={t('Opção {n}', { n: i + 1 })} maxLength={60} value={x} onChange={(e) => setList(list.map((o, k) => (k === i ? e.target.value : o)))} />{list.length > 2 && <IconButton label={t('Tirar opção')} icon={X} onClick={() => setList(list.filter((_, k) => k !== i))} />}</Line>)}{list.length < 6 && <Button small variant="text" icon={Plus} onClick={() => setList([...list, ''])}>{t('Juntar opção')}</Button>}<Switch label={t('Deixar escolher várias')} checked={multi} onChange={setMulti} /></Stack></Dialog>;
}
export const PHRASES = ['Bom dia', 'Boa noite', 'A caminho', 'Já cheguei', 'Parabéns', 'Obrigado', 'Café?', 'Saudades', 'Boa sorte', 'Tudo certo', 'Vou-me atrasar', 'Até logo'];
const used = memo<{ list: string[] }>('autocolantes', { list: [] });
export function StickerPick({ onPick, onClose }: { onPick: (x: string) => void; onClose: () => void }) { const last = used.get().list, take = (x: string) => { used.set({ list: [x, ...last.filter((k) => k !== x)].slice(0, 6) }); onPick(x); onClose(); }; return <Dialog title={t('Autocolantes')} onClose={onClose}><Stack>{last.length > 0 && <Stack gap={4}><Text kind="strong">{t('Usados há pouco')}</Text><Line wrap gap={8}>{last.map((x) => <button key={x} type="button" aria-label={t('{x}, usado há pouco', { x })} onClick={() => take(x)} style={/\p{L}/u.test(x) ? { padding: '8px 14px', fontSize: 20, fontWeight: 700, letterSpacing: '-.03em' } : { fontSize: 39, width: 64, height: 64, textAlign: 'center' }}>{x}</button>)}</Line></Stack>}<Line wrap gap={8}>{PHRASES.map((x) => <button key={x} type="button" onClick={() => take(t(x))} style={{ padding: '8px 14px', fontSize: 20, fontWeight: 700, letterSpacing: '-.03em' }}>{t(x)}</button>)}</Line><Line wrap gap={2}>{'❤️ 😂 😍 👍 🎉 👏 🙏 😭 🔥 🤗 😴 🥳 ☕ 🍕 🌧️ ☀️ 🐶 🐱'.split(' ').map((x) => <button key={x} type="button" aria-label={x} onClick={() => take(x)} style={{ fontSize: 39, width: 64, height: 64, textAlign: 'center' }}>{x}</button>)}</Line></Stack></Dialog>; }
export const openSafety = (secret: Secret, chat: Chat) => show((close) => <Dialog title={t('Código de segurança')} onClose={close} foot={<><Button variant="no" onClick={() => { secret.check(false); close(); }}>{t('Não é igual')}</Button><Button variant="yes" onClick={() => { secret.check(true); close(); }}>{t('É igual, confirmar')}</Button></>}><Stack><Text>{t('Compara estes números com os do aparelho de {name}, ao vivo ou por telefone. Se forem iguais, ninguém está no meio.', { name: chat.name })}</Text><div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums', textAlign: 'center' }}>{secret.code?.map((x, i) => <span key={i}>{x}</span>)}</div></Stack></Dialog>);
