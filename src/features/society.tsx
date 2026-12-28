// O que faz de cada página um sítio com gente: cartões de cor, assuntos, atalhos e o que há para ver quando um caminho não tem saída.
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Person } from '../../core/types';
import { pages, useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Page } from '../layout/Page';
import { Avatar, Card, Empty, Go, GoButton, Heading, Icon } from '../ui/controls';
import { floorOf } from '../ui/floor';
import { Pad, Sr } from '../ui/kit';
import { INK } from './ink';
import { Mosaic } from './Mosaic';
import { Aside } from './people';
import { Columns } from './PostList';
import { Club, Clubs } from './rows';
import { FaceRail, howLong } from './social';
import { paper } from './paper';

/** Cartão de cor, com letra branca: uma coisa só, dita em grande. */
export function Banner({ tone, ground = 1, title, icon, face, children }: { tone: number; ground?: number; title: string; icon?: LucideIcon; face?: Person; children?: ReactNode }) {
  const sea = paper(tone, ground, 1.9);
  return <section className={`x-tempo ${sea.paper}`} data-mar="capa" data-cara={face || icon ? '' : undefined} style={sea.style}><p>{title}</p>{children && <span>{children}</span>}{face ? <i><Avatar who={face} size={64} /></i> : icon && <i data-tile><Icon as={icon} size={32} /></i>}</section>;
}
/** Enquanto cá se está: quem está online, o que anda a dar que falar e onde entrar. */
export function Elsewhere({ title = t('Enquanto cá estás'), alone }: { title?: string; /** Só as publicações. */ alone?: boolean }) {
  const { data: people } = useGet('getPeople'), { data } = useGet('getExplore'), posts = useInfiniteQuery(pages('getOutside', {})).data?.pages[0]?.items ?? [];
  return <>{!alone && <FaceRail talk title={t('Estão por cá agora')} people={people?.filter((p) => p.friendship === 'amigo' && p.online) ?? []} />}
    {posts.length > 0 && <Card><Pad><Heading action={<GoButton small variant="text" to="/explorar">{t('Explorar')}</GoButton>}>{title}</Heading></Pad><Mosaic posts={posts.slice(0, 7)} /></Card>}
    {!alone && !!data?.groups.length && <Card><Pad><Heading action={<GoButton small variant="text" to="/grupos?ver=descobrir">{t('Ver todas')}</GoButton>}>{t('Comunidades a descobrir')}</Heading></Pad><Clubs>{data.groups.slice(0, 2).map((g) => <Club key={g.id} group={g} />)}</Clubs></Card>}</>;
}
/** Um caminho sem saída diz porquê e mostra logo para onde se pode ir. */
export function DeadEnd({ page, icon, title, action, children }: { page: string; icon: LucideIcon; title: string; action?: ReactNode; children?: ReactNode }) {
  return <Page title={page}><Columns side={<Aside />}><Card><Empty icon={icon} title={title} action={action ?? <GoButton to="/">{t('Ir para o início')}</GoButton>}>{children}</Empty></Card><Elsewhere /></Columns></Page>;
}
/** Mais do mesmo autor, a seguir a uma publicação. */
export function MoreOf({ who, skip }: { who: Person; skip: string }) {
  const posts = useInfiniteQuery(pages('getPosts', { author: who.id })).data?.pages[0]?.items.filter((p) => p.id !== skip).slice(0, 6) ?? [], mine = who.friendship === 'eu';
  return posts.length ? <Card><Pad><Heading action={<GoButton small variant="text" to={`/perfil/${who.handle}`}>{t('Ver perfil')}</GoButton>}>{mine ? t('Mais publicações tuas') : t('Mais de {name}', { name: firstName(who.name) })}</Heading></Pad><Mosaic posts={posts} /></Card> : null;
}
/** Há quanto tempo cá estou, e o que já juntei. */
export function MyTime() {
  const me = useMe(), { data } = useGet('getProfile', { who: me.handle }); if (!data) return null;
  const n = data.counts, long = howLong(data.since);
  return <Banner tone={me.tone} ground={floorOf(me)} face={me} title={t('{time} no Lusorae', { time: long.text })}>{[n.friends!==null && n.friends > 0 && plural(n.friends, 'amigo', 'amigos'), n.posts > 0 && plural(n.posts, 'publicação', 'publicações')].filter(Boolean).join(', ') || t('A tua história começa agora')}</Banner>;
}
/** O meu dia de anos: quanto falta e quem o sabe. */
export function MyDay() {
  const me = useMe(), [, m, d] = me.birth.split('-').map(Number), now = new Date(), next = new Date(now.getFullYear(), m! - 1, d!); if (!m || !d) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); if (next < today) next.setFullYear(next.getFullYear() + 1); const left = Math.round((+next - +today) / 864e5), who = me.settings.aniversario;
  return <Banner tone={me.tone} ground={floorOf(me)} face={me} title={t('O teu dia é {day}', { day: new Date(2024, m - 1, d).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' }) })}>{left > 1 ? t('Faltam {n} dias.', { n: left }) : left ? t('É já amanhã.') : t('É hoje. Parabéns!')} {who === 'amigos' ? t('Os teus amigos veem o dia, nunca o ano.') : who === 'proximos' ? t('Só os mais próximos o veem.') : t('Por agora, só tu o sabes.')}</Banner>;
}
/** A página anterior e a seguinte, sem voltar à lista. */
export function Steps({ list, at }: { list: [string, string][]; at: string }) {
  const i = list.findIndex(([to]) => to === at), back = list[i - 1], next = list[i + 1];
  return <nav className="x-passos" style={INK} aria-label={t('Outras definições')}>{back ? <Go to={back[0]}><Icon as={ChevronLeft} size={18} /><span><Sr>{t('Antes')}: </Sr><b>{back[1]}</b></span></Go> : <span />}{next && <Go to={next[0]}><span><Sr>{t('A seguir')}: </Sr><b>{next[1]}</b></span><Icon as={ChevronRight} size={18} /></Go>}</nav>;
}
export function Shortcuts({ list }: { list: [LucideIcon, string, () => void][] }) { return <div className="x-atalhos" style={INK}>{list.map(([icon, name, run]) => <button key={name} type="button" onClick={run}><span><Icon as={icon} /></span>{name}</button>)}</div>; }
