import * as stylex from '@stylexjs/stylex';
import { CalendarDays, Clock, FileText, Hash, History, Image, MessageCircle, SearchX, Sparkles, UserRound, UsersRound, X } from 'lucide-react';
import { useDeferredValue, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { rpc, type Out } from '../api/backend';
import { useGet, useGetIf } from '../api/queries';
import { TrendRail } from '../features/Mosaic';
import { Aside, GroupRow, PersonCard, PersonRow, Rail } from '../features/people';
import { PostCard } from '../features/PostCard';
import { Columns } from '../features/PostList';
import { t } from '../lib/i18n';
import { ago, fold, fullDate } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Page } from '../layout/Page';
import { Avatar, Button, Card, Empty, Go, Heading, Icon, IconButton } from '../ui/controls';
import { Chips, Grow, Line, Pad, Row, SearchField, Select, Stack, Tag, Text } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';

const gap = stylex.create({ on: { paddingBottom: 24 }, pick: { color: c.link, fontWeight: 700, minHeight: 44 } });
const KEY = 'largo:pesquisas', past = { read: (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; } }, write: (l: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* sem histórico */ } } };
/** Marca, no resultado, a palavra que se procurou. */
const Hit = ({ text, q }: { text: string; q: string }) => { const f = fold(q).replace(/^[@#]/, ''), at = f && fold(text).length === text.length ? fold(text).indexOf(f) : -1; return at < 0 ? <>{text}</> : <>{text.slice(0, at)}<mark style={{ background: 'none', color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3, fontWeight: 750 }}>{text.slice(at, at + f.length)}</mark>{text.slice(at + f.length)}</>; };
type Who = '' | 'amigos' | 'eu'; type When = '' | '7' | '30' | '365';
type Tab = 'tudo' | 'pessoas' | 'publicacoes' | 'grupos' | 'mensagens';
export default function Search() {
  const [params, setParams] = useSearchParams(), [text, setText] = useState(params.get('q') ?? ''), q = useDeferredValue(text.trim()), [tab, setTab] = useState<Tab>('tudo'), [old, setOld] = useState(past.read), [answer, setAnswer] = useState<Out<'ask'>>(), [busy, setBusy] = useState(false), [who, setWho] = useState<Who>(''), [when, setWhen] = useState<When>(''), [more, setMore] = useState<string[]>([]), sieve = { ...(who && { who }), ...(when && { days: Number(when) }), ...(more.includes('media') && { media: true }), ...(more.includes('fresh') && { fresh: true }) }, sieved = Object.keys(sieve).length > 0;
  const { data: trends } = useGet('getTrends'), { data: people } = useGet('suggestPeople');
  const { data, error } = useGetIf(q, 'search', { q: q || '-', ...sieve }), { data: messages } = useGetIf(q.length > 1, 'searchMessages', { q: q || '-' }), show = (k: Tab) => tab === 'tudo' || tab === k, isQuestion = q.includes('?') || q.split(/\s+/).length > 3;
  useEffect(() => { const k = setTimeout(() => { setParams(q ? { q } : {}, { replace: true }); if (q.length > 2) setOld((l) => { const n = [q, ...l.filter((x) => !q.startsWith(x) && x !== q)].slice(0, 8); past.write(n); return n; }); }, 900); return () => clearTimeout(k); }, [q]);
  useEffect(() => setAnswer(undefined), [q]);
  const ask = async (e?: FormEvent) => { e?.preventDefault(); if (q.length < 3) return; setBusy(true); try { setAnswer(await rpc('ask', { q })); } catch (x) { toast((x as Error).message); } setBusy(false); };
  const none = data && !data.people.length && !data.posts.length && !data.groups.length && !data.tags.length && !data.events.length && !messages?.length;
  return (
    <Page title={t('Pesquisar')} above={<form role="search" onSubmit={ask} style={{ paddingTop: 16 }}><SearchField label={t('Pesquisar ou perguntar')} autoFocus value={text} maxLength={80} onChange={setText} /></form>} tabs={q ? [{ id: 'tudo', label: t('Tudo') }, { id: 'pessoas', label: t('Pessoas'), icon: UserRound }, { id: 'publicacoes', label: t('Publicações'), icon: FileText }, { id: 'grupos', label: t('Comunidades'), icon: UsersRound }, { id: 'mensagens', label: t('Mensagens'), icon: MessageCircle }] : undefined} tab={tab} onTab={setTab}>
      <Columns side={<Aside without={q ? undefined : 'tendencias'} />}>
        {!q && <>
          {old.length > 0 && <Card style={gap.on}><Pad><Heading action={<Button small variant="text" onClick={() => { past.write([]); setOld([]); }}>{t('Limpar')}</Button>}>{t('Pesquisas recentes')}</Heading></Pad><ul>{old.map((x) => <Row key={x} lead={<Icon as={History} />} title={x} onClick={() => setText(x)}><IconButton label={t('Esquecer {v}', { v: x })} icon={X} size={18} onClick={() => { const n = old.filter((o) => o !== x); past.write(n); setOld(n); }} /></Row>)}</ul></Card>}
          {!!trends?.length && <Card style={gap.on}><Pad><Heading>{t('Em alta')}</Heading></Pad><TrendRail trends={trends} /></Card>}
          {!!people?.length && <Card style={gap.on}><Pad><Heading>{t('Pessoas que talvez conheças')}</Heading></Pad><Rail>{people.slice(0, 12).map((p) => <PersonCard key={p.id} who={p} drop rail />)}</Rail></Card>}
          {!old.length && trends?.length === 0 && people?.length === 0 && <Card><Empty icon={Sparkles} title={t('Procura ou pergunta')}>{t('Escreve um nome, uma #etiqueta ou uma pergunta, como “quem recomenda um bom café em Braga?”.')}</Empty></Card>}
        </>}
        {q.length > 2 && tab === 'tudo' && (answer ? (
          <Card><Pad><Stack gap={12}><Line gap={8}><Icon as={Sparkles} /><Text kind="strong">{t('Resposta')}</Text><Tag>{answer.ai ? t('Escrita por IA') : t('Tirada das publicações')}</Tag></Line><Text>{answer.text}</Text>{answer.sources.length > 0 && <Stack gap={6}><Text kind="small">{t('Fontes')}</Text>{answer.sources.map((x) => <Go key={x.id} to={`/p/${x.id}`}><Text kind="muted"><strong>{x.who}:</strong> {x.text}</Text></Go>)}</Stack>}{answer.ai && <Text kind="small">{t('A IA pode enganar-se. Confirma nas fontes.')}</Text>}</Stack></Pad></Card>
        ) : isQuestion && !!data?.posts.length && <Card><Pad><Button icon={Sparkles} disabled={busy} onClick={() => void ask()}>{busy ? t('A procurar resposta…') : t('Responder com o que há na rede')}</Button></Pad></Card>)}
        {error && <Text>{error.message}</Text>}{q && !data && !error && <PostSkeleton count={1} />}
        {q && tab === 'publicacoes' && <Card><Pad><Stack gap={12}><Line between gap={12} wrap><Text kind="strong">{t('Nas publicações')}</Text>{sieved && <Button small variant="text" onClick={() => { setWho(''); setWhen(''); setMore([]); }}>{t('Tirar os filtros')}</Button>}</Line><Line gap={10} wrap><Select compact label={t('De quem')} value={who} onChange={setWho} options={[['', t('De toda a gente')], ['amigos', t('De amigos')], ['eu', t('Minhas')]]} /><Select compact label={t('De quando')} value={when} onChange={setWhen} options={[['', t('De sempre')], ['7', t('Desta semana')], ['30', t('Deste mês')], ['365', t('Deste ano')]]} /></Line><Chips label={t('Filtros')} value={more} onChange={(k) => setMore(more.includes(k) ? more.filter((x) => x !== k) : [...more, k])} options={[['media', t('Com imagem ou vídeo'), Image], ['fresh', t('Mais recentes primeiro'), Clock]]} /></Stack></Pad></Card>}
        {data?.maybe && !answer && <Card><Pad><Text>{t('Querias dizer')} <button type="button" onClick={() => setText(data.maybe!)} {...stylex.props(gap.pick)}>{data.maybe}</button>?</Text></Pad></Card>}
        {none && !answer && <Card><Empty icon={SearchX} title={t('Nada para “{q}”', { q })}>{t('Experimenta menos palavras ou outra forma de escrever.')}</Empty></Card>}
        {show('pessoas') && !!data?.people.length && <Card><Pad><Heading>{t('Pessoas')}</Heading></Pad><ul>{data.people.slice(0, tab === 'tudo' ? 4 : 40).map((p) => <PersonRow key={p.id} who={p} />)}</ul></Card>}
        {tab === 'tudo' && !!data?.tags.length && <Card><ul>{data.tags.slice(0, 4).map((x) => <Row key={x} lead={<Icon as={Hash} />} title={<Hit text={x} q={q} />} to={`/etiqueta/${encodeURIComponent(x)}`} />)}</ul></Card>}
        {show('grupos') && !!data?.groups.length && <Card><Pad><Heading>{t('Comunidades')}</Heading></Pad><ul>{data.groups.slice(0, tab === 'tudo' ? 3 : 30).map((g) => <GroupRow key={g.id} group={g} />)}</ul></Card>}
        {tab === 'tudo' && !!data?.events.length && <Card><Pad><Heading>{t('Eventos')}</Heading></Pad><ul>{data.events.slice(0, 3).map((e) => <Row key={e.id} lead={<Icon as={CalendarDays} />} title={<Hit text={e.name} q={q} />} sub={[fullDate(e.at), e.place].filter(Boolean).join(' · ')} to={`/eventos/${e.id}`} />)}</ul></Card>}
        {show('mensagens') && !!messages?.length && <Card><Pad><Heading>{t('Nas tuas conversas')}</Heading></Pad><ul>{messages.slice(0, tab === 'tudo' ? 3 : 40).map((m) => <Row key={m.message.id} lead={<Avatar who={m.chat.isGroup ? m.chat : m.chat.people[0] ?? m.chat} size={42} square={m.chat.isGroup} />} title={m.chat.name} sub={<><Hit text={m.message.text} q={q} /><br />{ago(m.message.at)}</>} to={`/mensagens/${m.chat.id}?em=${m.message.id}`} />)}</ul></Card>}
        {tab === 'mensagens' && messages && !messages.length && <Card><Empty icon={MessageCircle} title={t('Nada nas tuas conversas')}>{t('As conversas secretas não entram na pesquisa: nem o servidor as consegue ler.')}</Empty></Card>}
        {show('publicacoes') && !!data?.posts.length && <>{tab === 'tudo' && <Card><Pad><Heading action={<Button small variant="text" onClick={() => setTab('publicacoes')}>{sieved ? t('Mudar os filtros') : t('Filtrar')}</Button>}>{t('Publicações')}</Heading></Pad></Card>}{data.posts.map((p) => <PostCard key={p.id} post={p} />)}</>}<Grow />
      </Columns>
    </Page>
  );
}
