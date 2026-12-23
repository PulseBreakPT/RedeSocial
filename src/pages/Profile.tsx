import * as stylex from '@stylexjs/stylex';
import {
  Archive, AtSign, Award, BadgeCheck, Ban, Bell, BellOff, Briefcase, CalendarDays, Clock, Crown, EyeOff, FilePenLine, Flag, HandCoins, Heart, ImagePlus, Images, LayoutGrid, Link2, MapPin, MessageCircle, Pencil, Plus, QrCode, Share2, ShieldBan, Star, UserMinus, UserRoundX, UsersRound, Video, VolumeX, X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { Me, Profile as Who } from '../../core/types';
import type { In } from '../api/backend';
import { useDo, useGet, useMe } from '../api/queries';
import { ComposerInvite } from '../features/Composer';
import { FollowButton, FriendButton, PersonRow, SideCard, useOpenChat } from '../features/people';
import { Verified } from '../features/PostCard';
import { Columns, Failed, Posts } from '../features/PostList';
import { openReport } from '../features/Report';
import { openShareLink } from '../features/ShareDialog';
import { Highlights, openHighlight, openStoriesOf } from '../features/Stories';
import { openSubscribe, openTip } from '../features/tip';
import { t } from '../lib/i18n';
import { locale } from '../lib/i18n';
import { pick, send } from '../lib/media';
import { absolute, ago, count, euros, firstName } from '../lib/util';
import { Page } from '../layout/Page';
import { bp, c } from '../theme/tokens.stylex';
import { ask } from '../ui/ask';
import { Area, Avatar, Button, Empty, Field, Go, Icon, IconButton, Swatches } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Line, Menu, Select, Stack, Tag, Text, Wrong } from '../ui/kit';
import { Photo } from '../ui/media';
import { show } from '../ui/modal';
import { Qr } from '../ui/Qr';
import { Rich } from '../ui/Rich';
import { PostSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';

const s = stylex.create({
  cover: { height: { default: 230, [bp.phone]: 140 }, borderRadius: 14, overflow: 'hidden', marginTop: 18 }, ring: { padding: 3, borderRadius: '50%', boxShadow: `inset 0 0 0 2px #7f9dff` }, counts: { display: 'flex', flexWrap: 'wrap', gap: '4px 18px' }, n: { fontWeight: 750, color: '#ffffff' }, countLink: { textDecorationLine: { default: 'none', ':hover': 'underline' }, color: 'inherit', textAlign: 'left' },
  facts: { display: 'grid', gap: 12, color: c.second, fontSize: 15 }, fact: { display: 'flex', alignItems: 'center', gap: 10 }, link: { color: c.link, fontWeight: 600, textDecorationLine: { default: 'none', ':hover': 'underline' } }, live: { color: c.live, fontWeight: 600 },
  highlights: { display: 'flex', gap: 16, overflowX: 'auto', padding: 4, scrollbarWidth: 'none' }, high: { flexShrink: 0, display: 'grid', justifyItems: 'center', gap: 6, width: 78, fontSize: 13, fontWeight: 600, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 2 }, disc: { width: 66, height: 66, display: 'grid', placeItems: 'center', borderRadius: '50%', overflow: 'hidden', backgroundColor: c.paper, boxShadow: `inset 0 0 0 1px ${c.edge}`, color: c.second }, highName: { maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  form: { display: 'grid', gap: 18 }, edit: { height: 110, borderRadius: 12, overflow: 'hidden', backgroundColor: c.inset, display: 'grid', placeItems: 'center' }, grow: { flexGrow: 1 },
});
type Tab = 'tudo' | 'multimedia' | 'videos' | 'marcado' | 'arquivo' | 'rascunhos' | 'agendadas';
const badge = { fundador: Crown, ritmo: CalendarDays, cem: Heart } as Record<string, typeof Award>;

export function openQr(url: string, title: string) { show((close) => <Dialog title={title} onClose={close} foot={<Button icon={Share2} onClick={() => { close(); openShareLink(url, title); }}>{t('Partilhar')}</Button>}><Stack><div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}><Qr text={url} label={t('Código QR de {name}', { name: title })} /><Text kind="muted">{t('Aponta a câmara de outro telemóvel.')}</Text></div></Stack></Dialog>); }

export function EditProfile({ me, onClose }: { me: Me; onClose: () => void }) {
  const [f, setF] = useState<In<'updateProfile'>>({ name: me.name, handle: me.handle, bio: me.bio, work: me.work ?? '', city: me.city ?? '', pronouns: me.pronouns ?? '', links: me.links, photo: me.photo ?? '', cover: me.cover ?? '', tone: me.tone, kind: me.kind }), [error, setError] = useState(''), [busy, setBusy] = useState(false), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), links = f.links ?? [];
  const save = useDo('updateProfile', { quiet: true, ok: t('Perfil atualizado.'), also: ['people', 'posts', 'reels', 'chats'], done: onClose }), up = async (k: 'photo' | 'cover', max: number) => { const [file] = await pick('image/*'); if (!file) return; setBusy(true); try { set({ [k]: (await send(file, { max })).id }); } catch (e) { toast((e as Error).message); } setBusy(false); };
  return (
    <Dialog title={t('Editar perfil')} onClose={onClose} foot={<><Button onClick={onClose}>{t('Cancelar')}</Button><Button type="submit" form="perfil" variant="primary" disabled={busy || save.isPending}>{t('Guardar')}</Button></>}>
      <form id="perfil" onSubmit={(e: FormEvent) => { e.preventDefault(); setError(''); save.mutate({ ...f, links: links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim(), url: /^https?:/.test(l.url) ? l.url : `https://${l.url}` })) }, { onError: (x) => setError(x.message) }); }} {...stylex.props(s.form)}>
        <div {...stylex.props(s.edit)}>{f.cover ? <Photo id={f.cover} /> : <Text kind="muted">{t('Sem capa')}</Text>}</div>
        <Line gap={8} wrap><Button small icon={Images} disabled={busy} onClick={() => void up('cover', 1800)}>{f.cover ? t('Trocar capa') : t('Juntar capa')}</Button>{f.cover && <Button small variant="text" onClick={() => set({ cover: '' })}>{t('Retirar capa')}</Button>}</Line>
        <Line gap={12} wrap><Avatar who={{ name: f.name ?? '', tone: f.tone ?? 0, ...(f.photo && { photo: f.photo }) }} size={72} /><Button icon={ImagePlus} disabled={busy} onClick={() => void up('photo', 512)}>{f.photo ? t('Trocar fotografia') : t('Juntar fotografia')}</Button>{f.photo && <Button variant="text" onClick={() => set({ photo: '' })}>{t('Retirar')}</Button>}</Line>
        {!f.photo && <Swatches label={t('Cor do avatar')} soft value={f.tone ?? 0} onChange={(tone) => set({ tone })} />}
        <Field label={t('Nome')} required maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <Field label={t('Nome de utilizador')} required maxLength={20} pattern="[a-z0-9_.]{3,20}" hint={absolute(`/perfil/${f.handle}`)} value={f.handle} onChange={(e) => set({ handle: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '') })} />
        <Area label={t('Sobre ti')} maxLength={200} value={f.bio} onChange={(e) => set({ bio: e.target.value })} />
        <Field label={t('Pronomes')} maxLength={30} placeholder={t('ela, ele, elu…')} value={f.pronouns} onChange={(e) => set({ pronouns: e.target.value })} /><Field label={t('Trabalho')} maxLength={60} value={f.work} onChange={(e) => set({ work: e.target.value })} /><Field label={t('Cidade')} maxLength={60} value={f.city} onChange={(e) => set({ city: e.target.value })} />
        {links.map((l, i) => <Line key={i} gap={8} end><Field label={t('Nome da ligação')} maxLength={40} value={l.label} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} /><Field label={t('Endereço')} maxLength={300} value={l.url} style={s.grow} onChange={(e) => set({ links: links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} /><IconButton label={t('Retirar ligação')} icon={X} onClick={() => set({ links: links.filter((_, k) => k !== i) })} /></Line>)}
        {links.length < 5 && <Button small variant="text" icon={Plus} onClick={() => set({ links: [...links, { label: '', url: '' }] })}>{t('Juntar ligação')}</Button>}
        {!me.minor && <Select label={t('Tipo de conta')} value={f.kind!} onChange={(kind) => set({ kind })} hint={f.kind === 'pessoal' ? undefined : t('Abre estatísticas, subscrições, conteúdo pago e loja.')} options={[['pessoal', t('Pessoal')], ['criador', t('Criador')], ['empresa', t('Empresa')]]} />}
        <Wrong>{error && t(error)}</Wrong>
      </form>
    </Dialog>
  );
}
function Links({ who, what, title, onClose }: { who: Who; what: In<'getLinks'>['what']; title: string; onClose: () => void }) { const { data, error } = useGet('getLinks', { who: who.id, what }); return <Dialog title={title} onClose={onClose}>{error ? <Text>{error.message}</Text> : !data?.length ? <Text>{data ? t('Ninguém, por agora.') : ''}</Text> : <ul>{data.map((p) => <PersonRow key={p.id} who={p} />)}</ul>}</Dialog>; }

