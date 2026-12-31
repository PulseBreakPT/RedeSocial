// As peças da pesquisa: quem mais se parece, o que se acha antes de o servidor responder e o que fazer quando não há nada.
import { ChevronRight, HeartHandshake, Images, MessageCircle, MessagesSquare, SearchX, UserRoundPlus } from 'lucide-react';
import { useMemo } from 'react';
import type { Group, Person } from '../../../core/types';
import { useGet, useMe } from '../../api/queries';
import { openComposer } from '../../layout/composer-state';
import { match } from '../../layout/commands';
import { t } from '../../lib/i18n';
import { absolute, firstName, plural } from '../../lib/util';
import { Avatar, Button, Card, Empty, Go, Heading, Icon } from '../../ui/controls';
import { Faces } from '../../ui/Faces';
import { Chips, Pad, Row } from '../../ui/kit';
import { groupCrowd, groupKind } from '../groupWords';
import { INK } from '../ink';
import { FriendButton, PersonRow, useOpenChat } from '../people';
import { Verified } from '../PostCard';
import { openShareLink } from '../ShareDialog';
import './procura.css';

/** As setas descem do campo para os resultados e voltam a ele. Enter abre, como em qualquer ligação. */
export function arrows(e: Pick<KeyboardEvent, 'key' | 'target' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'preventDefault'>, field: () => HTMLElement | null | undefined) {
  if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; const at = e.target as HTMLElement, box = field(), inside = at === box; if (!inside && at.closest('input, textarea, select, [role=menu], [role=listbox], [role=slider], dialog')) return;
  const rows = [...document.querySelectorAll<HTMLElement>('[data-corpo] li, [data-corpo] article, [data-corpo] .ps-achado')].filter((k) => !k.parentElement?.closest('[data-corpo] :is(li, article)') && !k.closest('aside')), links = rows.map((k) => { const all = [...k.querySelectorAll<HTMLElement>('a[href], button')]; return all.find((l) => (l.textContent ?? '').trim().length > 3) ?? all[0]; }).filter((k): k is HTMLElement => !!k && k.offsetParent !== null); if (!links.length) return;
  const i = rows.findIndex((k) => k.contains(at)), now = i < 0 ? -1 : links.findIndex((k) => rows[i]!.contains(k)), next = e.key === 'ArrowDown' ? now + 1 : now - 1; if (!inside && now < 0) return;
  e.preventDefault(); if (next < 0) return box?.focus(); const to = links[Math.min(next, links.length - 1)]!; to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest' });
}

/** Quem mais se parece com o que se escreveu: quem é, o que vos liga e os caminhos mais usados, num só cartão. */
export function Achado({ who }: { who: Person }) {
  const chat = useOpenChat(), friend = who.friendship === 'amigo', mine = who.friendship === 'eu', { data: common } = useGet('getLinks', { who: who.id, what: 'comum' }), about = [who.work, who.city].filter(Boolean).join(', ');
  return <article className="ps-achado" style={INK}>
    <Go to={`/perfil/${who.handle}`} className="ps-quem"><Avatar who={who} size={80} presence /><span><b>{who.name}<Verified on={who.verified} /></b><small>@{who.handle}</small>{about && <span>{about}</span>}</span></Go>
    {!mine && !!who.mutual && !!common?.length && <p><Faces who={common.slice(0, 3)} of={who.mutual} size={24} />{who.mutual === 1 ? t('{name} em comum', { name: firstName(common[0]!.name) }) : plural(who.mutual, 'amigo em comum', 'amigos em comum')}</p>}
    <div>{!mine && !friend && <FriendButton who={who} />}{friend && <Button variant="primary" icon={MessageCircle} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button>}{friend && <Go to={`/nos/${who.handle}`}><Icon as={HeartHandshake} size={18} />{t('Nós os dois')}</Go>}<Go to={`/perfil/${who.handle}?ver=multimedia`}><Icon as={Images} size={18} />{t('Fotografias')}</Go></div>
  </article>;
}

