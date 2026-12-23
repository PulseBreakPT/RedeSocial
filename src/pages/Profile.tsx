import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, ImagePlus, Images, MapPin, MessageCircle, PenLine, Pencil, UserRound } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { q, useSend } from '../api/queries';
import { updateProfile } from '../api/server';
import type { Person, ProfileInput } from '../api/types';
import { ComposerInvite } from '../features/Composer';
import { FriendButton, SideCard, useOpenChat } from '../features/people';
import { Columns, Failed, PostList } from '../features/PostList';
import { Page } from '../layout/Page';
import { ago, firstName, readPhoto } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Area, Avatar, Button, Card, Empty, Field, Go, Icon, Swatches } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toast';

const s = stylex.create({
  facts: { display: 'grid', gap: 12, color: c.second, fontSize: 15 },
  fact: { display: 'flex', alignItems: 'center', gap: 10 },
  bio: { fontSize: 16, lineHeight: 1.55 },
  muted: { color: c.muted },
  live: { color: c.live, fontWeight: 600 },
  form: { display: 'grid', gap: 18 },
  face: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  foot: { display: 'flex', justifyContent: 'flex-end', gap: 8 },
  error: { color: c.danger, fontWeight: 600 },
  photos: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, padding: 6 },
  photo: { width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 },
});

function Edit({ me, onClose }: { me: Person; onClose: () => void }) {
  const [form, setForm] = useState<ProfileInput>({ name: me.name, bio: me.bio, work: me.work ?? '', city: me.city ?? '', photo: me.photo, tone: me.tone });
  const save = useSend(updateProfile, 'me', 'people', 'posts', 'reels'), file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<ProfileInput>) => setForm((f) => ({ ...f, ...patch }));
  const photo = async (f?: File) => { if (f) try { set({ photo: await readPhoto(f, 400) }); } catch (e) { toast((e as Error).message); } };
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(form, { onSuccess: () => { onClose(); toast('Perfil atualizado.'); }, onError: () => {} }); };
  return (
    <Dialog title="Editar perfil" onClose={onClose}>
      <form onSubmit={submit} {...stylex.props(s.form)}>
        <div {...stylex.props(s.face)}>
          <Avatar who={form} size={72} /><input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = ''; }} />
          <Button icon={ImagePlus} onClick={() => file.current?.click()}>{form.photo ? 'Trocar fotografia' : 'Juntar fotografia'}</Button>
          {form.photo && <Button variant="text" onClick={() => set({ photo: undefined })}>Retirar</Button>}
        </div>
        {!form.photo && <Swatches label="Cor do avatar" soft value={form.tone} onChange={(tone) => set({ tone })} />}
        <Field label="Nome" required maxLength={60} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <Area label="Sobre ti" maxLength={160} value={form.bio} onChange={(e) => set({ bio: e.target.value })} />
        <Field label="Trabalho" maxLength={60} value={form.work} onChange={(e) => set({ work: e.target.value })} />
        <Field label="Cidade" maxLength={60} value={form.city} onChange={(e) => set({ city: e.target.value })} />
        {save.error && <p role="alert" {...stylex.props(s.error)}>{save.error.message}</p>}
        <div {...stylex.props(s.foot)}><Button onClick={onClose}>Cancelar</Button><Button type="submit" variant="primary" disabled={save.isPending}>Guardar</Button></div>
      </form>
    </Dialog>
  );
}

export default function Profile() {
  const id = useParams().id!;
  return <ProfileOf key={id} id={id} />; // outra pessoa, outro estado
}

function ProfileOf({ id }: { id: string }) {
  const { data: who, error } = useQuery(q.person(id)), { data: posts, error: failed } = useQuery(q.posts({ author: id })), chat = useOpenChat();
  const [view, setView] = useState<'publicacoes' | 'fotos'>('publicacoes'), [editing, setEditing] = useState(false);
  if (error) return <Page title="Perfil"><Failed error={error} /></Page>;
  const mine = who?.friendship === 'eu', photos = posts?.filter((p) => p.photo);
  return (
    <Page title={who?.name ?? 'Perfil'} sub={who && <>@{who.id} · {who.online ? <span {...stylex.props(s.live)}>online agora</span> : `online ${ago(who.lastSeen)}`}</>} lead={who && <Avatar who={who} size={76} />}
      actions={who && (mine ? <Button icon={Pencil} onClick={() => setEditing(true)}>Editar</Button> : <><FriendButton who={who} />{who.friendship === 'amigo' && <Button variant="primary" icon={MessageCircle} onClick={() => chat(who.id)}>Mensagem</Button>}</>)}
      tabs={[{ id: 'publicacoes', label: 'Publicações', icon: PenLine }, { id: 'fotos', label: 'Fotografias', icon: Images }]} tab={view} onTab={setView}>
      <Columns side={who && <About who={who} />}>
        {mine && view === 'publicacoes' && <ComposerInvite />}
        {view === 'publicacoes'
          ? <PostList posts={posts} error={failed} empty={<Empty icon={UserRound} title="Ainda sem publicações">{mine ? 'O que escreveres aparece aqui.' : `Quando ${who ? firstName(who.name) : ''} publicar para ti, vês aqui.`}</Empty>} />
          : <Card>{photos?.length ? <div {...stylex.props(s.photos)}>{photos.map((p) => <Go key={p.id} to={`/publicacao/${p.id}`}><img src={p.photo} alt={p.text || 'Fotografia sem legenda'} loading="lazy" {...stylex.props(s.photo)} /></Go>)}</div> : <Empty icon={Images} title="Sem fotografias">{mine ? 'As fotografias que publicares ficam reunidas aqui.' : 'Esta pessoa ainda não publicou fotografias.'}</Empty>}</Card>}
      </Columns>
      {editing && who && <Edit me={who} onClose={() => setEditing(false)} />}
    </Page>
  );
}

const About = ({ who }: { who: Person }) => (
  <SideCard title={who.friendship === 'eu' ? 'Sobre ti' : `Sobre ${firstName(who.name)}`}>
    <p {...stylex.props(s.bio, !who.bio && s.muted)}>{who.bio || 'Ainda não há nada escrito aqui.'}</p>
    {(who.work || who.city) && <div {...stylex.props(s.facts)}>{who.work && <span {...stylex.props(s.fact)}><Icon as={Briefcase} size={18} />{who.work}</span>}{who.city && <span {...stylex.props(s.fact)}><Icon as={MapPin} size={18} />{who.city}</span>}</div>}
  </SideCard>
);