export default function Profile() {
  const handle = useParams().id!, [params] = useSearchParams(), me = useMe(), { data: who, error } = useGet('getProfile', { who: handle }), [tab, setTab] = useState<Tab>((params.get('ver') as Tab | null) ?? 'tudo'), chat = useOpenChat(), navigate = useNavigate(), link = useDo('setLink', { also: ['posts', 'reels', 'me'] }), block = useDo('block', { also: ['posts', 'chats', 'reels', 'notices'] }), drop = useDo('removeFollower', { ok: t('Já não te segue.') }), verify = useDo('verify');
  useEffect(() => { if (who?.plan && params.get('subscrever') && !who.plan.mine) openSubscribe(who); }, [who?.id]);
  if (error) return <Page title={t('Perfil')}><Failed error={error} /></Page>;
  if (!who) return <Page title={`@${handle}`}><PostSkeleton /></Page>;
  const mine = who.id === me.id, name = firstName(who.name), url = absolute(`/perfil/${who.handle}`), bond = (kind: In<'setLink'>['kind'], on: boolean, ok: string) => () => link.mutate({ who: who.id, kind, on }, { onSuccess: () => toast(ok) });
  const list = (what: In<'getLinks'>['what'], label: string, n: number) => <button type="button" onClick={() => show((close) => <Links who={who} what={what} title={label} onClose={close} />)} {...stylex.props(s.countLink)}><span {...stylex.props(s.n)}>{count(n)}</span> {label.toLowerCase()}</button>;
  const tabs = [{ id: 'tudo' as const, label: t('Publicações'), icon: LayoutGrid }, { id: 'multimedia' as const, label: t('Multimédia'), icon: Images }, { id: 'videos' as const, label: t('Vídeos'), icon: Video }, { id: 'marcado' as const, label: t('Marcado'), icon: AtSign }, ...(mine ? [{ id: 'rascunhos' as const, label: t('Rascunhos'), icon: FilePenLine }, { id: 'agendadas' as const, label: t('Agendadas'), icon: Clock }, { id: 'arquivo' as const, label: t('Arquivo'), icon: Archive }] : [])];
  return (
    <Page title={who.name} lead={who.hasStory ? <button type="button" aria-label={t('Ver a história de {name}', { name: who.name })} onClick={() => openStoriesOf(who.id)} {...stylex.props(s.ring)}><Avatar who={who} size={92} /></button> : <Avatar who={who} size={92} presence={!mine} />}
      sub={<><span>@{who.handle}<Verified on={who.verified} />{who.pronouns && ` · ${who.pronouns}`}{who.followsMe && !mine && ` · ${t('segue-te')}`}</span><span {...stylex.props(s.counts)}>{list('amigos', t('Amigos'), who.counts.friends)}{list('seguidores', t('Seguidores'), who.counts.followers)}{list('segue', t('A seguir'), who.counts.following)}{!mine && !!who.mutual && list('comum', t('Em comum'), who.mutual)}</span></>}
      above={who.cover && <div {...stylex.props(s.cover)}><Photo id={who.cover} lazy={false} /></div>}
      actions={mine ? <><IconButton label={t('Código QR')} icon={QrCode} onClick={() => openQr(url, who.name)} /><Button icon={Pencil} onClick={() => show((close) => <EditProfile me={me} onClose={close} />)}>{t('Editar perfil')}</Button></> : who.blocked ? <Button icon={UserRoundX} onClick={() => block.mutate({ who: who.id, on: false })}>{t('Desbloquear')}</Button> : (
        <>
          <FriendButton who={who} />{who.friendship !== 'amigo' && !who.hidden && <FollowButton who={who} />}{who.canMessage && <Button icon={MessageCircle} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button>}
          <Menu label={t('Mais opções')} items={() => [
            { label: t('Partilhar perfil'), icon: Share2, run: () => openShareLink(url, who.name) }, { label: t('Código QR'), icon: QrCode, run: () => openQr(url, who.name) },
            who.friendship === 'amigo' && { label: who.close ? t('Retirar dos amigos próximos') : t('Juntar aos amigos próximos'), icon: Star, on: who.close, run: bond('proximo', !who.close, who.close ? t('Retirado dos próximos.') : t('Vê agora o que partilhas só com os próximos.')) },
            { label: who.favorite ? t('Retirar dos favoritos') : t('Pôr nos favoritos'), note: who.favorite ? undefined : t('Aparece primeiro no teu feed'), icon: Heart, on: who.favorite, run: bond('favorito', !who.favorite, t('Guardado.')) },
            { label: who.bell ? t('Não avisar quando publica') : t('Avisar quando publica'), icon: who.bell ? BellOff : Bell, run: bond('aviso', !who.bell, who.bell ? t('Sem avisos.') : t('Vais ser avisado de cada publicação.')) },
            who.kind !== 'pessoal' && !me.minor && { label: t('Apoiar com uma gorjeta'), icon: HandCoins, run: () => openTip(who) },
            who.friendship === 'amigo' && { label: t('Conversa secreta'), note: t('Cifrada de ponta a ponta entre os dois aparelhos'), icon: ShieldBan, run: () => void chat(who.id, true) },
            { label: who.muted ? t('Voltar a ouvir') : t('Silenciar'), note: who.muted ? undefined : t('Deixas de ver o que publica, sem que saiba'), icon: VolumeX, run: bond('silencia', !who.muted, who.muted ? t('Voltas a ver o que publica.') : t('Silenciado.')) },
            { label: who.restricted ? t('Deixar de restringir') : t('Restringir'), note: who.restricted ? undefined : t('Os comentários que te fizer só ele os vê'), icon: EyeOff, run: bond('restringe', !who.restricted, t('Guardado.')) },
            who.followsMe && { label: t('Remover seguidor'), icon: UserMinus, run: () => drop.mutate({ who: who.id }) }, me.role === 'admin' && { label: who.verified ? t('Retirar o selo') : t('Dar o selo de verificado'), icon: BadgeCheck, run: () => verify.mutate({ who: who.id, on: !who.verified }) },
            { label: t('Denunciar'), icon: Flag, danger: true, run: () => openReport('pessoa', who.id) }, { label: t('Bloquear'), icon: Ban, danger: true, run: async () => { if (await ask({ title: t('Bloquear {name}?', { name: who.name }), text: t('Deixam de se ver, de se seguir e de poder falar. Não é avisado.'), yes: t('Bloquear'), danger: true })) block.mutate({ who: who.id, on: true }, { onSuccess: () => { toast(t('Bloqueado.')); void navigate('/'); } }); } },
          ]} />
        </>
      )} tabs={who.blocked || who.hidden ? undefined : tabs} tab={tab} onTab={setTab}>
      {who.blocked ? <Empty icon={Ban} title={t('Bloqueaste esta pessoa')}>{t('Não se veem um ao outro enquanto isto durar.')}</Empty> : (
        <Columns side={<div style={{ display: 'grid', gap: 20 }}><About who={who} mine={mine} /></div>}>
          {(who.highlights.length > 0 || mine) && !who.hidden && <div role="group" aria-label={t('Destaques')} {...stylex.props(s.highlights)}>{who.highlights.map((h) => <button key={h.id} type="button" onClick={() => openHighlight(h.id)} onContextMenu={(e) => { if (mine) { e.preventDefault(); show((close) => <Highlights edit={h} onClose={close} />); } }} {...stylex.props(s.high)}><span {...stylex.props(s.disc)}>{h.cover?.media?.kind === 'foto' ? <Photo id={h.cover.media.id} /> : <Icon as={Star} />}</span><span {...stylex.props(s.highName)}>{h.name}</span></button>)}{mine && <button type="button" onClick={() => show((close) => <Highlights onClose={close} />)} {...stylex.props(s.high)}><span {...stylex.props(s.disc)}><Icon as={Plus} /></span>{t('Novo')}</button>}</div>}
          <div {...stylex.props(narrow.only)}><About who={who} mine={mine} /></div>
          {who.plan && !who.plan.mine && !mine && <SideCard title={who.plan.name}><Text>{who.plan.perks.join(' · ')}</Text><Button variant="primary" icon={Crown} onClick={() => openSubscribe(who)}>{t('Subscrever por {price} por mês', { price: euros(who.plan.cents) })}</Button></SideCard>}
          {who.hidden ? <Empty icon={UsersRound} title={t('Este perfil é privado')}>{t('Adiciona {name} para veres o que publica.', { name })}</Empty> : <>{mine && tab === 'tudo' && <ComposerInvite />}<Posts key={tab + who.id} input={{ author: who.id, show: tab }} empty={<Empty icon={LayoutGrid} title={tab === 'rascunhos' ? t('Sem rascunhos') : tab === 'agendadas' ? t('Nada agendado') : tab === 'arquivo' ? t('O arquivo está vazio') : t('Ainda não há nada aqui')}>{mine ? t('O que publicares aparece aqui.') : t('Quando {name} publicar, aparece aqui.', { name })}</Empty>} /></>}
        </Columns>
      )}
    </Page>
  );
}
const narrow = stylex.create({ only: { display: { default: 'none', [bp.medium]: 'block' } } });
function About({ who, mine }: { who: Who; mine: boolean }) {
  return (
    <SideCard title={t('Sobre')}>
      {who.bio && <Text><Rich text={who.bio} /></Text>}
      <div {...stylex.props(s.facts)}>
        {who.kind !== 'pessoal' && <span {...stylex.props(s.fact)}><Icon as={Award} />{who.kind === 'criador' ? t('Conta de criador') : t('Conta de empresa')}</span>}
        {who.work && <span {...stylex.props(s.fact)}><Icon as={Briefcase} />{who.work}</span>}{who.city && <span {...stylex.props(s.fact)}><Icon as={MapPin} />{who.city}</span>}
        <span {...stylex.props(s.fact)}><Icon as={CalendarDays} />{t('Por cá desde {when}', { when: new Date(who.since).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) })}</span>
        {!mine && (who.online ? <span {...stylex.props(s.fact, s.live)}>{t('Online agora')}</span> : who.lastSeen && <span {...stylex.props(s.fact)}><Icon as={Clock} />{t('Visto {when}', { when: ago(who.lastSeen) })}</span>)}
        {who.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow me" {...stylex.props(s.fact, s.link)}><Icon as={Link2} />{l.label || l.url.replace(/^https?:\/\/(www\.)?/, '')}</a>)}
      </div>
      {who.badges.length > 0 && <Line gap={6} wrap>{who.badges.map((b) => <span key={b.id} title={t(b.why)}><Tag icon={badge[b.id] ?? Award}>{t(b.name)}</Tag></span>)}</Line>}
      {who.kind !== 'pessoal' && <Go to={`/mercado?de=${who.id}`} style={s.link}>{t('Ver a loja')}</Go>}
    </SideCard>
  );
}
