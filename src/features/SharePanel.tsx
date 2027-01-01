import * as stylex from '@stylexjs/stylex';
import { ChartNoAxesColumn, Check, CirclePlus, Clapperboard, Copy, type LucideIcon, Mail, MessageCircle, Quote } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import type { Post } from '../../core/types';
import { useDo, useGet } from '../api/queries';
import { auth, rpc } from '../api/backend';
import { t } from '../lib/i18n';
import { feel } from '../lib/touch';
import { absolute, copy, fold } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Avatar, Button, Icon, inputStyle } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { SearchField, Sr, Stack, Switch, Text } from '../ui/kit';
import { Photo } from '../ui/media';
import { toast } from '../ui/toast';
import { paper } from './paper';
import { INK } from './ink';
import './share.css';
import '../ui/canto.css';

const TINT = { ...INK, '--solid': c.solid, '--on-solid': c.onSolid } as CSSProperties;
/** Um atalho redondo com o nome por baixo. */
const Way = ({ icon, label, run, done }: { icon: LucideIcon; label: string; run: () => void; done?: boolean }) => <button type="button" onClick={run} data-feito={done || undefined}><span><Icon as={done ? Check : icon} size={22} /></span>{label}</button>;
/** O que se vai enviar, em pequeno. */
function Previa({ post }: { post: Post }) {
  const photo = post.sensitive ? undefined : post.media.find((m) => m.kind === 'foto');
  return <div className="p-previa" style={INK}>{photo ? <span><Photo id={photo.id} lazy={false} /></span> : <span className={paper(post.words?.tone ?? post.author.tone).paper}><Icon as={post.words || post.short ? Clapperboard : post.poll ? ChartNoAxesColumn : Quote} /></span>}<p><b>{post.author.name}</b><small>{post.sensitive ? post.warn || t('Pode incomodar alguém') : post.text || post.words?.lines[0] || t('Fotografia ou vídeo')}</small></p></div>;
}
/** Enviar por mensagem a várias conversas de uma vez, copiar a ligação ou usar o menu do sistema. Quem já se escolheu fica à vista mesmo a procurar outro nome. */
export function Share({ url: inside, post, title, door, seen, onClose }: { /** A publicação que se envia, para se ver o que vai. */ seen?: Post | undefined; url: string; post?: string; title?: string; /** Só eu decido abrir o que é meu a quem não tem conta. */ door?: { post?: string } | undefined; onClose: () => void }) {
  const [key, setKey] = useState<string>(), [turning, setTurning] = useState(false), url = key ? absolute(`/ver/${key}`) : inside;
  useEffect(() => { if (!door) return; let on = true; void auth('doors').then((l) => { if (on) setKey(l.find((d) => d.post === door.post)?.token); }, () => {}); return () => { on = false; }; }, [door?.post, !door]);
  const turn = async (yes: boolean) => { if (!door || turning) return; setTurning(true); try { if (yes) setKey((await auth('openDoor', door)).token); else { await auth('closeDoor', door); setKey(undefined); toast(t('Ligação fechada. Quem a tiver já não vê nada.')); } } catch (e) { toast((e as Error).message); } if (alive.current) setTurning(false); };
  const flight = useRef(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const leave = () => { if (!alive.current) return; alive.current = false; onClose(); };
  const [results, setResults] = useState<Record<string, 'sent' | 'unknown'>>({}), [confirmed, setConfirmed] = useState(0), [error, setError] = useState('');
  const { data: chats } = useGet('getChats'), { data: people } = useGet('getPeople'), [q, setQ] = useState(''), [ids, setIds] = useState<string[]>([]), [text, setText] = useState(''), [busy, setBusy] = useState(false), [ok, setOk] = useState(false), send = useDo('sendMessage', { quiet: true }), f = fold(q);
  const open = chats?.filter((c) => c.canWrite && !c.secret && !c.archived) ?? [], taken = new Set(open.filter((c) => !c.isGroup).map((c) => c.people[0]?.id)), every = [...open.map((c) => ({ id: c.id, name: c.name, who: c.isGroup ? c : c.people[0] ?? c, group: c.isGroup })), ...(people?.filter((p) => p.friendship === 'amigo' && !taken.has(p.id)) ?? []).map((p) => ({ id: `com:${p.id}`, name: p.name, who: p, group: false }))], rows = every.filter((r) => ids.includes(r.id) || !!results[r.id] || fold(r.name).includes(f)), none = !!f && !rows.some((r) => fold(r.name).includes(f));
  useEffect(() => { if (!ok) return; const k = setTimeout(() => setOk(false), 2000); return () => clearTimeout(k); }, [ok]);
  const go = async (e: FormEvent) => {
    e.preventDefault(); if (flight.current || !alive.current || !ids.length) return;
    const uncertain = Object.values(results).includes('unknown');
    flight.current = true; setBusy(true); if (!uncertain) setError('');
    let n = 0; const seen = new Set(Object.keys(results));
    try {
      for (const id of ids) {
        if (!alive.current) return;
        const chat = id.startsWith('com:') ? (await rpc('openChat', { who: id.slice(4) })).id : id;
        if (!alive.current) return;
        if (seen.has(chat)) { setIds(l => l.filter(x => x !== id)); continue; }
        seen.add(chat);
        try {
          await send.mutateAsync({ chat, text: post ? text : [text, inside].filter(Boolean).join('\n'), ...(post && { post, kind: 'publicacao' as const }) });
        } catch {
          if (alive.current) {
            setResults(r => ({ ...r, [id]: 'unknown', [chat]: 'unknown' }));
            setIds(l => l.filter(x => x !== id && x !== chat));
            setError(t('Não foi possível confirmar um envio. Confere essa conversa antes de tentar novamente.'));
          }
          return;
        }
        if (!alive.current) return;
        n++; setConfirmed(v => v + 1);
        setResults(r => ({ ...r, [id]: 'sent', [chat]: 'sent' }));
        // A conversa confirmada deixa de integrar o envio seguinte.
        setIds(l => l.filter(x => x !== id && x !== chat));
      }
      if (alive.current && !uncertain) { const total = confirmed + n; toast(total === 1 ? t('Enviado.') : t('Enviado a {n} conversas.', { n: total })); leave(); }
    } catch (e) { if (alive.current) setError((e as Error).message); }
    finally { flight.current = false; if (alive.current) setBusy(false); }
  };
  return (
    <Dialog title={t('Enviar')} onClose={leave} foot={<div className="p-pe" style={INK}>{(ids.length || busy) ? <form onSubmit={go}><input aria-label={t('Juntar uma mensagem (opcional)')} placeholder={t('Junta uma mensagem…')} value={text} disabled={busy} maxLength={500} enterKeyHint="send" onChange={(e) => { if (!flight.current) setText(e.target.value); }} {...stylex.props(inputStyle)} /><Button type="submit" variant="primary" disabled={busy || !ids.length} progress={busy || null}>{busy ? t('A enviar…') : ids.length > 1 ? t('Enviar a {n}', { n: ids.length }) : t('Enviar')}</Button></form>
      : <div className="p-vias">{post && !seen?.veiled && <Way icon={CirclePlus} label={t('Na tua história')} run={() => { onClose(); void import('./Stories').then((m) => m.openStoryMaker({ link: inside })); }} />}<Way icon={Copy} done={ok} label={ok ? t('Copiada') : t('Copiar ligação')} run={() => void copy(url).then((v) => (v ? setOk(true) : toast(url)))} /><Way icon={MessageCircle} label={t('No WhatsApp')} run={() => void window.open(`https://wa.me/?text=${encodeURIComponent([title, url].filter(Boolean).join(' '))}`, '_blank', 'noopener')} /><Way icon={Mail} label={t('Por email')} run={() => { location.href = `mailto:?subject=${encodeURIComponent(title ?? 'Lusorae')}&body=${encodeURIComponent(url)}`; }} /><span role="status">{ok && <Sr>{t('Ligação copiada.')}</Sr>}</span></div>}</div>}>
      <Stack>
        {seen && <Previa post={seen.repostOf ?? seen} />}
        {door && <Switch label={t('Ver sem conta')} hint={key ? t(door.post ? 'Quem tiver a ligação vê esta publicação durante 30 dias, sem nomes de quem reagiu nem comentários. Podes fechar quando quiseres.' : 'Quem tiver a ligação vê o teu nome, a fotografia, a apresentação e as tuas publicações públicas durante 30 dias. Podes fechar quando quiseres.') : t('Desligado: a ligação só abre a quem tem conta.')} checked={!!key} disabled={turning} onChange={(v) => void turn(v)} />}
        <div role="status">{busy ? t('A enviar. Se saíres, os restantes envios ficam por fazer.') : confirmed > 0 ? t('Confirmadas: {n}', { n: confirmed }) : ''}</div>
        {error && <div role="alert"><Text kind="muted">{error}</Text></div>}
        <SearchField label={t('Procurar conversas')} value={q} disabled={busy} onChange={setQ} />
        {none && <Text kind="muted">{t('Não tens conversas com esse nome.')}</Text>}{chats && people && !every.length && <Text kind="muted">{t('Quando tiveres amigos ou conversas, aparecem aqui. Para já, podes copiar a ligação.')}</Text>}
        <ul className="p-grelha" style={TINT}>{rows.slice(0, 60).map((r) => { const on = ids.includes(r.id), result = results[r.id], note = result === 'sent' ? t('Enviado') : result === 'unknown' ? t('Por confirmar') : ''; return <li key={r.id}><label data-escolhido={on || undefined}><input type="checkbox" checked={on} disabled={busy || !!results[r.id]} aria-label={[r.name,note].filter(Boolean).join(', ')} onChange={() => { if (flight.current || results[r.id]) return; feel('toque'); setIds((l) => on ? l.filter((x) => x !== r.id) : [...l, r.id]); }} /><span className="p-cara"><Avatar who={r.who} size={48} square={r.group} presence={!r.group} px={24} shut={!on} seal={<i aria-hidden><Icon as={Check} size={15} /></i>} /></span><span className="p-nome">{r.name}{note && <small>{note}</small>}</span></label></li>; })}</ul>
      </Stack>
    </Dialog>
  );
}
