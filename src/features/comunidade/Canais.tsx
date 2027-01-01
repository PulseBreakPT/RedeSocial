// A lista de canais de uma comunidade: por categorias, com quem está a falar à vista e os reservados assinalados.
import * as stylex from '@stylexjs/stylex';
import { ArrowUpDown, AudioLines, Bell, BellOff, CheckCheck, ChevronDown, Copy, FolderMinus, Flag, Hash, Lock, Megaphone, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { lazy, Suspense, type ReactNode } from 'react';
import type { Chat, Group } from '../../../core/types';
import { useDo, useGet, useMe } from '../../api/queries';
import { t } from '../../lib/i18n';
import { absolute, ago, copy, firstName } from '../../lib/util';
import { useHabit } from '../../lib/view';
import { c } from '../../theme/tokens.stylex';
import { ask } from '../../ui/ask';
import { Avatar, Button, Go, Heading, Icon } from '../../ui/controls';
import { Line, Menu, Sr, Stack, Tag, Text } from '../../ui/kit';
import { RowsSkeleton } from '../../ui/Skeleton';
import { toast } from '../../ui/toast';
import { call, joined } from '../call-state';
import { lastLine } from '../chat-lib';
import { INK } from '../ink';
import { useMarks } from '../marks';
import { openReport } from '../Report';
import { arrumar, aVista, type Parte } from './canais';
import './canais.css';

const s = stylex.create({
  item: { display: 'flex', alignItems: 'center', gap: 8, flexGrow: 1, minWidth: 0, minHeight: 44, width: '100%', paddingInline: 10, borderRadius: 12, fontWeight: 600, fontSize: 16, textAlign: 'left', color: c.second, backgroundColor: { default: 'transparent', ':hover': c.hover }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 }, on: { backgroundColor: c.soft, color: c.ink }, fresh: { fontWeight: 700, color: c.ink }, n: { marginLeft: 'auto', minWidth: 20, height: 20, paddingInline: 6, borderRadius: 12, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '20px', textAlign: 'center' },
});
const ICON = { canal: Hash, difusao: Megaphone, voz: AudioLines } as const, boss = (g: Group) => g.role === 'dono' || g.role === 'admin';
const Ligados = lazy(() => import('./Ligados'));
const offline = () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'));
const edit = (go: (m: typeof import('./CanalForm')) => void) => void import('./CanalForm').then(go, offline);
/** Entra logo na sala, em pequeno: continua-se a ler enquanto se fala. Se já lá estou, abre em grande. */
const enterVoice = (ch: Chat) => { const at = joined.get(); if (at && at.id === ch.room) joined.set({ ...at, small: false }); else call({ kind: 'voz', chat: ch.id, small: true }); };

/** Quem está na sala de voz. Estando lá também, um toque numa pessoa muda o volume dela só para mim. */
function Talking({ ch }: { ch: Chat }) {
  const me = useMe(), here = joined.use()?.id === ch.room && !!ch.room; if (!ch.inRoom?.length) return null;
  return <ul className="c-falam" style={INK} aria-label={t('A falar em {name}', { name: ch.name })}>{ch.inRoom.map((p) => { const inner = <><Avatar who={p} size={24} /><span>{p.id === me.id ? t('Tu') : firstName(p.name)}</span></>; return <li key={p.id}>{here && p.id !== me.id ? <button type="button" aria-label={t('Volume de {name}', { name: p.name })} onClick={() => void import('../chamada/Volume').then((m) => m.openVolumes([p]), offline)}>{inner}</button> : <Go to={`/perfil/${p.handle}`}>{inner}</Go>}</li>; })}</ul>;
}
/** Uma categoria, que cada pessoa abre e fecha a seu gosto. */
function Section({ g, part, at, children }: { g: Group; part: Parte; at: string | undefined; children: (ch: Chat) => ReactNode }) {
  const [open, setOpen] = useHabit<'sim' | 'nao'>(`canais:${g.id}:${part.id}`, 'sim', ['sim', 'nao']), on = open === 'sim', title = part.name ?? (part.voice ? t('Salas de voz') : t('Conversas')), name = useDo('nameSection');
  const rename = async () => { const to = await ask({ title: t('Mudar o nome da categoria'), field: { label: t('Nome'), value: part.name!, min: 1, max: 24 }, yes: t('Guardar') }); if (to) name.mutate({ group: g.id, from: part.name!, to }); };
  return <section aria-label={title}><div className="c-titulo" style={INK}><button type="button" aria-expanded={on} onClick={() => setOpen(on ? 'nao' : 'sim')}><Icon as={ChevronDown} size={16} />{title}</button>{boss(g) && <Menu label={t('Opções da categoria {name}', { name: title })} size={16} items={[{ label: t('Novo canal aqui'), icon: Plus, run: () => edit((m) => m.openChannelForm(g, { section: part.name, voice: part.voice })) }, !!part.name && { label: t('Mudar o nome'), icon: Pencil, run: () => void rename() }, !!part.name && { label: t('Desfazer a categoria'), note: t('Os canais ficam, soltos na lista'), icon: FolderMinus, run: () => name.mutate({ group: g.id, from: part.name! }) }]} />}</div>{part.list.filter((ch) => on || aVista(ch, at)).map(children)}</section>;
}
/** `wide`: no separador, cada canal mostra também o que lá se disse por último. */
export function ChannelList({ g, at, wide }: { g: Group; at?: string | undefined; wide?: boolean }) {
  const { data, error, refetch, isFetching } = useGet('getChannels', { group: g.id }), del = useDo('deleteChannel', { also: ['groups'] }), mute = useDo('setChat'), read = useDo('readChannels'), news = data?.some((ch) => ch.unread > 0), here = joined.use();
  const star = useMarks('canal'), parts = arrumar(data ?? [], (k) => star.has(k)), titled = parts.length > 1 || !!parts[0]?.name;
  const seen = !error && news && <Button small variant="text" icon={CheckCheck} onClick={() => read.mutate({ group: g.id })}>{t('Marcar tudo como lido')}</Button>;
  const row = (ch: Chat) => {
    const As = ICON[ch.kind as 'canal'] ?? Hash, inside = !!ch.room && here?.id === ch.room, marks = <>{ch.reserved && <><Icon as={Lock} size={14} /><Sr>{t('Canal reservado')}</Sr></>}{star.has(ch.id) && <Icon as={Star} size={14} filled />}{ch.muted && <Icon as={BellOff} size={14} />}</>, unread = ch.unread > 0 && <span {...stylex.props(s.n)}>{ch.mentioned ? '@' : ch.unread}</span>;
    const inner = wide ? <span className="x-canal" style={INK} data-nova={ch.unread > 0 || undefined}><i><Icon as={As} size={22} /></i><span><b>{ch.name}{marks}</b><small>{ch.kind === 'voz' ? inside ? t('Estás aqui') : ch.room ? t('Há gente a falar. Entra.') : t('Sala de voz, sempre aberta') : ch.last ? `${lastLine(ch)}, ${ago(ch.last.at).replaceAll(' ', '\u00a0')}` : ch.about || t('Ainda não há mensagens')}</small></span>{unread}</span> : <><Icon as={As} size={18} /><span className="c-nome">{ch.name}</span>{marks}{ch.kind === 'voz' && (inside ? <Tag blue>{t('estás aqui')}</Tag> : ch.room && !ch.inRoom?.length && <Tag blue>{t('com gente')}</Tag>)}{unread}</>;
    return <div key={ch.id}><Line gap={0}>{ch.kind === 'voz' ? <button type="button" data-dica={ch.about} onClick={() => enterVoice(ch)} {...stylex.props(s.item, inside && s.on)}>{inner}</button> : <Go to={`/grupos/${g.id}/canais/${ch.id}`} data-dica={ch.about} aria-current={at === ch.id ? 'page' : undefined} style={[s.item, at === ch.id && s.on, ch.unread > 0 && s.fresh]}>{inner}</Go>}{g.joined && <Menu label={t('Opções de {name}', { name: ch.name })} size={16} items={[{ label: star.has(ch.id) ? t('Tirar dos favoritos') : t('Pôr nos favoritos'), icon: Star, on: star.has(ch.id), run: () => star.set(ch.id, !star.has(ch.id)) }, ch.kind !== 'voz' && { label: t('Copiar ligação'), icon: Copy, run: () => { const u = absolute(`/grupos/${g.id}/canais/${ch.id}`); void copy(u).then((ok) => toast(ok ? ch.reserved ? t('Ligação copiada. Só abre a quem foi escolhido para este canal.') : t('Ligação copiada. Só abre a quem é da comunidade.') : u)); } }, ch.kind !== 'voz' && { label: ch.muted ? t('Voltar a avisar') : t('Silenciar'), ...(ch.about && { note: ch.about }), icon: ch.muted ? Bell : BellOff, run: () => mute.mutate({ id: ch.id, muted: ch.muted ? -1 : 0 }) }, boss(g) && { label: t('Editar'), icon: Pencil, run: () => edit((m) => m.openChannelForm(g, { old: ch })) }, boss(g) && { label: t('Apagar canal'), icon: Trash2, danger: true, run: async () => { if (await ask({ title: t('Apagar o canal {name}?', { name: ch.name }), text: t('As mensagens perdem-se, para toda a gente.'), yes: t('Apagar'), danger: true })) del.mutate({ id: ch.id }); } }, !boss(g) && { label: t('Denunciar canal'), icon: Flag, danger: true, run: () => openReport('canal', ch.id) }]} />}</Line>{ch.kind === 'voz' && <Talking ch={ch} />}</div>;
  };
  return <div className="c-lista" data-em-chamada={!!here || undefined}>{wide ? <Heading action={seen}>{t('Canais')}</Heading> : seen}{error ? <Stack gap={8}><Text kind="muted"><span role="alert">{t('Não foi possível carregar os canais.')} {error.message}</span></Text><Button small onClick={() => void refetch()} disabled={isFetching}>{t('Tentar outra vez')}</Button></Stack> : !data ? <RowsSkeleton /> : !data.length ? <Text kind="muted"><span role="status">{t('Ainda não há canais')}</span></Text> : titled ? parts.map((p) => <Section key={p.id} g={g} part={p} at={at}>{row}</Section>) : parts[0]!.list.map(row)}{boss(g) && <Button small variant="text" icon={Plus} onClick={() => edit((m) => m.openChannelForm(g))}>{t('Novo canal')}</Button>}{boss(g) && !error && data && data.length > 1 && <Button small variant="text" icon={ArrowUpDown} onClick={() => edit((m) => m.openChannelOrder(g, parts.flatMap((p) => p.list)))}>{t('Ordenar')}</Button>}{g.joined && <Suspense fallback={null}><Ligados g={g} /></Suspense>}</div>;
}
