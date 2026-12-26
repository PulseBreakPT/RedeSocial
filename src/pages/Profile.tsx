import { DeadEnd } from '../features/society';
import { Bond, FaceRail } from '../features/social';
import { Nook } from '../features/Nook';
import * as stylex from '@stylexjs/stylex';
import { Grid3x3, Rows3, UserRoundSearch,
  Archive, ArrowUpDown, CircleDashed, Camera, AtSign, Award, Flower2, HeartHandshake, History, Lock, BadgeCheck, Ban, Bell, BellOff, Bookmark, Briefcase, Cake, CalendarDays, ChevronRight, Clock, Crown, Eye, EyeOff, ListChecks, FilePenLine, Flag, Hand, Heart, ImagePlus, Images, Luggage, LayoutGrid, Link2, MapPin, MessageCircle, Pencil, Plus, QrCode, Share2, ShieldBan, Star, UserMinus, UserRoundX, UsersRound, Video, X,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { Me, Profile as Who, Story } from '../../core/types';
import type { In } from '../api/backend';
import { useDo, useGet, useGetIf, useMe } from '../api/queries';
import { dateName, Wall } from '../features/birthdays';
import { CityField } from '../features/CityField';
import { ComposerInvite } from '../features/Composer';
import { FollowButton, FriendButton, PersonRow, SideCard, useOpenChat, useWave, waves, With } from '../features/people';
import { between } from '../features/gather';
import { openAlbum } from '../features/Albums';
import { useMarks } from '../features/marks';
import { MyTrip } from '../features/Trip';
import { Verified } from '../features/PostCard';
import { Columns, Posts } from '../features/PostList';
import { openNote, Say } from '../features/Notes';
import { openReport } from '../features/Report';
import { openShareLink } from '../features/ShareDialog';
import { openHighlight, openHighlights, openStoriesOf } from '../features/Stories';
import { Kin } from '../features/Kin';
import { Mosaic } from '../features/Mosaic';
import { useHabit } from '../lib/view';
import { InMemory } from '../features/InMemory';
import { t } from '../lib/i18n';
import { locale } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { absolute, ago, count, firstName, fold, plural } from '../lib/util';
import { openKeepAway, until } from '../features/care-extras';
import { Hooks, HooksEditor, Looking, openIntroduce, openLook, Tidy } from '../features/people-extras';
import { halo } from '../features/story/Cover';
import { pickFace } from '../features/FaceCrop';
import { Cover, Opening, Page, tight } from '../layout/Page';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Area, Avatar, Button, Card, Empty, Field, Go, GoButton, hideOnPhone, Icon, IconButton, PAPERS, Swatches } from '../ui/controls';
import { floor, floorOf } from '../ui/floor';
import { FloorPicker } from '../features/FloorPicker';
import { Dialog } from '../ui/Dialog';
import { Filters } from '../ui/Filters';
import { Line, Menu, Pad, Row, SearchField, Select, Stack, Tag, Text, Wrong, Chips } from '../ui/kit';
import { openPhotos, Photo } from '../ui/media';
import { show } from '../ui/modal';
import { Qr } from '../ui/Qr';
import { Rich } from '../ui/Rich';
import { PostSkeleton } from '../ui/Skeleton';
import { tiltRail } from '../ui/gesture';
import { toast } from '../ui/toast';

