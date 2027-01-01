import './entrada.css';
import { lives } from '../lib/lives';
import './profile.css';
import { drawn } from '../ui/floor';
import { Mural as Photos } from '../features/Mural';
import { coverStyle } from '../features/coverArt';
import { DeadEnd } from '../features/society';
import { Bond, FaceRail } from '../features/social';
import { Nook } from '../features/Nook';
import * as stylex from '@stylexjs/stylex';
import { Radio, Grid3x3, Rows3, UserRoundSearch,
  Archive, ArrowUpDown, CircleDashed, Ellipsis, Camera, AtSign, Award, Flower2, HeartHandshake, History, Lock, BadgeCheck, Ban, Bell, BellOff, Bookmark, Briefcase, Cake, CalendarDays, ChevronRight, Clock, Crown, Eye, EyeOff, ListChecks, FilePenLine, Flag, Hand, Heart, Images, Luggage, LayoutGrid, Link2, MapPin, MessageCircle, Pencil, PenLine, Plus, QrCode, Share2, ShieldBan, Star, UserMinus, UserRoundX, UsersRound, Video,
  ChartNoAxesColumn,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { Story, Person } from '../../core/types';
import type { ProfileView as Who } from '../../core/profileView';
import type { In } from '../api/backend';
import { met, useDo, useGet, useGetIf, useMe, usePages } from '../api/queries';
import { dateName, Wall } from '../features/birthdays';
import { ComposerInvite } from '../features/ComposerInvite';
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
import { PhotoWall } from '../features/PhotoWall';
import { useHabit, useMatch } from '../lib/view';
import { InMemory } from '../features/InMemory';
import { t } from '../lib/i18n';
import { locale } from '../lib/i18n';
import { send } from '../lib/media';
import { absolute, ago, count, firstName, fold, plural } from '../lib/util';
import { openKeepAway, until } from '../features/care-extras';
import { Hooks, Looking, openIntroduce, openLook, Tidy } from '../features/people-extras';
import { halo } from '../features/story/Cover';
import { NoFace } from '../features/FirstFace';
import { openComposer } from '../layout/composer-state';
import { pickFace } from '../features/FaceCrop';
import { Cover, opening, Page, tight } from '../layout/Page';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Avatar, Button, Card, Empty, Go, GoButton, hideOnPhone, Icon, IconButton, PAPERS } from '../ui/controls';
import { bite, spot } from '../ui/cut';
import { openChanges, openEditProfile } from '../features/forms';
import { openQr } from '../features/qr';
import { Dialog } from '../ui/Dialog';
import { Filters } from '../ui/Filters';
import { Line, Menu, SearchField, Select, Stack, Tag, Text, Chips } from '../ui/kit';
import { openPhotos, Photo } from '../ui/media';
import { show } from '../ui/modal';
import { Rich } from '../ui/Rich';
import { PostSkeleton } from '../ui/Skeleton';
import { tiltRail } from '../ui/gesture';
import { toast } from '../ui/toast';
import { wary } from '../ui/wary';
import { QuebraGelo } from '../features/montra/gente';
import { Contar } from '../features/montra/descobrir';