/** Amigos e comunidades que já cá estão, no instante em que se escreve. O resto junta-se quando chegar. */
export function Enquanto({ q, people, groups }: { q: string; people: Person[] | undefined; groups: Group[] | undefined }) {
  const [who, clubs] = useMemo(() => { const best = <T,>(l: T[] | undefined, names: (x: T) => string[], n: number) => (l ?? []).map((x) => ({ x, n: match(q, ...names(x)) })).filter((k) => k.n > 1).sort((a, b) => b.n - a.n).slice(0, n).map((k) => k.x); return [best(people, (p) => [p.name, p.handle], 4), best(groups?.filter((g) => g.joined), (g) => [g.name], 2)] as const; }, [q, people, groups]);
  return who.length + clubs.length > 0 && <Card label={t('Os teus')}><Pad><Heading>{t('Entre a tua gente')}</Heading></Pad><ul>{who.map((p) => <PersonRow key={p.id} who={p} />)}{clubs.map((g) => <Row key={g.id} lead={<Avatar who={g} size={48} square />} title={g.name} sub={<>{groupKind(g)}, {groupCrowd(g)}</>} to={`/grupos/${g.id}`} />)}</ul></Card>;
}

/** Parece o nome de alguém: uma a três palavras só com letras. */
const nameish = (q: string) => /^\p{L}[\p{L}'’-]+(?: \p{L}[\p{L}'’.-]*){0,2}$/u.test(q);
/** Não há nada. Quem se escreve quase assim, a quem perguntar e quem chamar para cá. */
export function Nada({ q, set }: { q: string; set: (q: string) => void }) {
  const me = useMe(), { data: people } = useGet('getPeople'), { data: ideas } = useGet('suggestPeople'), { data: trends } = useGet('getTrends');
  const like = useMemo(() => [...new Map([...people ?? [], ...ideas ?? []].map((p) => [p.id, p as Person])).values()].map((p) => ({ p, n: match(q, p.name, p.handle) })).filter((k) => k.n > 0).sort((a, b) => b.n - a.n).slice(0, 3).map((k) => k.p), [q, people, ideas]);
  return <>
    <Card><Empty icon={SearchX} title={t('Não encontrámos nada para “{q}”', { q })}>{t('Tenta com menos palavras ou escreve de outra maneira.')}</Empty>
      <div className="ps-gestos" style={INK}><button type="button" onClick={() => openComposer('texto', { text: t('Alguém me sabe dizer alguma coisa sobre “{q}”?', { q }) })}><i><Icon as={MessagesSquare} size={20} /></i><span><b>{t('Perguntar por cá')}</b><small>{t('A pergunta fica escrita. Escolhes quem a vê e só sai se quiseres.')}</small></span><Icon as={ChevronRight} size={18} /></button>
        {nameish(q) && <button type="button" onClick={() => openShareLink(absolute(`/entrar?convite=${me.handle}`), t('Anda ter comigo ao Lusorae'))}><i><Icon as={UserRoundPlus} size={20} /></i><span><b>{t('É alguém que ainda não está cá?')}</b><small>{t('Manda-lhe um convite teu.')}</small></span><Icon as={ChevronRight} size={18} /></button>}</div></Card>
    {like.length > 0 && <Card><Pad><Heading>{t('Será uma destas pessoas?')}</Heading></Pad><ul>{like.map((p) => <PersonRow key={p.id} who={p} />)}</ul></Card>}
    {!!trends?.length && <Card><Pad><Heading>{t('De que se fala por cá')}</Heading><div style={{ paddingTop: 12 }}><Chips label={t('De que se fala por cá')} value={undefined} onChange={(k: string) => set(`#${k}`)} options={trends.slice(0, 6).map((k) => [k.tag, `#${k.tag}`] as const)} /></div></Pad></Card>}
  </>;
}
