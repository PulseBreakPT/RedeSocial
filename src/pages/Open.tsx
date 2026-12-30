// Uma publicação ou um perfil que o autor abriu a quem não tem conta.
import './open.css';
import { useQuery } from '@tanstack/react-query';
import { Heart, Link2Off, MessageCircle } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { PeekPost } from '../../core/porta';
import { auth, backend } from '../api/backend';
import { useAuth } from '../api/queries';
import { Words } from '../features/Words';
import { Splash } from '../layout/Splash';
import { t } from '../lib/i18n';
import { filterCss } from '../lib/media';
import { absolute, ago, firstName, plural } from '../lib/util';
import { Mark } from '../ui/Mark';
import { Avatar, Button, Go, Icon } from '../ui/controls';
import { Audio, Video } from '../ui/media';

const useFile = (id: string | undefined, token: string) => { const [src, set] = useState<string>(); useEffect(() => { if (!id) return; let on = true; void Promise.resolve(backend().peekUrl(id, token)).then((u) => { if (on) set(u); }); return () => { on = false; }; }, [id, token]); return src; };
function File({ m, token }: { m: PeekPost['media'][number]; token: string }) {
  const src = useFile(m.id, token), style: CSSProperties = { ...(m.filter && { filter: filterCss(m.filter) }), ...(m.w && m.h && { aspectRatio: `${m.w}/${m.h}` }) };
  if (!src) return <span style={{ minHeight: 200 }} />;
  // Os mesmos leitores da aplicação, com o endereço que esta ligação abriu.
  const use = { ...m, id: src }; return m.kind === 'video' ? <Video m={use} ratio /> : m.kind === 'audio' ? <Audio m={use} /> : <img src={src} alt={m.alt ?? ''} style={style} />;
}
function Face({ who, token, size }: { who: { id: string; name: string; tone: number; photo?: string }; token: string; size: 48 | 96 }) {
  const { photo, ...rest } = who, src = useFile(photo, token); return <Avatar who={{ ...rest, ...(src && { photo: src }) }} size={size} />;
}
function Sheet({ post, who, token, first }: { post: PeekPost; who: Parameters<typeof Face>[0]['who'] & { handle: string }; token: string; first?: boolean }) {
  const H = first ? 'h1' : 'h2';
  return <article className="v-ficha"><header><Face who={who} token={token} size={48} /><span><H>{who.name}</H><small>@{who.handle} · {ago(post.at)}</small></span></header>
    {post.text && <p data-breve={(!post.media.length && post.text.length < 80) || undefined}>{post.text}</p>}
    {post.media.length > 0 && <div className="v-fotos" data-varias={post.media.length > 1 || undefined}>{post.media.map((m) => <File key={m.id} m={m} token={token} />)}</div>}
    {post.words && <Words words={post.words} music={post.music} playing={false} />}
    {post.poll && <p>{t('Esta publicação tem uma sondagem. Entra para votares.')}</p>}
    <footer>{post.likes !== undefined && <span><Icon as={Heart} size={18} />{plural(post.likes, 'reação', 'reações')}</span>}<span><Icon as={MessageCircle} size={18} />{plural(post.comments, 'comentário', 'comentários')}</span></footer>
  </article>;
}
export default function Open() {
  const { token = '' } = useParams(), go = useNavigate(), { data: state } = useAuth(), { data, error, refetch } = useQuery({ queryKey: ['porta', token], queryFn: () => auth('peek', { token }), retry: false, staleTime: 0 });
  const from = data ? (data.post ? `/p/${data.post.id}` : `/perfil/${data.who.handle}`) : '/', enter = (criar?: boolean) => void go(criar ? '/entrar?criar=1' : '/entrar', { state: { from } });
  useEffect(() => { const old = document.title; document.title = data ? `${data.who.name} · Lusorae` : 'Lusorae'; return () => { document.title = old; }; }, [data]);
  if (!data && !error) return <Splash />;
  const lost = !!error && (error as { offline?: boolean }).offline;
  return <div className="v-tudo">
    <header className="v-topo"><Go to={state?.me ? '/' : '/entrar'} aria-label="Lusorae"><Mark size={32} /><strong>Lusorae</strong></Go>{state?.me ? <Button onClick={() => void go(from)}>{t('Abrir no Lusorae')}</Button> : <Button onClick={() => enter()}>{t('Entrar')}</Button>}</header>
    {!data ? <main className="v-vazio"><Icon as={Link2Off} size={40} /><h1>{lost ? t('Estás sem rede') : t('Esta ligação já não está aberta')}</h1><p>{lost ? t('Vê a ligação e tenta outra vez.') : t('Quem a partilhou pode tê-la fechado, ou passou o prazo. Pede-lhe uma nova, ou entra com a tua conta.')}</p>{lost && <Button variant="primary" onClick={() => void refetch()}>{t('Tentar outra vez')}</Button>}</main>
      : <main className="v-meio">{data.post ? <Sheet first post={data.post} who={data.who} token={token} /> : <><section className="v-ficha v-quem"><Face who={data.who} token={token} size={96} /><h1>{data.who.name}</h1><small>@{data.who.handle}</small>{data.who.bio && <p>{data.who.bio}</p>}</section>{data.posts!.map((p) => <Sheet key={p.id} post={p} who={data.who} token={token} />)}{!data.posts!.length && <p className="v-nota">{t('Ainda não há publicações abertas a quem não tem conta.')}</p>}</>}
        <p className="v-nota">{t('{name} abriu esta página a quem tem a ligação. Os comentários e as pessoas mencionadas só se veem com conta.', { name: firstName(data.who.name) })} <Go to={`/denunciar?ligacao=${encodeURIComponent(absolute(from))}`}>{t('Denunciar')}</Go></p></main>}
    {!state?.me && <aside className="v-convite" aria-label={t('Criar conta')}><p>{data ? t('Queres responder a {name}?', { name: firstName(data.who.name) }) : t('Já tens conta?')}</p><div>{!state?.registrationClosed && <Button variant="primary" onClick={() => enter(true)}>{t('Criar conta')}</Button>}<Button onClick={() => enter()}>{t('Já tenho conta')}</Button></div></aside>}
  </div>;
}