const s = stylex.create({
  // O mesmo aro da faixa de histórias: azul por ver, dourado de amigos chegados, cinzento já visto.
  ring: { position: 'relative', padding: 7, borderRadius: '50%', '::before': { content: '""', position: 'absolute', inset: 0, borderRadius: '50%', backgroundImage: 'var(--aro)', maskImage: 'radial-gradient(closest-side, transparent calc(100% - 4.5px), #000 calc(100% - 4px))' } },
  face: { display: 'block', borderRadius: '50%', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 2 }, snap: { width: '100%', height: '100%', minHeight: 0, borderRadius: '50%', color: '#ffffff', backgroundColor: { default: c.solid, ':hover': c.solid }, '::after': { content: '""', position: 'absolute', inset: -6 } }, seat: { position: 'relative', display: 'block', width: 'fit-content' },
  tag: { paddingBlock: 2, paddingInline: 8, borderRadius: 99, backgroundColor: c.deck3, color: c.ink, fontSize: 12, fontWeight: 600 }, row: { display: 'inline-flex', verticalAlign: 'middle', flexWrap: 'wrap', alignItems: 'center', gap: '2px 8px', marginTop: { default: 0, [bp.phone]: 4 }, color: c.second }, common: { marginTop: 6, minHeight: 28, textAlign: 'left', color: { default: c.second, ':hover': c.ink }, borderRadius: 8, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 2 }, more: { color: c.link, fontWeight: 600 },
  mine: { color: c.muted, fontSize: 14, paddingInline: { default: 16, [bp.phone]: 16 }, paddingTop: 12 },
  n: { display: 'block', fontSize: 20, fontWeight: 700, lineHeight: 1.1, letterSpacing: '-.03em', color: c.ink }, countLink: { color: { default: 'inherit', ':hover': c.ink }, textAlign: 'left', fontSize: { default: 14, [bp.phone]: 13 }, borderRadius: 6, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.ink, outlineOffset: 4 },
  facts: { display: 'grid', gap: 8, color: c.second, fontSize: 16 }, fact: { display: 'flex', alignItems: 'center', gap: 8 }, link: { color: c.link, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' } }, live: { color: c.live, fontWeight: 600 }, here: { width: 10, height: 10, marginInline: 5, borderRadius: '50%', backgroundColor: c.live },
  highlights: { display: 'flex', gap: 12, overflowX: 'auto', paddingBlock: 12, paddingInline: { default: 16, [bp.phone]: 16 }, scrollbarWidth: 'none' }, high: { position: 'relative', flexShrink: 0, display: 'grid', placeItems: 'center', width: 112, height: 168, overflow: 'hidden', borderRadius: 16, fontSize: 14, fontWeight: 700, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, full: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 49, color: '#ffffff' }, fresh: { alignContent: 'center', gap: 8, backgroundColor: c.paper, color: c.ink }, disc: { width: 48, height: 48, display: 'grid', placeItems: 'center', borderRadius: '50%', backgroundColor: c.solid, color: '#ffffff' }, highName: { position: 'absolute', insetInline: 0, bottom: 0, padding: '32px 12px 8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left', color: '#ffffff', backgroundImage: 'linear-gradient(#0f111700, #0f1117e6)' },
});
const EmComum = lazy(() => import('../features/EmComum'));
type Tab = 'tudo' | 'multimedia' | 'videos' | 'marcado' | 'arquivo' | 'rascunhos' | 'agendadas' | 'marcas';
type Sort = '' | 'publicacao' | 'antigas' | 'populares';
const badge = { fundador: Crown, ritmo: CalendarDays, cem: Heart } as Record<string, typeof Award>;

function Links({ who, what: first, title, onClose }: { who: Who; what: In<'getLinks'>['what']; title: string; onClose: () => void }) { const [what, setWhat] = useState(first), me = useMe(), n = who.counts, ways = ([['amigos', t('Amigos'), n.friends], ['seguidores', t('Seguidores'), n.followers], ['segue', t('A seguir'), n.following], ['comum', t('Em comum'), who.id === me.id ? 0 : who.mutual ?? 0]] as [typeof first, string, number | null][]).filter(([k, , c]) => k === first || c), { data, error } = useGet('getLinks', { who: who.id, what }), [q, setQ] = useState(''), drop = useDo('removeFollower', { ok: t('Já não te segue.') }), list = data?.filter((p) => fold(`${p.name} ${p.handle}`).includes(fold(q))); return <Dialog title={ways.length > 1 ? firstName(who.name) : title} onClose={onClose}>{ways.length > 1 && <div style={{ paddingBottom: 16 }}><Chips row label={t('Ver')} value={what} onChange={(k) => { setWhat(k); setQ(''); }} options={ways.map(([k, name, c]) => [k, c ? `${name} ${count(c)}` : name] as const)} /></div>}{error ? <Text>{error.message}</Text> : !data?.length ? <Text>{data ? t('Para já, ninguém.') : ''}</Text> : <Stack>{data.length > 7 && <SearchField label={t('Procurar pessoas')} value={q} onChange={setQ} />}<ul>{list!.map((p) => (who.id === me.id && what === 'seguidores' && p.friendship !== 'amigo' ? <PersonRow key={p.id} who={p}><FriendButton who={p} small /><Button variant="danger" small onClick={() => drop.mutate({ who: p.id })}>{t('Tirar')}</Button></PersonRow> : <PersonRow key={p.id} who={p} />))}</ul></Stack>}</Dialog>; }

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase().replace(/\.$/, '');
/** Quem é, em três linhas. Serve à página inteira e à que ainda está a abrir, para nada saltar quando o resto chega. */
function Resumo({ who, mine, onAbout }: { who: Person & { pronouns?: string }; mine: boolean; onAbout?: () => void }) {
  const me = useMe();
  return <>
    <div className="p-quem"><span data-so={!who.verified && !who.pronouns ? '' : undefined}><span data-arroba>@{who.handle}</span><Verified on={who.verified} />{who.pronouns && <><span data-arroba>, </span>{who.pronouns}</>}</span>{who.followsMe && !mine && <span {...stylex.props(s.tag)}>{who.friendship !== 'amigo' && who.following ? t('seguem-se') : t('segue-te')}</span>}{!mine && !who.memorial && (who.online ? <span className="p-aqui">{t('Está por cá')}</span> : who.lastSeen && <span>{t('Visto {when}', { when: ago(who.lastSeen).toLowerCase() })}</span>)}</div>
    {who.bio ? <p className="p-frase"><Rich text={who.bio} /></p> : mine && <button type="button" className="x-frase" onClick={() => openEditProfile(me)}><Icon as={Pencil} size={16} />{t('Adicionar frase')}</button>}
    <button type="button" onClick={onAbout} {...stylex.props(s.common, s.row)}>{who.work && !same(who.work, who.bio) && <span {...stylex.props(narrow.bit)}><Icon as={Briefcase} size={16} />{who.work}</span>}{who.city && <span {...stylex.props(narrow.bit)}><Icon as={MapPin} size={16} />{who.city}</span>}<span {...stylex.props(narrow.bit, s.more)}>{mine && !who.work && !who.city ? t('Sobre ti') : t('Saber mais')}<Icon as={ChevronRight} size={16} /></span></button>
  </>;
}
export default function Profile() {
  const small = useMatch('(max-width: 640px)');
  const handle = useParams().id!, [params, setParams] = useSearchParams(), me = useMe(), by = handle === me.handle ? params.get('como') ?? '' : '', { data: friends } = useGetIf(by && by !== 'publico', 'getPeople'), { data: who, error } = useGet('getProfile', { who: handle, ...(by && { by }) }), { data: reels } = useGetIf(who?.hasStory, 'getReels', { who: who?.id ?? '' }), { data: common } = useGetIf(who && who.id !== me.id && who.mutual, 'getLinks', { who: who?.id ?? '', what: 'comum' }), reface = useDo('updateProfile', { quiet: true, ok: t('Ficaste bem na fotografia.'), also: ['people', 'posts', 'reels', 'chats'] }), { data: near } = useGetIf(!by && who && who.id !== me.id && (who.friendship === 'amigo' || who.following) ? who.id : undefined, 'getCommon', { who: who?.id ?? '' }), chat = useOpenChat(), wave = useWave(), navigate = useNavigate(), link = useDo('setLink', { also: ['posts', 'reels', 'me'] }), block = useDo('block', { also: ['posts', 'chats', 'reels', 'notices'] }), drop = useDo('removeFollower', { ok: t('Já não te segue.') }), verify = useDo('verify'), remember = useDo('askMemorial', { done: () => toast(t('Pedido enviado. Respondemos assim que pudermos.'), { to: '/definicoes/confianca' }) });
  // Ao adicionar ou seguir, abre-se quem lhe é próximo; também se abre à mão, e fica fechado se se fechar.
  const bond = who ? `${who.friendship}${who.following}` : '', was = useRef<[string, string]>(undefined), [kin, setKin] = useState(''), [read, setRead] = useHabit<'lista' | 'grelha'>('perfil-vista', 'lista', ['lista', 'grelha']), [shots, setShots] = useHabit<'lista' | 'grelha'>('perfil-fotos', 'grelha', ['lista', 'grelha']);
  useEffect(() => { if (!who || by) return; const old = was.current; was.current = [who.id, bond]; if (old?.[0] === who.id && old[1] !== bond && ((who.friendship === 'enviado' && !old[1].startsWith('enviado')) || (who.following && old[1].endsWith('false')))) setKin(who.id); }, [who, by, bond]);
  const airs = lives.use(), air = who ? airs[who.id] : undefined, kept = useMarks('pessoa'), [q, setQ] = useState(''), [sort, setSort] = useState<Sort>(''), shared = params.get('destaque'), story = params.get('historia'), known = who?.id;
  // Uma ligação para um destaque ou para uma história abre-o por cima do perfil. Se já não puder ser visto, diz-se.
  useEffect(() => { if (!known || !(shared || story)) return; setParams({}, { replace: true }); if (shared) openHighlight(shared); else openStoriesOf(known); }, [known, shared, story]);
  // Quem chega pelo @ antigo fica com o endereço certo.
  useEffect(() => { if (who && handle !== who.handle && handle !== who.id) void navigate(`/perfil/${who.handle}${location.search}`, { replace: true }); }, [who?.handle, handle]);
  if (error) return <DeadEnd page={t('Perfil')} icon={UserRoundX} title={t('Não encontrámos este perfil')} action={<GoButton to={`/pesquisa?q=${encodeURIComponent(handle)}&ver=pessoas`}>{t('Procurar “{q}”', { q: handle })}</GoButton>}>{t(error.message)}</DeadEnd>;
  if (!who) {
    const early = met<Person>((x) => x.handle === handle && 'friendship' in x && 'bio' in x);
    return opening(early ? { title: early.name, tone: early.tone, cover: <Cover backdrop={coverStyle(early.floor ?? -1, true) ?? drawn(early.floor)} tone={early.tone} />, lead: <><span {...stylex.props(s.seat)}><span style={{ display: 'block' }}><Avatar who={early} size={small ? 80 : 128} /></span></span></>, sub: <><Resumo who={early} mine={early.id === me.id} /></> } : { title: `@${handle}` }, <PostSkeleton />);
  }
  const look = (k?: string) => { setParams(k ? { como: k } : {}, { replace: true }); scrollTo({ top: 0 }); }, mine = who.id === me.id && !by, name = firstName(who.name), lens = mine ? small ? { size: who.hasStory ? 94 : 80, px: 32, gap: 4 } : { size: who.hasStory ? 142 : 128, px: 44, gap: 4 } : undefined, open = lens && { clipPath: bite(lens) }, url = absolute(`/perfil/${who.handle}`), tie = (kind: In<'setLink'>['kind'], on: boolean, ok: string) => () => link.mutate({ who: who.id, kind, on }, { onSuccess: () => toast(ok) });
  const list = (what: In<'getLinks'>['what'], one: string, many: string, n: number) => <button type="button" onClick={() => show((close) => <Links who={who} what={what} title={t(many).replace(/^./, (k) => k.toUpperCase())} onClose={close} />)} {...stylex.props(s.countLink)}><span data-conta {...stylex.props(s.n)}>{count(n)}</span> {t(n === 1 ? one : many)}</button>;
  // O que só o dono vê não fica ao lado do que é público: abre-se pelo cadeado e só então ganha separador.
  const own = [{ id: 'rascunhos' as const, label: t('Rascunhos'), icon: FilePenLine }, { id: 'agendadas' as const, label: t('Agendadas'), icon: Clock }, { id: 'arquivo' as const, label: t('Arquivo'), icon: Archive }, { id: 'marcas' as const, label: t('Marcações por aceitar'), icon: AtSign }];
  // A quem ainda não conheces, o que têm em comum ajuda a decidir e vem primeiro. Entre amigos é um apontamento, ao lado.
  const bondCard = !mine && !by && !who.hidden && !who.memorial && !who.blocked && <Suspense fallback={null}><EmComum key={who.id} who={who} /></Suspense>;
  const tabs = [{ id: 'tudo' as const, label: t('Publicações'), icon: LayoutGrid, ...(near?.unseen && near.unseen < who.counts.posts && { count: near.unseen }) }, { id: 'multimedia' as const, label: t('Fotos e vídeos'), icon: Images }, { id: 'videos' as const, label: t('Vídeos'), icon: Video }, { id: 'marcado' as const, label: t('Marcado'), icon: AtSign }, ...(mine ? own.filter((k) => k.id === params.get('ver')) : [])], /* O que é só meu abre daqui: não precisa de lugar no menu. */ meus = mine ? [{ id: 'guardados' as const, label: t('Guardados'), icon: Bookmark }, { id: 'memorias' as const, label: t('Recordações'), icon: History }] : [];
  // O separador vive no endereço: dá para o partilhar, e voltar de uma fotografia cai onde se estava.
  const tab: Tab = tabs.find((k) => k.id === params.get('ver'))?.id ?? 'tudo', setTab = (v: Tab) => setParams({ ...(by && { como: by }), ...(v !== 'tudo' && { ver: v }) }, { replace: true, preventScrollReset: true });
  const snap = async () => { const file = await pickFace(); if (!file) return; try { reface.mutate({ photo: (await send(file, { max: 640 })).id }); } catch (e) { toast((e as Error).message); } }, about = () => openAbout(who, mine), photo = who.photo, cover = who.cover, front = cover && { label: t('Ver a capa'), icon: Images, run: () => openPhotos([{ id: cover, kind: 'foto' as const, alt: t('Capa de {name}', { name: who.name }) }]) }, asked = tab === 'tudo' && !who.hidden ? q.trim() : '';
  // As imagens veem-se em parede; o resto lê-se em lista. Cada escolha fica guardada à parte.
  const [wall, setWall] = tab === 'multimedia' || tab === 'videos' ? [shots, setShots] as const : [read, setRead] as const;
  const pub = tab === 'tudo' || tab === 'multimedia' || tab === 'videos' || tab === 'marcado', numbers = who.hidden && !who.counts.friends && !who.counts.posts ? null : <div data-numeros><span><span {...stylex.props(s.n)}>{count(who.counts.posts)}</span> {t(who.counts.posts === 1 ? 'publicação' : 'publicações')}</span>{who.counts.friends !== null && list('amigos', 'amigo', 'amigos', who.counts.friends)}{who.counts.followers !== null && list('seguidores', 'seguidor', 'seguidores', who.counts.followers)}{who.counts.following !== null && list('segue', 'a seguir', 'a seguir', who.counts.following)}</div>;
  return (
    <Page title={who.name} tint={who.tone} mini={<Avatar who={who} size={32} />} miniAct={by || who.memorial || who.blocked ? undefined : mine ? <IconButton label={t('Editar perfil')} icon={Pencil} onClick={() => openEditProfile(me)} /> : who.friendship !== 'amigo' ? <FriendButton who={who} small /> : who.canMessage && <Button small variant="primary" icon={MessageCircle} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button>} lead={<><span {...stylex.props(s.seat)}>{who.hasStory ? <button type="button" aria-label={t('Ver a história de {name}', { name: who.name })} onClick={() => openStoriesOf(who.id)} {...stylex.props(s.face)}><span {...stylex.props(s.ring)} style={{ display: 'block', '--aro': reels?.[0] ? halo(reels[0].stories) : 'none', ...open } as CSSProperties}><Avatar who={who} size={small ? 80 : 128} /></span></button> : photo ? <button type="button" aria-label={t('Ver a fotografia de {name}', { name: who.name })} onClick={() => openPhotos([{ id: photo, kind: 'foto', alt: t('Fotografia de {name}', { name: who.name }) }])} {...stylex.props(s.face)}><span style={{ display: 'block', ...open }}><Avatar who={who} size={small ? 80 : 128} presence={!mine} /></span></button> : <span style={{ display: 'block', ...open }}><Avatar who={who} size={small ? 80 : 128} presence={!mine} /></span>}{lens && <span style={spot(lens)}><IconButton label={photo ? t('Trocar fotografia') : t('Juntar fotografia')} icon={Camera} size={small ? 17 : 21} style={s.snap} disabled={reface.isPending} onClick={() => void snap()} /></span>}</span>{(mine || who.note) && <Say big side text={who.note?.text} hint={t('Nota…')} label={who.note ? t('Nota de {name}: {text}', { name: who.name, text: who.note.text }) : t('Escrever uma nota')} open={() => openNote(who)} />}</>}
      sub={<>
        <Resumo who={who} mine={mine} onAbout={about} />
        {!mine && !!who.mutual && <button type="button" aria-label={plural(who.mutual, 'amigo em comum', 'amigos em comum')} onClick={() => show((close) => <Links who={who} what="comum" title={t('Em comum')} onClose={close} />)} {...stylex.props(s.common)}>{common?.length ? <With deck who={common.slice(0, 3)} of={who.mutual} say={t('em comum')} /> : plural(who.mutual, 'amigo em comum', 'amigos em comum')}</button>}
        {numbers}
      </>}
      cover={!by && !who.cover && who.floor === undefined && !who.hidden && !who.blocked && who.counts.posts > 0 ? <Mural who={who} /> : <Cover backdrop={coverStyle(who.floor ?? -1, true) ?? drawn(who.floor)} photo={who.cover} tone={who.tone} />}
      actions={by ? <Button icon={Eye} onClick={() => look()}>{t('Voltar ao meu perfil')}</Button> : who.memorial && !mine ? <><Button icon={Share2} onClick={() => openShareLink(url, who.name)}>{t('Partilhar')}</Button>{who.friendship === 'amigo' && <GoButton icon={HeartHandshake} to={`/nos/${who.handle}`}>{t('Nós os dois')}</GoButton>}</> : mine ? <><Button variant={photo ? 'primary' : undefined} icon={Pencil} onClick={() => openEditProfile(me)}>{t('Editar perfil')}</Button><IconButton label={t('Ver como os outros veem')} icon={Eye} onClick={() => openLook(look)} /><IconButton label={t('Código QR')} icon={QrCode} onClick={() => openQr(url, who.name)} /></> : who.blocked ? <Button variant="primary" icon={UserRoundX} onClick={() => block.mutate({ who: who.id, on: false })}>{t('Desbloquear')}</Button> : (
        <>
          {air && <GoButton variant="primary" icon={Radio} to={`/direto/${air}`}>{t('Ver o direto')}</GoButton>}{air && who.friendship === 'amigo' ? <span {...stylex.props(hideOnPhone)}><FriendButton who={who} /></span> : <FriendButton who={who} />}{who.friendship !== 'amigo' && !who.hidden && <span {...stylex.props(who.friendship === 'recebido' && hideOnPhone)}><FollowButton who={who} /></span>}{who.canMessage && <Button variant={who.friendship === 'amigo' ? 'primary' : 'secondary'} icon={MessageCircle} {...(who.friendship !== 'amigo' && { 'aria-label': t('Mensagem'), style: tight })} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button>}{who.friendship === 'amigo' && <Button icon={Hand} style={hideOnPhone} onClick={() => wave(who)}>{t('Acenar')}</Button>}{who.friendship !== 'amigo' && !who.hidden && <IconButton label={t('Quem também podes conhecer')} icon={UserRoundSearch} style={hideOnPhone} aria-expanded={kin === who.id} onClick={() => setKin(kin === who.id ? '' : who.id)} />}
          <Menu label={t('Mais opções')} items={() => [
            ...(who.friendship === 'amigo' ? waves(who, wave) : []), who.friendship === 'amigo' && { label: t('Apresentar a outro amigo'), icon: UsersRound, run: () => openIntroduce(who) }, who.friendship === 'amigo' && { label: t('Nós os dois'), note: t('O que foram deixando um ao outro'), icon: HeartHandshake, to: `/nos/${who.handle}` }, who.friendship === 'amigo' && { label: t('Vídeos a dois'), note: t('Escolhidos pelo gosto dos dois'), icon: Video, to: `/videos?com=${who.id}` },
            front,
            { label: t('Partilhar perfil'), icon: Share2, run: () => openShareLink(url, who.name, mine) }, 
            { label: who.bell ? t('Não avisar quando publica') : t('Avisar quando publica'), icon: who.bell ? BellOff : Bell, run: tie('aviso', !who.bell, who.bell ? t('Já não te avisamos.') : t('Avisamos-te de cada publicação.')) },
            { label: t('Outras opções'), note: t('Guardar, código QR, conversa secreta…'), icon: Ellipsis, more: [
              { label: kept.has(who.id) ? t('Tirar dos perfis guardados') : t('Guardar perfil'), note: kept.has(who.id) ? undefined : t('Só tu sabes. Encontras em Amigos, Listas.'), icon: Bookmark, on: kept.has(who.id), run: () => kept.set(who.id, !kept.has(who.id), kept.has(who.id) ? t('Já saiu.') : t('Já está nos teus perfis guardados.')) },
              { label: t('Código QR'), icon: QrCode, run: () => openQr(url, who.name) },
              who.friendship === 'amigo' && { label: who.close ? t('Tirar dos amigos próximos') : t('Juntar aos amigos próximos'), icon: Star, on: who.close, run: tie('proximo', !who.close, who.close ? t('Já não está nos próximos.') : t('Vê agora o que partilhas só com os próximos.')) },
              { label: who.favorite ? t('Tirar dos favoritos') : t('Pôr nos favoritos'), note: who.favorite ? undefined : t('Aparece primeiro no teu Início'), icon: Heart, on: who.favorite, run: tie('favorito', !who.favorite, t('Guardado.')) },
              who.friendship === 'amigo' && { label: t('Conversa secreta'), note: t('Cifrada de ponta a ponta entre os dois aparelhos'), icon: ShieldBan, run: () => void chat(who.id, true) },
              who.followsMe && { label: t('Tirar dos meus seguidores'), icon: UserMinus, run: () => drop.mutate({ who: who.id }) },
              me.role === 'admin' && { label: who.verified ? t('Tirar o selo') : t('Dar o selo de verificado'), icon: BadgeCheck, run: () => verify.mutate({ who: who.id, on: !who.verified }) },
              who.friendship === 'amigo' && { label: t('Pôr a conta em memória'), note: t('Se esta pessoa morreu'), icon: Flower2, run: async () => { const note = await ask({ title: t('Pôr em memória a conta de {name}', { name: who.name }), text: t('Lamentamos muito. O perfil fica guardado tal como está e deixa de poder ser usado. A equipa confirma tudo antes, e a conta é avisada, para o caso de ser engano.'), field: { label: t('Conta-nos o que aconteceu'), long: true, min: 10, max: 500 }, yes: t('Enviar pedido') }); if (note) remember.mutate({ who: who.id, note }); } },
            ] },
            { label: t('Afastar…'), note: who.muted ? who.mutedUntil ? t('Silenciado até {when}.', { when: until(who.mutedUntil) }) : t('Já não vês o que publica.') : who.restricted ? t('Feito. Não fica a saber.') : t('Silenciar ou restringir, por uns dias ou de vez'), icon: EyeOff, on: who.muted || who.restricted, run: () => openKeepAway(who, () => void navigate('/')) },
            { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', who.id, who) }, { label: t('Bloquear'), icon: Ban, danger: true, run: async () => { if (await ask({ title: t('Bloquear {name}?', { name: who.name }), text: t('Deixam de se ver, de se seguir e de poder falar. Não fica a saber.'), yes: t('Bloquear'), danger: true })) block.mutate({ who: who.id, on: true }, { onSuccess: () => { toast(t('Já não se veem um ao outro.')); void navigate('/'); } }); } },
          ]} />
        </>
      )} tabs={who.blocked || who.hidden ? undefined : [...tabs, ...meus]} tab={tab as Tab | 'guardados' | 'memorias'} onTab={(v) => (v === 'guardados' || v === 'memorias' ? void navigate(`/${v}`) : setTab(v))} tabEnd={!who.blocked && !who.hidden && <div className="p-vista">{pub && who.counts.posts > 0 && <IconButton label={wall === 'lista' ? t('Ver em grelha') : t('Ver em lista')} icon={wall === 'lista' ? Grid3x3 : Rows3} onClick={() => setWall(wall === 'lista' ? 'grelha' : 'lista')} />}{mine && <Menu label={t('Só para ti')} icon={Lock} items={[{ label: t('Arquivo de histórias'), icon: CircleDashed, to: '/arquivo' }, { label: t('Novo destaque'), note: t('Histórias tuas que ficam no perfil'), icon: Star, run: () => openHighlights() }, ...own.map((k) => ({ label: k.label, icon: k.icon, on: tab === k.id, run: () => setTab(k.id) })), { label: t('Os teus números'), note: t('Quem alcanças e o que resultou'), icon: ChartNoAxesColumn, to: '/atividade?ver=numeros' }, { label: t('A tua atividade'), icon: History, to: '/atividade' }, { label: t('O que foste mudando no perfil'), icon: FilePenLine, run: openChanges }, { label: t('Criar álbum'), icon: Images, run: () => openAlbum({ done: (id) => void navigate(`/memorias?ver=albuns&id=${id}`) }) }, front, who.counts.posts > 1 && { label: t('Ordenar as publicações'), icon: ArrowUpDown, run: () => void import('../features/Arrange').then(({ Arrange }) => show((close) => <Arrange onClose={close} />), () => toast(t('Estás sem rede. Tenta outra vez daqui a pouco.'))) }, who.counts.posts > 1 && { label: t('Arrumar várias de uma vez'), note: t('Fechar, arquivar ou apagar'), icon: ListChecks, run: () => show((close) => <Tidy onClose={close} />) }]} />}</div>}>
      {who.blocked ? <Empty icon={Ban} title={t('Bloqueaste esta pessoa')}>{t('Enquanto isto durar, não se veem um ao outro.')}</Empty> : (
        <Columns side={<>{!who.hidden && !by && <Shots who={who} all={() => setTab('multimedia')} />}<About who={who} mine={mine} />{who.friendship === 'amigo' && bondCard}{!who.hidden && !by && <Circle who={who} />}</>}>
          {by && <Looking as={by === 'publico' ? t('É isto que vê quem ainda não te conhece.') : t('É isto que {name} vê.', { name: friends?.find((p) => p.id === by)?.name ?? t('um amigo') })} stop={() => look()} />}
          {kin === who.id && !mine && <Kin who={who} onClose={() => setKin('')} />}
          {!mine && !by && tab === 'tudo' && !who.hidden && (who.friendship === 'amigo' && (!who.canMessage || who.memorial) ? <Bond who={who} /> : <QuebraGelo who={who} first={who.friendship === 'amigo' && <Go to={`/nos/${who.handle}`} className="m-laco"><Avatar who={me} size={24} /><Avatar who={who} size={24} />{t('Tu e {name}', { name })}</Go>} />)}{who.friendship !== 'amigo' && !mine && !by && common && common.length > 1 && <div {...stylex.props(who.counts.friends !== null && narrow.wide)}><FaceRail title={t('Quem têm em comum')} people={common} /></div>}
          {bondCard && who.friendship !== 'amigo' && tab === 'tudo' && bondCard}
          <Hooks who={who} mine={mine || !!by} />
          {who.highlights.length > 0 && !who.hidden && <div ref={tiltRail} role="group" aria-label={t('Destaques')} {...stylex.props(s.highlights)}>{who.highlights.map((h) => <button key={h.id} type="button" onClick={() => openHighlight(h.id)} onContextMenu={(e) => { if (mine) { e.preventDefault(); openHighlights(h); } }} {...stylex.props(s.high)}><span data-mar="capa" {...stylex.props(PAPERS[h.cover?.tone ?? who.tone], s.full)}>{h.cover?.media?.kind === 'foto' ? <Photo id={h.cover.media.id} /> : emojiOf(h.cover) ?? <Icon as={Star} />}</span><span {...stylex.props(s.highName)}>{h.name}</span></button>)}{mine && <button type="button" onClick={() => openHighlights()} {...stylex.props(s.high, s.fresh)}><span {...stylex.props(s.disc)}><Icon as={Plus} /></span>{t('Novo')}</button>}</div>}
          {who.memorial && <InMemory who={who} />}
          {!mine && !who.memorial && who.birthday && <Wall who={who.id} name={name} />}
          {who.hidden ? <Empty icon={UsersRound} title={t('Este perfil é privado')}>{t('Adiciona {name} para veres o que publica.', { name })}</Empty> : <>{mine && tab === 'tudo' && !by && <>{!me.photo ? <NoFace /> : <Nook me={me} posts={who.counts.posts} edit={() => openEditProfile(me)} open={!who.counts.posts} />}</>}{mine && tab === 'tudo' && who.counts.posts > 0 && <><ComposerInvite />{!by && <Contar />}</>}{tab === 'tudo' && who.counts.posts > 5 && <div className="p-busca"><SearchField label={t('Procurar no que publicou')} value={q} onChange={setQ} /><Filters><Select compact label={t('Ordem')} value={sort} onChange={setSort} options={[['', t('Como está no perfil')], ['publicacao', t('Mais recentes')], ['antigas', t('Mais antigas')], ['populares', t('Com mais reações')]]} /></Filters></div>}{own.some((k) => k.id === tab) && <Line gap={8} style={s.mine}><Icon as={Lock} size={16} />{t('Só tu vês isto')}</Line>}<Posts key={tab + who.id} draw={pub && wall === 'grelha' ? (l) => <Card><PhotoWall posts={l} /></Card> : undefined} input={{ author: who.id, show: tab, ...(asked && { q: asked }), ...(tab === 'tudo' && sort && { order: sort }), ...(by && { by }) }} empty={<Empty icon={LayoutGrid} action={mine && tab === 'tudo' && !asked && <Button icon={PenLine} onClick={() => openComposer('texto')}>{t('Fazer a primeira publicação')}</Button>} title={asked ? t('Não encontrámos nada com essas palavras') : tab === 'marcas' ? t('Não tens marcações por aceitar') : tab === 'rascunhos' ? t('Não tens rascunhos') : tab === 'agendadas' ? t('Não tens nada agendado') : tab === 'arquivo' ? t('Ainda não arquivaste nada') : t('Ainda não há nada aqui')}>{who.memorial || asked ? undefined : tab === 'marcas' ? t('Em Privacidade podes pedir para aceitar cada marcação.') : mine ? t('O que publicares aparece aqui.') : t('Quando {name} publicar, aparece aqui.', { name })}</Empty>} /></>}
          {/* As publicações primeiro: os amigos já têm o número ao lado da cara. */}
          {tab === 'tudo' && !who.hidden && !by && <><div {...stylex.props(narrow.under)}>{who.friendship === 'amigo' && bondCard}</div><Around who={who} mine={mine} /></>}
        </Columns>
      )}
    </Page>
  );
}
/** Os amigos de alguém, com os que também são meus à frente. Eu não apareço: já sei que lá estou. */
const useCircle = (who: Who) => { const me = useMe(), { data } = useGet('getLinks', { who: who.id, what: 'amigos' }); return data?.filter((p) => p.id !== me.id).sort((a, b) => Number(b.friendship === 'amigo') - Number(a.friendship === 'amigo')); };
/** Sem a coluna do lado, os amigos passam em fila antes das publicações: vê-se logo de quem a pessoa é próxima. */
function Around({ who, mine }: { who: Who; mine: boolean }) {
  const list = useCircle(who);
  // Sem contagem, a pessoa preferiu não mostrar os amigos.
  return list?.length && who.counts.friends !== null ? <div {...stylex.props(narrow.under)}><FaceRail title={t('Amigos')} people={list.slice(0, 12)} action={mine ? <GoButton small variant="text" to="/amigos?ver=todos">{t('Ver todos')}</GoButton> : <Button small variant="text" onClick={() => show((close) => <Links who={who} what="amigos" title={t('Amigos')} onClose={close} />)}>{t('Ver todos')}</Button>} /></div> : null;
}
/** Os amigos em caras, como cartão de visita. */
function Circle({ who }: { who: Who }) {
  const data = useCircle(who);
  return data?.length && who.counts.friends!==null ? <SideCard title={t('Amigos')} action={<Button small variant="text" onClick={() => show((close) => <Links who={who} what="amigos" title={t('Amigos')} onClose={close} />)}>{t('Ver todos')}</Button>}><ul {...stylex.props(narrow.faces)}>{data.slice(0, 9).map((p) => <li key={p.id}><Go to={`/perfil/${p.handle}`} style={narrow.face}><Avatar who={p} size={48} presence /><span>{firstName(p.name)}</span></Go></li>)}</ul></SideCard> : null;
}
const narrow = stylex.create({ under: { display: { default: 'none', [bp.medium]: 'block' } }, wide: { display: { default: 'block', [bp.medium]: 'none' } }, bit: { display: 'inline-flex', alignItems: 'center', gap: 8 }, circle: { marginTop: 18, marginInline: { default: -16, [bp.phone]: -16 } }, faces: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px 8px' }, face: { display: 'grid', justifyItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, borderRadius: 12, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link } });
const emojiOf = (story?: Story) => story?.stickers.find((k) => k.kind === 'emoji')?.text;
/** Sem capa escolhida, são as fotografias que a pessoa já partilhou com quem está a ver que enchem a entrada. */
const Mural = ({ who }: { who: Who }) => <Photos posts={usePages('getPosts', { author: who.id, show: 'multimedia' }).data?.pages[0]?.items}><Cover backdrop={coverStyle(-1, true) ?? drawn()} tone={who.tone} /></Photos>;
/** As últimas fotografias, ao lado do que a pessoa escreve. Fica já pedido o que o separador das fotografias mostra. */
function Shots({ who, all }: { who: Who; all: () => void }) {
  const list = usePages('getPosts', { author: who.id, show: 'multimedia' }).data?.pages[0]?.items.slice(0, 9);
  // Com uma ou duas, já se veem nas publicações mesmo ao lado.
  return list && list.length > 2 ? <SideCard title={t('Fotos e vídeos')} action={<Button small variant="text" onClick={all}>{t('Ver tudo')}</Button>}><div className="p-fotos"><PhotoWall posts={list} /></div></SideCard> : null;
}
/** Tudo o que se sabe de alguém, numa janela. */
function openAbout(who: Who, mine: boolean) { show((close) => <Dialog title={t('Sobre {name}', { name: firstName(who.name) })} onClose={close}><Stack gap={12}><Facts who={who} mine={mine} /></Stack>{!who.hidden && <div {...stylex.props(narrow.circle)}><Circle who={who} /></div>}</Dialog>); }
function About({ who, mine }: { who: Who; mine: boolean }) {
  return (
    <SideCard title={t('Sobre')}><Facts who={who} mine={mine} short /></SideCard>
  );
}
/** Com `short`, só o que o topo da página ainda não disse. */
function Facts({ who, mine, short }: { who: Who; mine: boolean; short?: boolean }) {
  return (
    <>
      <div {...stylex.props(s.facts)}>
        {!short && who.work && <span {...stylex.props(s.fact)}><Icon as={Briefcase} />{who.work}</span>}{!short && who.city && <span {...stylex.props(s.fact)}><Icon as={MapPin} />{who.city}</span>}{who.trip ? <span {...stylex.props(s.fact)}>{mine ? <MyTrip trip={who.trip} /> : <><Icon as={Luggage} />{t('Vai estar em {city} {when}', { city: who.trip.city, when: between(who.trip.from, who.trip.to) })}</>}</span> : mine && <span {...stylex.props(s.fact)}><MyTrip /></span>}
        <span {...stylex.props(s.fact)}><Icon as={CalendarDays} />{t('Por cá desde {when}', { when: new Date(who.since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) })}</span>
        {!short && who.friendship === 'amigo' && !who.memorial && <Go to={`/nos/${who.handle}`} style={[s.fact, s.link]}><Icon as={HeartHandshake} />{t('Nós os dois')}</Go>}
        {!short && !mine && (who.online ? <span {...stylex.props(s.fact, s.live)}><span {...stylex.props(s.here)} />{t('Está por cá')}</span> : who.lastSeen && <span {...stylex.props(s.fact)}><Icon as={Clock} />{t('Visto {when}', { when: ago(who.lastSeen) })}</span>)}
        {who.renamed && <span {...stylex.props(s.fact)}><Icon as={History} />{t('Mudou de nome {when}', { when: ago(who.renamed) })}</span>}
        {who.twin && <Go to={`/perfil/${who.twin}`} style={[s.fact, s.link]}><Icon as={UsersRound} />{t('Tem o mesmo nome que um amigo teu. Não é a mesma conta')}</Go>}
        {who.birthday && <span {...stylex.props(s.fact)}><Icon as={Cake} />{t('Faz anos a {when}', { when: dateName(who.birthday) })}</span>}
        {who.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow me" {...wary(l.url)} {...stylex.props(s.fact, s.link)}><Icon as={Link2} />{l.label || l.url.replace(/^https?:\/\/(www\.)?/, '')}</a>)}
      </div>
      {who.badges.length > 0 && <Line gap={8} wrap>{who.badges.map((b) => <span key={b.id} data-dica={t(b.why)}><Tag icon={badge[b.id] ?? Award}>{t(b.name)}</Tag></span>)}</Line>}
    </>
  );
}