const s = stylex.create({
  // O mesmo aro da faixa de histórias: azul por ver, dourado de amigos chegados, cinzento já visto.
  ring: { position: 'relative', display: 'block', padding: 7, borderRadius: '50%', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 2, '::before': { content: '""', position: 'absolute', inset: 0, borderRadius: '50%', backgroundImage: 'var(--aro)', maskImage: 'radial-gradient(closest-side, transparent calc(100% - 4.5px), #000 calc(100% - 4px))' } },
  face: { display: 'block', borderRadius: '50%', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 2 }, snap: { position: 'absolute', right: 0, bottom: 0, width: 40, height: 40, minHeight: 40, borderRadius: '50%', color: '#ffffff', backgroundColor: { default: c.solid, ':hover': c.solid }, boxShadow: `0 0 0 4px ${c.deck}` },
  who: { display: { default: 'inline-flex', [bp.phone]: 'flex' }, flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', marginRight: 16, verticalAlign: 'middle' }, tag: { paddingBlock: 2, paddingInline: 8, borderRadius: 99, backgroundColor: c.deck3, color: c.ink, fontSize: 12, fontWeight: 600 }, row: { display: 'inline-flex', verticalAlign: 'middle', flexWrap: 'wrap', alignItems: 'center', gap: '2px 12px', marginTop: { default: 0, [bp.phone]: 4 }, color: c.second }, common: { marginTop: 6, minHeight: 28, textAlign: 'left', color: { default: c.second, ':hover': c.ink }, borderRadius: 8, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 2 }, more: { color: c.link, fontWeight: 600 },
  mine: { color: c.muted, fontSize: 14, paddingInline: { default: 24, [bp.phone]: 16 }, paddingTop: 14 },
  counts: { display: 'flex', flexWrap: 'wrap', gap: { default: '8px 32px', [bp.phone]: '8px clamp(8px, 11vw - 27px, 24px)' }, marginTop: { default: 14, [bp.phone]: 0 } }, n: { display: 'block', fontSize: 20, fontWeight: 700, lineHeight: 1.1, letterSpacing: '-.03em', color: c.ink }, countLink: { color: { default: 'inherit', ':hover': c.ink }, textAlign: 'left', fontSize: { default: 14, [bp.phone]: 13 }, borderRadius: 6, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 4 },
  facts: { display: 'grid', gap: 12, color: c.second, fontSize: 16 }, fact: { display: 'flex', alignItems: 'center', gap: 12 }, link: { color: c.link, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' } }, live: { color: c.live, fontWeight: 600 }, here: { width: 10, height: 10, marginInline: 5, borderRadius: '50%', backgroundColor: c.live },
  highlights: { display: 'flex', gap: 16, overflowX: 'auto', paddingBlock: 16, paddingInline: { default: 24, [bp.phone]: 16 }, scrollbarWidth: 'none' }, high: { flexShrink: 0, display: 'grid', justifyItems: 'center', gap: 8, width: 78, fontSize: 13, fontWeight: 600, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, halo: { display: 'block', padding: 3, borderRadius: '50%', boxShadow: `inset 0 0 0 2px ${c.edge}` }, full: { width: 64, height: 64, fontSize: 31, boxShadow: 'none', color: '#ffffff' }, disc: { width: 70, height: 70, display: 'grid', placeItems: 'center', borderRadius: '50%', overflow: 'hidden', backgroundColor: c.paper, boxShadow: `inset 0 0 0 1px ${c.edge}`, color: c.second }, highName: { maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  form: { display: 'grid', gap: 16 }, edit: { height: 110, borderRadius: 12, overflow: 'hidden', backgroundColor: c.inset, display: 'grid', placeItems: 'center' }, grow: { flexGrow: 1 },
});
const VIEW = { '--c-calma': c.muted, '--c-fundo': c.soft, '--c-viva': c.link } as CSSProperties;
type Tab = 'tudo' | 'multimedia' | 'videos' | 'marcado' | 'arquivo' | 'rascunhos' | 'agendadas' | 'marcas';
type Sort = '' | 'publicacao' | 'antigas' | 'populares';
const FIELD: Record<string, string> = { name: 'Nome', handle: 'Nome de utilizador', bio: 'Sobre ti', work: 'Trabalho', city: 'Cidade', pronouns: 'Pronomes', photo: 'Fotografia', cover: 'Capa' };
/** O que mudei no perfil, e o que lá estava antes. Só o próprio vê. */
function Changes({ onClose }: { onClose: () => void }) { const { data, error } = useGet('getMyChanges'); return <Dialog title={t('O que foste mudando no perfil')} onClose={onClose}><Stack><Text kind="muted">{t('Só tu vês esta lista.')}</Text>{error ? <Text>{error.message}</Text> : data && !data.length ? <Text>{t('Ainda está tudo como no primeiro dia.')}</Text> : <ul>{data?.map((k, i) => <Row key={i} flat title={t(FIELD[k.what] ?? k.what)} sub={`${ago(k.at)}${k.what === 'photo' || k.what === 'cover' ? '' : ` · ${k.was ? t('antes: {v}', { v: k.was }) : t('antes não tinha nada')}`}`} />)}</ul>}</Stack></Dialog>; }
export const openChanges = () => show((close) => <Changes onClose={close} />);
const badge = { fundador: Crown, ritmo: CalendarDays, cem: Heart } as Record<string, typeof Award>;

export function openQr(url: string, title: string) { show((close) => <Dialog title={title} onClose={close} foot={<Button icon={Share2} onClick={() => { close(); openShareLink(url, title); }}>{t('Partilhar')}</Button>}><Stack><div style={{ display: 'grid', justifyItems: 'center', gap: 16 }}><Qr text={url} label={t('Código QR de {name}', { name: title })} /><Text kind="muted">{t('Mostra-o a quem está ao pé de ti: basta apontar a câmara do telemóvel.')}</Text></div></Stack></Dialog>); }

export function EditProfile({ me, onClose }: { me: Me; onClose: () => void }) {
  const [f, setF] = useState<In<'updateProfile'>>({ name: me.name, handle: me.handle, bio: me.bio, work: me.work ?? '', city: me.city ?? '', pronouns: me.pronouns ?? '', links: me.links, hooks: me.hooks, photo: me.photo ?? '', cover: me.cover ?? '', tone: me.tone, floor: floorOf(me) }), [error, setError] = useState(''), [busy, setBusy] = useState(false), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), links = f.links ?? [];
  const save = useDo('updateProfile', { quiet: true, ok: t('O teu perfil já está como querias.'), also: ['people', 'posts', 'reels', 'chats'], done: onClose }), up = async (k: 'photo' | 'cover', max: number) => { const file = k === 'photo' ? await pickFace() : (await pick('image/*'))[0]; if (!file) return; setBusy(true); try { set({ [k]: (await send(file, { max })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return (
    <Dialog title={t('Editar perfil')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="perfil" variant="yes" disabled={busy || save.isPending}>{t('Guardar')}</Button></>}>
      <form id="perfil" onSubmit={(e: FormEvent) => { e.preventDefault(); setError(''); save.mutate({ ...f, hooks: (f.hooks ?? []).filter((h) => h.a.trim()), links: links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim(), url: /^https?:/.test(l.url) ? l.url : `https://${l.url}` })) }, { onError: (x) => setError(x.message) }); }} {...stylex.props(s.form)}>
        {f.cover ? <div {...stylex.props(s.edit)}><Photo id={f.cover} /></div> : <FloorPicker value={f.floor ?? 0} tone={f.tone ?? 0} say={f.bio || t('O teu chão')} onChange={(n) => set({ floor: n })} />}
        <Line gap={8} wrap><Button small icon={Images} disabled={busy} onClick={() => void up('cover', 1800)}>{f.cover ? t('Trocar capa') : t('Juntar capa')}</Button>{f.cover && <Button small variant="danger" onClick={() => set({ cover: '' })}>{t('Tirar capa')}</Button>}</Line>
        <Line gap={12} wrap><Avatar who={{ name: f.name ?? '', tone: f.tone ?? 0, ...(f.photo && { photo: f.photo }) }} size={64} /><Button icon={ImagePlus} disabled={busy} onClick={() => void up('photo', 640)}>{f.photo ? t('Trocar fotografia') : t('Juntar fotografia')}</Button>{f.photo && <Button variant="danger" onClick={() => set({ photo: '' })}>{t('Tirar')}</Button>}</Line>
        {(!f.photo || !f.cover) && <Swatches label={t('A tua cor')} soft value={f.tone ?? 0} onChange={(tone) => set({ tone })} />}
        <Field label={t('Nome')} required maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <Field label={t('Nome de utilizador')} required maxLength={20} pattern="[a-z0-9_.]{3,20}" hint={absolute(`/perfil/${f.handle}`)} value={f.handle} onChange={(e) => set({ handle: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '') })} />
        <Area label={t('Sobre ti')} maxLength={200} value={f.bio} onChange={(e) => set({ bio: e.target.value })} />
        <Field label={t('Pronomes')} maxLength={30} placeholder={t('ela, ele, elu…')} value={f.pronouns} onChange={(e) => set({ pronouns: e.target.value })} /><Field label={t('Trabalho')} maxLength={60} value={f.work} onChange={(e) => set({ work: e.target.value })} /><CityField label={t('Cidade')} value={f.city ?? ''} onChange={(city) => set({ city })} />
        {links.map((l, i) => <Line key={i} gap={8} end><Field label={t('Nome da ligação')} maxLength={40} value={l.label} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} /><Field label={t('Endereço')} maxLength={300} value={l.url} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} /><IconButton label={t('Tirar ligação')} icon={X} onClick={() => set({ links: links.filter((_, k) => k !== i) })} /></Line>)}
        {links.length < 5 && <Button small variant="text" icon={Plus} onClick={() => set({ links: [...links, { label: '', url: '' }] })}>{t('Juntar ligação')}</Button>}
        <HooksEditor value={f.hooks ?? []} onChange={(hooks) => set({ hooks })} />
        <Wrong>{error && t(error)}</Wrong>
      </form>
    </Dialog>
  );
}
function Links({ who, what: first, title, onClose }: { who: Who; what: In<'getLinks'>['what']; title: string; onClose: () => void }) { const [what, setWhat] = useState(first), me = useMe(), n = who.counts, ways = ([['amigos', t('Amigos'), n.friends], ['seguidores', t('Seguidores'), n.followers], ['segue', t('A seguir'), n.following], ['comum', t('Em comum'), who.id === me.id ? 0 : who.mutual ?? 0]] as [typeof first, string, number | null][]).filter(([k, , c]) => k === first || c), { data, error } = useGet('getLinks', { who: who.id, what }), [q, setQ] = useState(''), drop = useDo('removeFollower', { ok: t('Já não te segue.') }), list = data?.filter((p) => fold(`${p.name} ${p.handle}`).includes(fold(q))); return <Dialog title={ways.length > 1 ? firstName(who.name) : title} onClose={onClose}>{ways.length > 1 && <div style={{ paddingBottom: 16 }}><Chips row label={t('Ver')} value={what} onChange={(k) => { setWhat(k); setQ(''); }} options={ways.map(([k, name, c]) => [k, c ? `${name} · ${count(c)}` : name] as const)} /></div>}{error ? <Text>{error.message}</Text> : !data?.length ? <Text>{data ? t('Para já, ninguém.') : ''}</Text> : <Stack>{data.length > 7 && <SearchField label={t('Procurar pessoas')} value={q} onChange={setQ} />}<ul>{list!.map((p) => (who.id === me.id && what === 'seguidores' && p.friendship !== 'amigo' ? <PersonRow key={p.id} who={p}><FriendButton who={p} small /><Button variant="danger" small onClick={() => drop.mutate({ who: p.id })}>{t('Tirar')}</Button></PersonRow> : <PersonRow key={p.id} who={p} />))}</ul></Stack>}</Dialog>; }

export default function Profile() {
  const handle = useParams().id!, [params, setParams] = useSearchParams(), me = useMe(), by = handle === me.handle ? params.get('como') ?? '' : '', { data: friends } = useGetIf(by && by !== 'publico', 'getPeople'), { data: who, error } = useGet('getProfile', { who: handle, ...(by && { by }) }), { data: reels } = useGetIf(who?.hasStory, 'getReels', { who: who?.id ?? '' }), { data: common } = useGetIf(who && who.id !== me.id && who.mutual, 'getLinks', { who: who?.id ?? '', what: 'comum' }), reface = useDo('updateProfile', { quiet: true, ok: t('Ficaste bem na fotografia.'), also: ['people', 'posts', 'reels', 'chats'] }), chat = useOpenChat(), wave = useWave(), navigate = useNavigate(), link = useDo('setLink', { also: ['posts', 'reels', 'me'] }), block = useDo('block', { also: ['posts', 'chats', 'reels', 'notices'] }), drop = useDo('removeFollower', { ok: t('Já não te segue.') }), verify = useDo('verify'), remember = useDo('askMemorial', { done: () => toast(t('Pedido enviado. Respondemos assim que pudermos.'), { to: '/definicoes/confianca' }) });
  // Ao adicionar ou seguir, abre-se quem lhe é próximo; também se abre à mão, e fica fechado se se fechar.
  const bond = who ? `${who.friendship}${who.following}` : '', was = useRef<[string, string]>(undefined), [kin, setKin] = useState(''), [wall, setWall] = useHabit<'lista' | 'grelha'>('perfil-vista', 'lista', ['lista', 'grelha']);
  useEffect(() => { if (!who || by) return; const old = was.current; was.current = [who.id, bond]; if (old?.[0] === who.id && old[1] !== bond && ((who.friendship === 'enviado' && !old[1].startsWith('enviado')) || (who.following && old[1].endsWith('false')))) setKin(who.id); }, [who, by, bond]);
  const kept = useMarks('pessoa'), [q, setQ] = useState(''), [sort, setSort] = useState<Sort>(''), shared = params.get('destaque'), story = params.get('historia'), known = who?.id;
  // Uma ligação para um destaque ou para uma história abre-o por cima do perfil. Se já não puder ser visto, diz-se.
  useEffect(() => { if (!known || !(shared || story)) return; setParams({}, { replace: true }); if (shared) openHighlight(shared); else openStoriesOf(known); }, [known, shared, story]);
  if (error) return <DeadEnd page={t('Perfil')} icon={UserRoundX} title={t('Não encontrámos este perfil')} action={<GoButton to={`/pesquisa?q=${encodeURIComponent(handle)}&ver=pessoas`}>{t('Procurar “{q}”', { q: handle })}</GoButton>}>{t(error.message)}</DeadEnd>;
  if (!who) return <Opening title={`@${handle}`}><PostSkeleton /></Opening>;
  const look = (k?: string) => { setParams(k ? { como: k } : {}, { replace: true }); scrollTo({ top: 0 }); }, mine = who.id === me.id && !by, name = firstName(who.name), url = absolute(`/perfil/${who.handle}`), tie = (kind: In<'setLink'>['kind'], on: boolean, ok: string) => () => link.mutate({ who: who.id, kind, on }, { onSuccess: () => toast(ok) });
  const list = (what: In<'getLinks'>['what'], one: string, many: string, n: number) => <button type="button" onClick={() => show((close) => <Links who={who} what={what} title={t(many).replace(/^./, (k) => k.toUpperCase())} onClose={close} />)} {...stylex.props(s.countLink)}><span data-conta {...stylex.props(s.n)}>{count(n)}</span> {t(n === 1 ? one : many)}</button>;
  // O que só o dono vê não fica ao lado do que é público: abre-se pelo cadeado e só então ganha separador.
  const own = [{ id: 'rascunhos' as const, label: t('Rascunhos'), icon: FilePenLine }, { id: 'agendadas' as const, label: t('Agendadas'), icon: Clock }, { id: 'arquivo' as const, label: t('Arquivo'), icon: Archive }, { id: 'marcas' as const, label: t('Marcações por aceitar'), icon: AtSign }];
  const tabs = [{ id: 'tudo' as const, label: t('Publicações'), icon: LayoutGrid }, { id: 'multimedia' as const, label: t('Fotografias e vídeos'), icon: Images }, { id: 'videos' as const, label: t('Vídeos'), icon: Video }, { id: 'marcado' as const, label: t('Marcado'), icon: AtSign }, ...(mine ? own.filter((k) => k.id === params.get('ver')) : [])];
  // O separador vive no endereço: dá para o partilhar, e voltar de uma fotografia cai onde se estava.
  const tab: Tab = tabs.find((k) => k.id === params.get('ver'))?.id ?? 'tudo', setTab = (v: Tab) => setParams({ ...(by && { como: by }), ...(v !== 'tudo' && { ver: v }) }, { replace: true, preventScrollReset: true });
  const snap = async () => { const file = await pickFace(); if (!file) return; try { reface.mutate({ photo: (await send(file, { max: 640 })).id }); } catch (e) { toast((e as Error).message); } }, about = () => openAbout(who, mine), photo = who.photo, cover = who.cover, front = cover && { label: t('Ver a capa'), icon: Images, run: () => openPhotos([{ id: cover, kind: 'foto' as const, alt: t('Capa de {name}', { name: who.name }) }]) }, asked = tab === 'tudo' && !who.hidden ? q.trim() : '';
  const pub = tab === 'tudo' || tab === 'multimedia' || tab === 'videos' || tab === 'marcado', numbers = who.hidden && !who.counts.friends && !who.counts.posts ? null : <span {...stylex.props(s.counts)}><span className="c-comp"><span {...stylex.props(s.countLink)}><span {...stylex.props(s.n)}>{count(who.counts.posts)}</span> {t(who.counts.posts === 1 ? 'publicação' : 'publicações')}</span></span>{list('amigos', 'amigo', 'amigos', who.counts.friends)}{who.counts.followers !== null && list('seguidores', 'seguidor', 'seguidores', who.counts.followers)}{who.counts.following !== null && list('segue', 'a seguir', 'a seguir', who.counts.following)}</span>;
  return (
    <Page title={who.name} beside={numbers && <span className="c-tel">{numbers}</span>} tint={who.tone} mini={<Avatar who={who} size={32} />} lead={<>{who.hasStory ? <button type="button" aria-label={t('Ver a história de {name}', { name: who.name })} onClick={() => openStoriesOf(who.id)} style={{ '--aro': reels?.[0] ? halo(reels[0].stories) : 'none' } as CSSProperties} {...stylex.props(s.ring)}><Avatar who={who} size={128} /></button> : photo ? <button type="button" aria-label={t('Ver a fotografia de {name}', { name: who.name })} onClick={() => openPhotos([{ id: photo, kind: 'foto', alt: t('Fotografia de {name}', { name: who.name }) }])} {...stylex.props(s.face)}><Avatar who={who} size={128} presence={!mine} /></button> : <Avatar who={who} size={128} presence={!mine} />}{mine && !by && <IconButton label={photo ? t('Trocar fotografia') : t('Juntar fotografia')} icon={Camera} size={19} style={s.snap} disabled={reface.isPending} onClick={() => void snap()} />}{(mine || who.note) && <Say big side text={who.note?.text} hint={t('Nota…')} label={who.note ? t('Nota de {name}: {text}', { name: who.name, text: who.note.text }) : t('Escrever uma nota')} open={() => openNote(who)} />}</>}
      sub={<><span {...stylex.props(s.who)}><span>@{who.handle}<Verified on={who.verified} />{who.pronouns && ` · ${who.pronouns}`}</span>{who.followsMe && !mine && <span {...stylex.props(s.tag)}>{t('segue-te')}</span>}</span>
        <button type="button" onClick={about} {...stylex.props(s.common, s.row)}>{who.work && <span {...stylex.props(narrow.bit)}><Icon as={Briefcase} size={16} />{who.work}</span>}{who.city && <span {...stylex.props(narrow.bit)}><Icon as={MapPin} size={16} />{who.city}</span>}<span {...stylex.props(narrow.bit, s.more)}>{mine && !who.work && !who.city ? t('Sobre ti') : t('Saber mais')}<Icon as={ChevronRight} size={16} /></span></button>
        {!mine && !!who.mutual && <button type="button" aria-label={plural(who.mutual, 'amigo em comum', 'amigos em comum')} onClick={() => show((close) => <Links who={who} what="comum" title={t('Em comum')} onClose={close} />)} {...stylex.props(s.common)}>{common?.length ? <With deck who={common.slice(0, 3)} of={who.mutual} say={t('em comum')} /> : plural(who.mutual, 'amigo em comum', 'amigos em comum')}</button>}<span className="c-comp">{numbers}</span></>}
      cover={<Cover photo={who.cover} say={who.bio} tone={who.tone} ground={floorOf(who)}>{mine && <button type="button" className="x-frase" onClick={() => show((close) => <EditProfile me={me} onClose={close} />)}>{t('Escreve a tua frase')}<Icon as={Pencil} size={18} /></button>}</Cover>}
      actions={by ? <Button icon={Eye} onClick={() => look()}>{t('Voltar ao meu perfil')}</Button> : who.memorial && !mine ? <><Button icon={Share2} onClick={() => openShareLink(url, who.name)}>{t('Partilhar')}</Button>{who.friendship === 'amigo' && <GoButton icon={HeartHandshake} to={`/nos/${who.handle}`}>{t('Nós os dois')}</GoButton>}</> : mine ? <><Button icon={Pencil} onClick={() => show((close) => <EditProfile me={me} onClose={close} />)}>{t('Editar perfil')}</Button><IconButton label={t('Ver como os outros veem')} icon={Eye} onClick={() => openLook(look)} /><IconButton label={t('Código QR')} icon={QrCode} onClick={() => openQr(url, who.name)} /></> : who.blocked ? <Button variant="yes" icon={UserRoundX} onClick={() => block.mutate({ who: who.id, on: false })}>{t('Desbloquear')}</Button> : (
        <>
          <FriendButton who={who} />{who.friendship !== 'amigo' && !who.hidden && <span {...stylex.props(who.friendship === 'recebido' && hideOnPhone)}><FollowButton who={who} /></span>}{who.canMessage && <Button variant={who.friendship === 'amigo' ? 'primary' : 'secondary'} icon={MessageCircle} {...(who.friendship !== 'amigo' && { 'aria-label': t('Mensagem'), style: tight })} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button>}{who.friendship === 'amigo' && <Button icon={Hand} style={hideOnPhone} onClick={() => wave(who)}>{t('Acenar')}</Button>}{who.friendship !== 'amigo' && !who.hidden && <IconButton label={t('Quem também podes conhecer')} icon={UserRoundSearch} style={hideOnPhone} aria-expanded={kin === who.id} onClick={() => setKin(kin === who.id ? '' : who.id)} />}
          <Menu label={t('Mais opções')} items={() => [
            ...(who.friendship === 'amigo' ? waves(who, wave) : []), who.friendship === 'amigo' && { label: t('Apresentar a outro amigo'), icon: UsersRound, run: () => openIntroduce(who) }, who.friendship === 'amigo' && { label: t('Nós os dois'), note: t('O que foram deixando um ao outro'), icon: HeartHandshake, to: `/nos/${who.handle}` }, who.friendship === 'amigo' && { label: t('Vídeos a dois'), note: t('Escolhidos pelo gosto dos dois'), icon: Video, to: `/videos?com=${who.id}` },
            { label: kept.has(who.id) ? t('Tirar dos perfis guardados') : t('Guardar perfil'), note: kept.has(who.id) ? undefined : t('Só tu sabes. Encontras em Amigos, Listas.'), icon: Bookmark, on: kept.has(who.id), run: () => kept.set(who.id, !kept.has(who.id), kept.has(who.id) ? t('Já saiu.') : t('Já está nos teus perfis guardados.')) }, front,
            { label: t('Partilhar perfil'), icon: Share2, run: () => openShareLink(url, who.name) }, { label: t('Código QR'), icon: QrCode, run: () => openQr(url, who.name) },
            who.friendship === 'amigo' && { label: who.close ? t('Tirar dos amigos próximos') : t('Juntar aos amigos próximos'), icon: Star, on: who.close, run: tie('proximo', !who.close, who.close ? t('Já não está nos próximos.') : t('Vê agora o que partilhas só com os próximos.')) },
            { label: who.favorite ? t('Tirar dos favoritos') : t('Pôr nos favoritos'), note: who.favorite ? undefined : t('Aparece primeiro no teu Início'), icon: Heart, on: who.favorite, run: tie('favorito', !who.favorite, t('Guardado.')) },
            { label: who.bell ? t('Não avisar quando publica') : t('Avisar quando publica'), icon: who.bell ? BellOff : Bell, run: tie('aviso', !who.bell, who.bell ? t('Combinado, já não te avisamos.') : t('Combinado, avisamos-te de cada publicação.')) },
            who.friendship === 'amigo' && { label: t('Conversa secreta'), note: t('Cifrada de ponta a ponta entre os dois aparelhos'), icon: ShieldBan, run: () => void chat(who.id, true) },
            { label: t('Afastar…'), note: who.muted ? who.mutedUntil ? t('Silenciado até {when}.', { when: until(who.mutedUntil) }) : t('Combinado, já não vês o que publica.') : who.restricted ? t('Feito. Não fica a saber.') : t('Silenciar ou restringir, por uns dias ou de vez'), icon: EyeOff, on: who.muted || who.restricted, run: () => openKeepAway(who, () => void navigate('/')) },
            who.followsMe && { label: t('Tirar dos meus seguidores'), icon: UserMinus, run: () => drop.mutate({ who: who.id }) }, me.role === 'admin' && { label: who.verified ? t('Tirar o selo') : t('Dar o selo de verificado'), icon: BadgeCheck, run: () => verify.mutate({ who: who.id, on: !who.verified }) },
            who.friendship === 'amigo' && { label: t('Pôr a conta em memória'), note: t('Se esta pessoa morreu'), icon: Flower2, run: async () => { const note = await ask({ title: t('Pôr em memória a conta de {name}', { name: who.name }), text: t('Lamentamos muito. O perfil fica guardado tal como está e deixa de poder ser usado. A equipa confirma tudo antes, e a conta é avisada, para o caso de ser engano.'), field: { label: t('Conta-nos o que aconteceu'), long: true, min: 10, max: 500 }, yes: t('Enviar pedido') }); if (note) remember.mutate({ who: who.id, note }); } },
            { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', who.id, who) }, { label: t('Bloquear'), icon: Ban, danger: true, run: async () => { if (await ask({ title: t('Bloquear {name}?', { name: who.name }), text: t('Deixam de se ver, de se seguir e de poder falar. Não fica a saber.'), yes: t('Bloquear'), danger: true })) block.mutate({ who: who.id, on: true }, { onSuccess: () => { toast(t('Combinado, já não se veem um ao outro.')); void navigate('/'); } }); } },
          ]} />
        </>
      )} tabs={who.blocked || who.hidden ? undefined : tabs} tab={tab} onTab={setTab} tabEnd={mine && <Menu label={t('Só para ti')} icon={Lock} items={[{ label: t('Arquivo de histórias'), icon: CircleDashed, to: '/arquivo' }, { label: t('Novo destaque'), note: t('Histórias tuas que ficam no perfil'), icon: Star, run: () => openHighlights() }, ...own.map((k) => ({ label: k.label, icon: k.icon, on: tab === k.id, run: () => setTab(k.id) })), { label: t('Guardados'), icon: Bookmark, to: '/guardados' }, { label: t('A tua atividade'), icon: History, to: '/atividade' }, { label: t('O que foste mudando no perfil'), icon: FilePenLine, run: openChanges }, { label: t('Criar álbum'), icon: Images, run: () => openAlbum({ done: (id) => void navigate(`/memorias?ver=albuns&id=${id}`) }) }, front, who.counts.posts > 1 && { label: t('Ordenar as publicações'), icon: ArrowUpDown, run: () => void import('../features/Arrange').then(({ Arrange }) => show((close) => <Arrange onClose={close} />), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))) }, who.counts.posts > 1 && { label: t('Arrumar várias de uma vez'), note: t('Fechar, arquivar ou apagar'), icon: ListChecks, run: () => show((close) => <Tidy onClose={close} />) }]} />}>
      {who.blocked ? <Empty icon={Ban} title={t('Bloqueaste esta pessoa')}>{t('Enquanto isto durar, não se veem um ao outro.')}</Empty> : (
        <Columns side={<><About who={who} mine={mine} />{!who.hidden && !by && <Circle who={who} />}</>}>
          {by && <Looking as={by === 'publico' ? t('É isto que vê quem ainda não te conhece.') : t('É isto que {name} vê.', { name: friends?.find((p) => p.id === by)?.name ?? t('um amigo') })} stop={() => look()} />}
          {kin === who.id && !mine && <Kin who={who} onClose={() => setKin('')} />}
          {who.friendship === 'amigo' && !mine && !by && <Bond who={who} />}{who.friendship !== 'amigo' && !mine && !by && common && common.length > 1 && <FaceRail title={t('Quem têm em comum')} people={common} />}
          <Hooks who={who} mine={mine || !!by} />
          {who.highlights.length > 0 && !who.hidden && <div ref={tiltRail} role="group" aria-label={t('Destaques')} {...stylex.props(s.highlights)}>{who.highlights.map((h) => <button key={h.id} type="button" onClick={() => openHighlight(h.id)} onContextMenu={(e) => { if (mine) { e.preventDefault(); openHighlights(h); } }} {...stylex.props(s.high)}><span {...stylex.props(s.halo)}><span data-mar="capa" style={floor(floorOf(who), .6) as CSSProperties} {...stylex.props(s.disc, s.full, PAPERS[h.cover?.tone ?? who.tone])}>{h.cover?.media?.kind === 'foto' ? <Photo id={h.cover.media.id} /> : emojiOf(h.cover) ?? <Icon as={Star} />}</span></span><span {...stylex.props(s.highName)}>{h.name}</span></button>)}{mine && <button type="button" onClick={() => openHighlights()} {...stylex.props(s.high)}><span {...stylex.props(s.disc)}><Icon as={Plus} /></span>{t('Novo')}</button>}</div>}
                    {who.memorial && <InMemory who={who} />}
          {!mine && !who.memorial && who.birthday && <Wall who={who.id} name={name} />}
          {who.hidden ? <Empty icon={UsersRound} title={t('Este perfil é privado')}>{t('Adiciona {name} para veres o que publica.', { name })}</Empty> : <>{mine && tab === 'tudo' && !by && <Nook me={me} posts={who.counts.posts} edit={() => show((close) => <EditProfile me={me} onClose={close} />)} />}{mine && tab === 'tudo' && <ComposerInvite />}{tab === 'tudo' && who.counts.posts > 5 && <Card><Pad><Stack gap={12}><SearchField label={t('Procurar no que publicou')} value={q} onChange={setQ} /><Filters><Select compact label={t('Ordem')} value={sort} onChange={setSort} options={[['', t('Como está no perfil')], ['publicacao', t('Mais recentes')], ['antigas', t('Mais antigas')], ['populares', t('Com mais reações')]]} /></Filters></Stack></Pad></Card>}{pub && who.counts.posts > 0 && <Pad><div className="c-pares"><Text kind="strong">{tabs.find((k) => k.id === tab)?.label}{tab === 'tudo' && ` · ${count(who.counts.posts)}`}</Text><span role="group" aria-label={t('Como queres ver')} className="c-vista" style={VIEW}><IconButton label={t('Em lista')} icon={Rows3} aria-pressed={wall === 'lista'} onClick={() => setWall('lista')} /><IconButton label={t('Em grelha')} icon={Grid3x3} aria-pressed={wall === 'grelha'} onClick={() => setWall('grelha')} /></span></div></Pad>}{own.some((k) => k.id === tab) && <Line gap={8} style={s.mine}><Icon as={Lock} size={16} />{t('Só tu vês isto')}</Line>}<Posts key={tab + who.id} draw={pub && wall === 'grelha' ? (l) => <Card><Mosaic posts={l} /></Card> : undefined} input={{ author: who.id, show: tab, ...(asked && { q: asked }), ...(tab === 'tudo' && sort && { order: sort }), ...(by && { by }) }} empty={<Empty icon={LayoutGrid} title={asked ? t('Não encontrámos nada com essas palavras') : tab === 'marcas' ? t('Não tens marcações por aceitar') : tab === 'rascunhos' ? t('Não tens rascunhos') : tab === 'agendadas' ? t('Não tens nada agendado') : tab === 'arquivo' ? t('Ainda não arquivaste nada') : t('Ainda não há nada aqui')}>{who.memorial || asked ? undefined : tab === 'marcas' ? t('Em Privacidade podes pedir para aceitar cada marcação.') : mine ? t('O que publicares aparece aqui.') : t('Quando {name} publicar, aparece aqui.', { name })}</Empty>} /></>}
        </Columns>
      )}
    </Page>
  );
}
/** Os amigos em caras, como cartão de visita. */
function Circle({ who }: { who: Who }) {
  const { data } = useGet('getLinks', { who: who.id, what: 'amigos' });
  return data?.length ? <SideCard title={`${t('Amigos')} · ${count(who.counts.friends)}`} action={<Button small variant="text" onClick={() => show((close) => <Links who={who} what="amigos" title={t('Amigos')} onClose={close} />)}>{t('Ver todos')}</Button>}><ul {...stylex.props(narrow.faces)}>{data.slice(0, 9).map((p) => <li key={p.id}><Go to={`/perfil/${p.handle}`} style={narrow.face}><Avatar who={p} size={64} presence /><span>{firstName(p.name)}</span></Go></li>)}</ul></SideCard> : null;
}
const narrow = stylex.create({ bit: { display: 'inline-flex', alignItems: 'center', gap: 8 }, circle: { marginTop: 18, marginInline: { default: -24, [bp.phone]: -16 } }, faces: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '16px 8px' }, face: { display: 'grid', justifyItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, borderRadius: 12, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link } });
const emojiOf = (story?: Story) => story?.stickers.find((k) => k.kind === 'emoji')?.text;
/** Tudo o que se sabe de alguém, numa janela. */
function openAbout(who: Who, mine: boolean) { show((close) => <Dialog title={t('Sobre {name}', { name: firstName(who.name) })} onClose={close}><Stack gap={16}><Facts who={who} mine={mine} /></Stack>{!who.hidden && <div {...stylex.props(narrow.circle)}><Circle who={who} /></div>}</Dialog>); }
function About({ who, mine }: { who: Who; mine: boolean }) {
  return (
    <SideCard title={t('Sobre')}><Facts who={who} mine={mine} /></SideCard>
  );
}
function Facts({ who, mine }: { who: Who; mine: boolean }) {
  return (
    <>
      {who.bio && who.cover && <Text><Rich text={who.bio} /></Text>}
      <div {...stylex.props(s.facts)}>
        {who.work && <span {...stylex.props(s.fact)}><Icon as={Briefcase} />{who.work}</span>}{who.city && <span {...stylex.props(s.fact)}><Icon as={MapPin} />{who.city}</span>}{who.trip ? <span {...stylex.props(s.fact)}><Icon as={Luggage} />{mine ? <MyTrip trip={who.trip} /> : t('Vai estar em {city} {when}', { city: who.trip.city, when: between(who.trip.from, who.trip.to) })}</span> : mine && <span {...stylex.props(s.fact)}><Icon as={Luggage} /><MyTrip /></span>}
        <span {...stylex.props(s.fact)}><Icon as={CalendarDays} />{t('Por cá desde {when}', { when: new Date(who.since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) })}</span>
        {who.friendship === 'amigo' && !who.memorial && <Go to={`/nos/${who.handle}`} style={[s.fact, s.link]}><Icon as={HeartHandshake} />{t('Nós os dois')}</Go>}
        {!mine && (who.online ? <span {...stylex.props(s.fact, s.live)}><span {...stylex.props(s.here)} />{t('Está por cá')}</span> : who.lastSeen && <span {...stylex.props(s.fact)}><Icon as={Clock} />{t('Visto {when}', { when: ago(who.lastSeen) })}</span>)}
        {who.birthday && <span {...stylex.props(s.fact)}><Icon as={Cake} />{t('Faz anos a {when}', { when: dateName(who.birthday) })}</span>}
        {who.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow me" {...stylex.props(s.fact, s.link)}><Icon as={Link2} />{l.label || l.url.replace(/^https?:\/\/(www\.)?/, '')}</a>)}
      </div>
      {who.badges.length > 0 && <Line gap={8} wrap>{who.badges.map((b) => <span key={b.id} data-dica={t(b.why)}><Tag icon={badge[b.id] ?? Award}>{t(b.name)}</Tag></span>)}</Line>}
    </>
  );
}
