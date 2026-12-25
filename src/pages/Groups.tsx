import { useView } from '../lib/view';
import { CircleDashed, Compass, ImagePlus, Plus, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { Group } from '../../core/types';
import type { In } from '../api/backend';
import { useDo, useGet } from '../api/queries';
import { Running } from '../features/Challenges';
import { Aside } from '../features/people';
import { pickPeople } from '../features/pick';
import { Columns, Failed } from '../features/PostList';
import { Club, Clubs } from '../features/rows';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { fold } from '../lib/util';
import { Area, Avatar, Button, Card, Empty, Field, Heading, Swatches } from '../ui/controls';
import { floorOf } from '../ui/floor';
import { FloorPicker } from '../features/FloorPicker';
import { Dialog } from '../ui/Dialog';
import { Line, Pad, SearchField, Select, Stack, Switch, Text, Words, Wrong } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';

export const openGroupForm = (g?: Group, done?: (id: string) => void, name = '') => show((close) => <GroupForm g={g} name={name} done={done} onClose={close} />);
function GroupForm({ g, name, done, onClose }: { name: string; g?: Group | undefined; done?: ((id: string) => void) | undefined; onClose: () => void }) {
  const [f, setF] = useState<In<'createGroup'>>({ name: g?.name ?? name, about: g?.about ?? '', topic: g?.topic ?? '', privacy: g?.privacy ?? 'publico', rules: g?.rules ?? [], askJoin: g?.askJoin ?? false, askPost: g?.askPost ?? false, welcome: g?.welcome ?? '', tone: g?.tone ?? 0, floor: g ? floorOf(g) : 3, ...(g?.photo && { photo: g.photo }), ...(g?.cover && { cover: g.cover }) }), [error, setError] = useState(''), [busy, setBusy] = useState(false), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const make = useDo('createGroup', { quiet: true, done: (r) => { onClose(); done?.(r.id); } }), save = useDo('updateGroup', { quiet: true, also: ['posts', 'chats'], ok: t('Guardado.'), done: onClose }), bad = { onError: (e: Error) => setError(t(e.message)) };
  const up = async (k: 'photo' | 'cover') => { const [x] = await pick('image/*'); if (!x) return; setBusy(true); try { set({ [k]: (await send(x, { max: k === 'photo' ? 512 : 1800 })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return <Dialog title={g ? t('Editar comunidade') : t('Nova comunidade')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="grupo" variant="primary" disabled={busy || make.isPending || save.isPending}>{g ? t('Guardar') : t('Criar')}</Button></>}><form id="grupo" onSubmit={(e: FormEvent) => { e.preventDefault(); setError(''); if (g) save.mutate({ id: g.id, ...f }, bad); else make.mutate(f, bad); }}><Stack gap={18}>
    <Line gap={12} wrap><Avatar who={{ name: f.name || '?', tone: f.tone, ...(f.photo && { photo: f.photo }) }} size={64} square /><Button small icon={ImagePlus} disabled={busy} onClick={() => void up('photo')}>{t('Fotografia')}</Button><Button small icon={ImagePlus} disabled={busy} onClick={() => void up('cover')}>{f.cover ? t('Trocar capa') : t('Juntar capa')}</Button></Line>{(!f.photo || !f.cover) && <Swatches label={t('Cor')} soft value={f.tone} onChange={(tone) => set({ tone })} />}{!f.cover && <FloorPicker value={f.floor ?? 0} tone={f.tone} say={f.about || f.name || t('O vosso chão')} onChange={(n) => set({ floor: n })} />}
    <Field label={t('Nome')} required minLength={3} maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Area label={t('Sobre o que é')} maxLength={500} value={f.about} onChange={(e) => set({ about: e.target.value })} /><Field label={t('Tema')} maxLength={30} value={f.topic} onChange={(e) => set({ topic: e.target.value })} />
    <Select label={t('Privacidade')} value={f.privacy} onChange={(privacy) => set({ privacy, ...(privacy !== 'publico' && { askJoin: true }) })} hint={{ publico: t('Toda a gente encontra e lê.'), privado: t('Toda a gente encontra, só membros leem.'), secreto: t('Só quem é convidado sabe que existe.') }[f.privacy]} options={[['publico', t('Pública')], ['privado', t('Privada')], ['secreto', t('Secreta')]]} />
    <Switch label={t('Aprovar quem entra')} checked={f.askJoin || f.privacy !== 'publico'} disabled={f.privacy !== 'publico'} onChange={(askJoin) => set({ askJoin })} /><Switch label={t('Aprovar publicações dos membros')} checked={f.askPost} onChange={(askPost) => set({ askPost })} /><Words label={t('Regras')} hint={t('Uma de cada vez. Carrega em Enter para juntar.')} value={f.rules} max={12} length={200} onChange={(rules) => set({ rules })} /><Area label={t('Boas-vindas')} hint={t('Quem entra lê isto antes de tudo o resto.')} maxLength={300} value={f.welcome ?? ''} onChange={(e) => set({ welcome: e.target.value })} /><Wrong>{error}</Wrong>
  </Stack></form></Dialog>;
}
/** Espaços só de alguns amigos. Ninguém de fora sabe que existem. */
function Circles({ list, make }: { list: Group[] | undefined; make: () => void }) {
  return <Card><Pad><Heading action={!!list?.length && <Button small icon={Plus} onClick={make}>{t('Novo círculo')}</Button>}>{t('Círculos')}</Heading><Text kind="muted">{t('Só para a tua gente mais chegada. Ninguém de fora os vê e só quem os cria convida.')}</Text></Pad>{!list ? <RowsSkeleton /> : list.length ? <Clubs>{list.map((g) => <Club key={g.id} group={g} />)}</Clubs> : <Empty icon={CircleDashed} title={t('Ainda sem círculos')} action={<Button variant="primary" icon={Plus} onClick={make}>{t('Novo círculo')}</Button>}>{t('A família, os do café, a turma de sempre: um sítio só vosso para falar e guardar fotografias.')}</Empty>}</Card>;
}
function CircleForm({ onClose, save }: { onClose: () => void; save: (name: string, people: string[]) => void }) {
  const [name, setName] = useState('');
  return <Dialog title={t('Novo círculo')} onClose={onClose} foot={<Button type="submit" form="circulo" variant="primary" disabled={name.trim().length < 3}>{t('Escolher amigos')}</Button>}><form id="circulo" onSubmit={(e) => { e.preventDefault(); onClose(); pickPeople({ title: name.trim(), yes: t('Criar círculo'), max: 40, hint: t('Cada um recebe um convite e só entra se quiser.'), onDone: (ids) => save(name.trim(), ids) }); }}><Field label={t('Nome do círculo')} required minLength={3} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></form></Dialog>;
}
export default function Groups() {
  const { data, error } = useGet('getGroups'), [asked, setTab] = useView<'' | 'minhas' | 'circulos' | 'descobrir'>('ver', '', ['minhas', 'circulos', 'descobrir']), tab = asked || undefined, [q, setQ] = useState(''), navigate = useNavigate(), all = data?.filter((g) => g.joined || g.state === 'convidado') ?? [], mine = all.filter((g) => !g.circle), circles = all.filter((g) => g.circle), circle = useDo('createCircle', { done: (r) => void navigate(`/grupos/${r.id}`) }), newCircle = () => show((close) => <CircleForm onClose={close} save={(name, people) => circle.mutate({ name, people })} />), at = tab ?? (data && !mine.length ? (circles.length ? 'circulos' : 'descobrir') : 'minhas'), fits = (g: Group) => fold(`${g.name} ${g.about} ${g.topic}`).includes(fold(q)), rest = data?.filter((g) => !g.joined && !g.circle) ?? [], other = q ? (at === 'minhas' ? rest.filter((g) => g.state !== 'convidado') : mine).filter(fits).length : 0, make = (name?: string) => openGroupForm(undefined, (id) => void navigate(`/grupos/${id}`), name), list = (at === 'minhas' ? mine : rest).filter(fits).sort((a, b) => (at === 'minhas' ? Number(b.state === 'convidado') - Number(a.state === 'convidado') || Number(!!b.fresh) - Number(!!a.fresh) : b.friends.length - a.friends.length));
  return <Page title={t('Comunidades')} sub={t('Pessoas à volta do mesmo assunto')} actions={<Button variant="primary" icon={Plus} onClick={() => make()}>{t('Criar')}</Button>} tabs={[{ id: 'minhas', label: t('As minhas'), icon: UsersRound }, { id: 'circulos', label: t('Círculos'), icon: CircleDashed, count: circles.filter((g) => g.state === 'convidado').length }, { id: 'descobrir', label: t('Descobrir'), icon: Compass }]} tab={at} onTab={setTab}><Columns side={<Aside without="grupos" />}>{error ? <Failed error={error} /> : at === 'circulos' ? <Circles list={data && circles} make={newCircle} /> : <><Card><Pad><SearchField label={t('Procurar comunidades')} value={q} onChange={setQ} /></Pad>{!data ? <RowsSkeleton /> : list.length ? <Clubs>{list.map((g) => <Club key={g.id} group={g} />)}</Clubs> : <Empty icon={UsersRound} title={q ? t('Nenhuma com esse nome') : at === 'minhas' ? t('Ainda não estás em nenhuma') : t('Já conheces todas')} action={other ? <Button onClick={() => setTab(at === 'minhas' ? 'descobrir' : 'minhas')}>{at === 'minhas' ? t('Ver {n} em Descobrir', { n: other }) : t('Ver {n} nas tuas', { n: other })}</Button> : q ? <Button icon={Plus} onClick={() => make(q.trim())}>{t('Criar “{name}”', { name: q.trim() })}</Button> : at === 'minhas' ? <Button onClick={() => setTab('descobrir')}>{t('Descobrir')}</Button> : <Button icon={Plus} onClick={() => make()}>{t('Criar')}</Button>} />}</Card>{at === 'descobrir' && !q && <Running />}</>}</Columns></Page>;
}
