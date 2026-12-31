import { seeksHelp } from '../../core/palavras';
import { seek } from '../../core/sinais';
import { Care, TITLE } from '../features/Amparo';
import { When } from '../ui/When';
import { Subjects } from '../features/Subjects';
import { Club, Clubs } from '../features/rows';
import { useView } from '../lib/view';
import * as stylex from '@stylexjs/stylex';
import { Quote, Search as SearchIcon, Bookmark, BookmarkCheck, CalendarDays, Clapperboard, Clock, FileText, Hash, History, Image, MessageCircle, SearchX, UserRound, UsersRound, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigationType, useSearchParams } from 'react-router';
import { rpc, type Out } from '../api/backend';
import { useGet, useGetIf } from '../api/queries';
import { Near } from '../features/Near';
import '../features/trending.css';
import { INK } from '../features/ink';
import { groupCrowd, groupKind } from '../features/groupWords';
import { JoinButton } from '../features/join';
import { Aside, PersonRow } from '../features/people';
import { Achado, arrows, Enquanto, Nada } from '../features/pessoas/Procura';
import { paints, useRealce } from '../features/pessoas/realce';
import { PostCard } from '../features/PostCard';
import { pickPeople } from '../features/pick';
import { Columns, Failed, Found } from '../features/PostList';
import { t } from '../lib/i18n';
import {useRemoteTerm} from '../lib/remoteSearch';
import { past, savedSearches as stored } from '../lib/past';
import { ago, fold, fullDate, plural, shortDay } from '../lib/util';
import { c } from '../theme/tokens.stylex';
import { Page } from '../layout/Page';
import { Avatar, Button, Card, Empty, Go, GoButton, Heading, Icon, IconButton } from '../ui/controls';
import { Filters } from '../ui/Filters';
import { Chips, Grow, Line, Pad, Row, SearchField, Select, Sr, Stack, Tag, Text } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { Portas } from '../features/montra/descobrir';
import '../features/plus.css';

/** Com o ano, quando não é o de agora. */
const day = (ts: number) => (new Date(ts).getFullYear() === new Date().getFullYear() ? shortDay(ts) : `${shortDay(ts)} de ${new Date(ts).getFullYear()}`);
const gap = stylex.create({ on: { paddingBottom: 24 }, pick: { color: c.link, fontWeight: 700, minHeight: 44 } });
/** Marca, no resultado, a palavra que se procurou, quando o navegador não sabe pintar por cima. */
const Hit = ({ text, q }: { text: string; q: string }) => { if (paints()) return <>{text}</>; const f = fold(q).replace(/^[@#]/, ''), at = f && fold(text).length === text.length ? fold(text).indexOf(f) : -1; return at < 0 ? <>{text}</> : <>{text.slice(0, at)}<mark style={{ background: 'none', color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3, fontWeight: 700 }}>{text.slice(at, at + f.length)}</mark>{text.slice(at + f.length)}</>; };
type Who = '' | 'amigos' | 'eu'; type When = '' | '7' | '30' | '365' | 'entre';
type Tab = 'tudo' | 'pessoas' | 'publicacoes' | 'fotos' | 'videos' | 'grupos' | 'eventos' | 'etiquetas' | 'mensagens';
const TABS = ['tudo', 'pessoas', 'publicacoes', 'fotos', 'videos', 'grupos', 'eventos', 'etiquetas', 'mensagens'] as const;
const dayStart = (v: string) => new Date(`${v}T00:00`).getTime(), DATE = /^\d{4}-\d\d-\d\d$/;
const ASKS = ['Quem recomenda um bom café em Braga?', 'O que há para fazer este fim de semana?', 'Que comboio apanho para o Pocinho?'];
/** Com o foco já nos resultados, as setas continuam a andar por eles. */
function Setas({ box }: { box: () => HTMLElement | null | undefined }) { useEffect(() => { const on = (e: KeyboardEvent) => { if ((e.target as Element).closest?.('[data-corpo]')) arrows(e, box); }; addEventListener('keydown', on); return () => removeEventListener('keydown', on); }); return null; }
export default function Search() {
  const [params, setParams] = useSearchParams(), [text, setText] = useState(params.get('q') ?? ''), q = text.trim(), remoteQ=useRemoteTerm(q), [tab, setTab] = useView<Tab>('ver', 'tudo', TABS), [old, setOld] = useState(past.read), [answerFor, setAnswer] = useState<{ q: string; result: Out<'ask'> }>(), [busy, setBusy] = useState(false), [who, setWho] = useView<Who>('de', '', ['', 'amigos', 'eu']), [when, setWhen] = useView<When>('quando', '', ['', '7', '30', '365', 'entre']), [from, setFrom] = useView<string>('desde', ''), [to, setTo] = useView<string>('ate', ''), [by, setBy] = useView<string>('por', ''), [club, setClub] = useView<string>('grupo', ''), [keep, setKeep] = useState(stored.read), { data: clubs } = useGet('getGroups'), how = useNavigationType(), [more, setMore] = useState<string[]>([]), sieve = { ...(who && { who }), ...(when && when !== 'entre' && { days: Number(when) }), ...(when === 'entre' && DATE.test(from) && { from: dayStart(from) }), ...(when === 'entre' && DATE.test(to) && { to: dayStart(to) + 864e5 }), ...(by && { by }), ...(club && { group: club }), ...(more.includes('media') && { media: true }), ...(more.includes('fresh') && { fresh: true }) }, sieved = Object.keys(sieve).length > 0;
  // «Fotos da Inês em agosto»: a altura e o que se quer ver passam a filtros, à vista e com volta atrás. O que se escolher à mão manda mais.
  const [whole, setWhole] = useState(''), sought = useMemo(() => (whole === q ? undefined : seek(q, Date.now())), [q, whole]), term = sought?.q ?? q, dated = !!sought?.from && !when, wanted = { q: term || '-', ...sieve, ...(dated && { from: sought.from!, to: sought.to! }), ...(sought?.kind && { kind: sought.kind }) }, worry = seeksHelp(q);
  const { data: folk } = useGet('getPeople'), known = (x: string) => { const p = folk?.find((k) => fold(k.name) === fold(x) || `@${k.handle}` === x); return p && <Avatar who={p} size={40} />; };
  const { data: trends } = useGet('getTrends'), { data: people } = useGet('suggestPeople');
  const { data: writer } = useGetIf(by, 'getProfile', { who: by || '-' }), result=useGetIf(remoteQ, 'search', remoteQ?wanted:{q:'-'}), chatResult=useGetIf((remoteQ?.length??0)>1, 'searchMessages', { q: remoteQ || '-' }), data=remoteQ?result.data:undefined,error=remoteQ?result.error:undefined,refetch=result.refetch,messages=(remoteQ?.length??0)>1?chatResult.data:undefined, show = (k: Tab) => tab === 'tudo' || tab === k, isQuestion = !worry && (q.includes('?') || q.split(/\s+/).length > 3);
  useEffect(() => { const k = setTimeout(() => { if (q.length > 2 && !seeksHelp(q)) setOld((l) => { const n = [q, ...l.filter((x) => !q.startsWith(x) && x !== q)].slice(0, 8); return past.write(n); }); }, 900); return () => clearTimeout(k); }, [q]);
  // O que coincide acende-se em todos os resultados, também nas publicações.
  const mark = useRef<HTMLElement>(null), form = useRef<HTMLFormElement>(null), box = () => form.current?.querySelector<HTMLElement>('input'); useRealce(mark, q && !worry ? term : '');
  /** Dois filtros de uma vez: o endereço só se escreve uma. */
  const only = (k: string) => setParams((old) => { const next = new URLSearchParams(old); next.set('ver', k === 'fotos' ? 'fotos' : 'publicacoes'); if (k === 'amigos') next.set('de', 'amigos'); if (k === '7') next.set('quando', '7'); return next; }, { replace: true });
  const sequence = useRef(0), answer = answerFor?.q === q ? answerFor.result : undefined;
  useEffect(() => { sequence.current++; setAnswer(undefined); setBusy(false); return () => { sequence.current++; }; }, [q]);
  // O que se procura fica no endereço: abrir um resultado e voltar cai na mesma pesquisa. Ao voltar, manda o endereço; ao escrever, manda o campo.
  const asked = params.get('q') ?? '';
  useEffect(() => { if (how !== 'REPLACE') setText(asked); }, [asked, how]);
  useEffect(() => { const k = setTimeout(() => { if ((seeksHelp(q) ? '' : q) !== asked) setParams((old) => { const next = new URLSearchParams(old); if (q && !seeksHelp(q)) next.set('q', q); else next.delete('q'); return next; }, { replace: true, preventScrollReset: true }); }, 300); return () => clearTimeout(k); /* só quando se escreve */ // eslint-disable-next-line
  }, [q]);
  const ask = async (e?: FormEvent) => { e?.preventDefault(); if (q.length < 3 || seeksHelp(q)) return; const request = ++sequence.current; setBusy(true); try { const result = await rpc('ask', { q }); if (request === sequence.current) setAnswer({ q, result }); } catch (x) { if (request === sequence.current) toast((x as Error).message); } finally { if (request === sequence.current) setBusy(false); } };
  const chatWanted = q.length > 1, chatError = chatWanted && remoteQ ? chatResult.error : undefined, chatPending = chatWanted && !messages && !chatError;
  const anyResults = !!(data?.people.length || data?.total || data?.groups.length || data?.tags.length || data?.events.length || messages?.length);
  // Uma pesquisa incompleta ou falhada não significa que não existam resultados.
  const none = data && !error && !chatPending && !chatError && !anyResults;
  const found: Record<Exclude<Tab, 'tudo'>, number> = { pessoas: data?.people.length ?? 0, publicacoes: data?.total ?? 0, fotos: data?.photos ?? 0, videos: data?.videos ?? 0, eventos: data?.events.length ?? 0, etiquetas: data?.tags.length ?? 0, grupos: data?.groups.length ?? 0, mensagens: messages?.length ?? 0 }, here = tab === 'tudo' || !data ? undefined : found[tab], clean = () => { setParams((old) => { const next = new URLSearchParams(old); for (const k of ['de', 'quando', 'desde', 'ate', 'por', 'grupo']) next.delete(k); return next; }, { replace: true, preventScrollReset: true }); setMore([]); };
  const count = tab === 'tudo' ? found.pessoas + found.publicacoes + found.grupos + found.eventos + found.etiquetas + found.mensagens : found[tab];
  const status = !q || error || (chatError && show('mensagens')) ? '' : tab === 'mensagens' && !chatWanted ? t('Escreve pelo menos dois caracteres para pesquisar mensagens.') : !remoteQ || !data || (show('mensagens') && chatPending) ? t('A pesquisar…') : count ? `${plural(count, 'resultado disponível', 'resultados disponíveis')}.` : t(tab === 'tudo' ? 'Nenhum resultado encontrado.' : 'Nenhum resultado neste separador.');
  const posts = tab === 'publicacoes' || tab === 'fotos' || tab === 'videos', all = (k: Tab, shown: number, n: number) => tab === 'tudo' && n > shown && <Button small variant="text" onClick={() => { setTab(k); scrollTo({ top: 0 }); }}>{t('Ver todos')}</Button>;
  // Quando um nome começa pelo que se escreveu, é quase sempre isso que se procura: vem à frente e em grande.
  const start = (name: string) => fold(name).split(' ').some((w) => w.startsWith(fold(term.replace(/^@/, '').trim()))), best = tab === 'tudo' && term.length > 1 ? data : undefined, near = best?.people.find((p) => start(p.name) || fold(p.handle).startsWith(fold(term.replace(/^@/, '')))), gang = near ? undefined : best?.groups.find((g) => start(g.name)), top = near ? { p: near, g: undefined } : gang ? { p: undefined, g: gang } : undefined;
  return (
    <Page title={t('Pesquisar')} above={<form ref={form} role="search" onSubmit={ask} onKeyDown={(e) => arrows(e, box)} style={{ paddingTop: 16 }}><SearchField label={t('Pesquisar ou perguntar')} autoFocus value={text} maxLength={80} onChange={setText} /></form>} tabs={q ? [{ id: 'tudo', label: t('Tudo') }, { id: 'pessoas', label: t('Pessoas'), icon: UserRound, count: found.pessoas }, { id: 'publicacoes', label: t('Publicações'), icon: FileText, count: found.publicacoes }, { id: 'fotos', label: t('Fotografias'), icon: Image, count: found.fotos }, { id: 'videos', label: t('Vídeos'), icon: Clapperboard, count: found.videos }, { id: 'grupos', label: t('Comunidades'), icon: UsersRound, count: found.grupos }, { id: 'eventos', label: t('Eventos'), icon: CalendarDays, count: found.eventos }, { id: 'etiquetas', label: t('Etiquetas'), icon: Hash, count: found.etiquetas }, { id: 'mensagens', label: t('Mensagens'), icon: MessageCircle, count: found.mensagens }] : undefined} tab={tab} onTab={setTab} tabEnd={q.length > 2 && !worry ? <IconButton label={keep.includes(q) ? t('Deixar de guardar esta pesquisa') : t('Guardar esta pesquisa')} icon={keep.includes(q) ? BookmarkCheck : Bookmark} aria-pressed={keep.includes(q)} onClick={() => { const n = keep.includes(q) ? keep.filter((k) => k !== q) : [q, ...keep].slice(0, 20); setKeep(stored.write(n)); toast(n.includes(q) ? t('Guardada nesta sessão do separador.') : t('Já não está guardada.')); }} /> : undefined}>
      <Columns side={<Aside without={q ? undefined : 'tendencias'} />}>
        <i ref={mark} hidden /><Setas box={box} /><Sr><span role="status" aria-atomic="true">{status}</span></Sr>
        {!q && <>
          {keep.length > 0 && <Card style={gap.on}><Pad><Heading>{t('Pesquisas guardadas')}</Heading></Pad><ul>{keep.map((x) => <Row key={x} lead={<Icon as={Bookmark} />} title={x} onClick={() => setText(x)}><IconButton label={t('Deixar de guardar {v}', { v: x })} icon={X} size={18} onClick={() => { const n = keep.filter((o) => o !== x); stored.write(n); setKeep(n); }} /></Row>)}</ul></Card>}
          {old.length > 0 && <Card style={gap.on}><Pad><Heading action={<Button small variant="text" onClick={() => { past.write([]); setOld([]); }}>{t('Limpar')}</Button>}>{t('Pesquisas recentes')}</Heading></Pad><ul>{old.map((x) => <Row key={x} lead={known(x) ?? <Icon as={History} />} title={x} onClick={() => setText(x)}><IconButton label={t('Esquecer {v}', { v: x })} icon={X} size={18} onClick={() => { const n = old.filter((o) => o !== x); past.write(n); setOld(n); }} /></Row>)}</ul></Card>}
          <div style={{ padding: '16px 8px 0' }}><Near small title={t('Estão por cá agora')} /></div>
          <Portas ask={setText} />
          {!!trends?.length && <Card><Pad><Heading>{t('Em alta')}</Heading></Pad><ol className="x-temas x-alta" style={INK}>{trends.slice(0, 8).map((x) => <li key={x.tag}><Go to={`/etiqueta/${encodeURIComponent(x.tag)}`}><b>#{x.tag}</b><small aria-label={plural(x.posts, 'publicação', 'publicações')}>{x.posts}</small></Go></li>)}</ol></Card>}
          <Card><Pad><Heading>{t('Ou pergunta ao Lusorae')}</Heading></Pad><div className="a-perguntas" style={INK}>{ASKS.map((x) => <button key={x} type="button" onClick={() => setText(t(x))}><Icon as={SearchIcon} size={18} />{t(x)}</button>)}</div></Card>
          {!!people?.length && <Card style={gap.on}><Pad><Heading action={<GoButton small variant="text" to="/amigos?ver=sugestoes">{t('Ver todas')}</GoButton>}>{t('Se calhar conheces')}</Heading></Pad><ul>{people.slice(0, 4).map((p) => <PersonRow key={p.id} who={p} />)}</ul></Card>}
          <Card><Pad><Heading action={<GoButton small variant="text" to="/explorar">{t('Explorar')}</GoButton>}>{t('Ou escolhe um assunto')}</Heading></Pad><Subjects slim title={t('Assuntos')} /></Card>
          {!old.length && trends?.length === 0 && people?.length === 0 && <Card><Empty icon={UserRound} title={t('O que procuras?')}>{t('Escreve um nome, uma #etiqueta ou uma pergunta, como “quem recomenda um bom café em Braga?”.')}</Empty></Card>}
        </>}
        {worry && <Card><Pad><Stack gap={12}><Heading>{TITLE(worry)}</Heading><Care kind={worry} /></Stack></Pad></Card>}
        {sought && <Card><Pad><Line between gap={12}><Text kind="muted">{sought.kind === 'foto' ? t('Só fotografias') : sought.kind === 'video' ? t('Só vídeos') : t('Só publicações')}{dated && `, ${sought.to! - sought.from! < 1.1 * 864e5 ? t('de {a}', { a: shortDay(sought.from!) }) : t('de {a} a {b}', { a: day(sought.from!), b: day(sought.to! - 1) })}`}</Text><Button small variant="text" aria-label={t('Procurar tal como escrevi')} onClick={() => setWhole(q)}>{t('Desfazer')}</Button></Line></Pad></Card>}
        {q.length > 2 && tab === 'tudo' && (answer ? (
          <Card><Pad><Stack gap={12}><Line gap={8}><Icon as={Quote} /><Text kind="strong">{t('Resposta')}</Text><Tag>{answer.ai ? t('Escrita por IA') : t('Extraída das publicações')}</Tag></Line><Text>{answer.text}</Text>{answer.sources.length > 0 && <Stack gap={8}><Text kind="small">{t('Fontes')}</Text>{answer.sources.map((x) => <Go key={x.id} to={`/p/${x.id}`}><Text kind="muted"><strong>{x.who}:</strong> {x.text}</Text></Go>)}</Stack>}<Text kind="small">{t('Confirma sempre nas publicações originais. A pesquisa é processada no Lusorae sem envio da pergunta ou das fontes a um serviço externo de IA.')}</Text></Stack></Pad></Card>
        ) : isQuestion && !!data?.posts.length && <Card><Pad><Button icon={Quote} disabled={busy} onClick={() => void ask()}>{busy ? t('Deixa cá ver…') : t('Responder com o que se diz no Lusorae')}</Button></Pad></Card>)}
        {error && <Failed error={error} retry={() => void refetch()} />}{q && !data && !error && <>{!worry && (tab === 'tudo' || tab === 'pessoas') && <Enquanto q={term} people={folk} groups={clubs} />}<PostSkeleton count={1} /></>}
        {q && posts && <Card><Pad><Stack gap={12}><Line between gap={12} wrap><Text kind="strong">{t('Nas publicações')}</Text>{sieved && <Button small variant="text" onClick={clean}>{t('Tirar os filtros')}</Button>}</Line><Filters><Select compact label={t('De quem')} value={who} onChange={setWho} options={[['', t('De toda a gente')], ['amigos', t('De amigos')], ['eu', t('Minhas')]]} /><Select compact label={t('De quando')} value={when} onChange={setWhen} options={[['', t('De sempre')], ['7', t('Desta semana')], ['30', t('Deste mês')], ['365', t('Deste ano')], ['entre', t('Entre duas datas')]]} />{!!clubs?.some((g) => g.joined) && <Select compact label={t('De que comunidade')} value={club} onChange={setClub} options={[['', t('Em todo o lado')], ...clubs.filter((g) => g.joined).map((g) => [g.id, g.name] as const)]} />}<Button small icon={by ? X : UserRound} onClick={() => (by ? setBy('') : pickPeople({ title: t('Só de quem?'), yes: t('Filtrar'), min: 1, max: 1, onDone: ([p]) => p && setBy(p) }))}>{by ? t('Só de {name}', { name: writer?.name ?? '…' }) : t('De uma pessoa')}</Button></Filters>{when === 'entre' && <Line gap={12} wrap><When label={t('Desde')} kind="dia" value={from} max={to || undefined} onChange={(e) => setFrom(e)} /><When label={t('Até')} kind="dia" value={to} min={from || undefined} onChange={(e) => setTo(e)} /></Line>}<Chips label={t('Filtros')} value={more} onChange={(k) => setMore(more.includes(k) ? more.filter((x) => x !== k) : [...more, k])} options={[...(tab === 'publicacoes' ? [['media', t('Com imagem ou vídeo'), Image] as const] : []), ['fresh', t('Mais recentes primeiro'), Clock]]} /></Stack></Pad></Card>}
        {data?.maybe && !answer && !worry && <Card><Pad><Text>{t('Querias dizer')} <button type="button" onClick={() => setText(data.maybe!)} {...stylex.props(gap.pick)}>{data.maybe}</button>?</Text></Pad></Card>}
        {!error && !none && here === 0 && (!chatPending || anyResults) && tab !== 'mensagens' && <Card><Empty icon={SearchX} title={t('Aqui não encontrámos nada para “{q}”', { q })} action={sieved ? <Button onClick={clean}>{t('Tirar os filtros')}</Button> : <Button onClick={() => setTab('tudo')}>{t('Ver tudo o que há')}</Button>}>{sieved ? t('Se calhar são os filtros que estão a esconder o que procuras.') : anyResults ? t('Mas há resultados nos outros separadores.') : t('Tenta com menos palavras ou escreve de outra maneira.')}</Empty></Card>}
        {none && !answer && !worry && <Nada q={q} set={setText} />}
        {top && <Card><Pad><Heading>{t('O mais parecido')}</Heading></Pad>{top.p ? <Achado who={top.p} /> : <div className="x-melhor"><Clubs><Club group={top.g!} /></Clubs></div>}</Card>}
        {show('pessoas') && !!data?.people.length && !(top?.p && data.people.length === 1) && <Card><Pad><Heading action={all('pessoas', 4, data.people.length)}>{t('Pessoas')}</Heading></Pad><ul>{data.people.filter((p) => p !== top?.p).slice(0, tab === 'tudo' ? 4 : 40).map((p) => <PersonRow key={p.id} who={p} />)}</ul></Card>}
        {show('etiquetas') && !!data?.tags.length && <Card><Pad><Heading action={all('etiquetas', 4, data.tags.length)}>{t('Etiquetas')}</Heading></Pad><ul>{data.tags.slice(0, tab === 'tudo' ? 4 : 60).map((x) => <Row key={x} lead={<Icon as={Hash} />} title={<Hit text={x} q={term} />} to={`/etiqueta/${encodeURIComponent(x)}`} />)}</ul></Card>}
        {show('grupos') && !!data?.groups.length && !(top?.g && data.groups.length === 1) && <Card><Pad><Heading action={all('grupos', 3, data.groups.length)}>{t('Comunidades')}</Heading></Pad><ul>{data.groups.filter((g) => g !== top?.g).slice(0, tab === 'tudo' ? 3 : 30).map((g) => <Row key={g.id} lead={<Avatar who={g} size={48} square />} title={g.name} sub={<>{groupKind(g)}, {groupCrowd(g)}</>} to={`/grupos/${g.id}`}><JoinButton group={g} small /></Row>)}</ul></Card>}
        {show('eventos') && !!data?.events.length && <Card><Pad><Heading action={all('eventos', 3, data.events.length)}>{t('Eventos')}</Heading></Pad><ul>{data.events.slice(0, tab === 'tudo' ? 3 : 60).map((e) => <Row key={e.id} lead={<Icon as={CalendarDays} />} title={<Hit text={e.name} q={term} />} sub={[e.over && t('Já passou'), fullDate(e.at), e.place].filter(Boolean).join(', ')} to={`/eventos/${e.id}`} />)}</ul></Card>}
        {show('mensagens') && !!messages?.length && <Card><Pad><Heading action={all('mensagens', 3, messages.length)}>{t('Nas tuas conversas')}</Heading></Pad><ul>{messages.slice(0, tab === 'tudo' ? 3 : 40).map((m) => <Row key={m.message.id} lead={<Avatar who={m.chat.isGroup ? m.chat : m.chat.people[0] ?? m.chat} size={40} square={m.chat.isGroup} />} title={m.chat.name} sub={<><Hit text={m.message.text} q={q} /><br />{ago(m.message.at)}</>} to={`/mensagens/${m.chat.id}?em=${m.message.id}`} />)}</ul></Card>}
        {show('mensagens') && chatError && <Failed error={chatError} retry={() => void chatResult.refetch()} busy={chatResult.isFetching} />}
        {tab === 'mensagens' && !chatError && messages && !messages.length && <Card><Empty icon={MessageCircle} title={t('Não há nada nas tuas conversas')}>{t('As conversas secretas não entram na pesquisa. Nem nós as conseguimos ler.')}</Empty></Card>}
        {tab === 'tudo' && !!data?.posts.length && <><Card><Pad><Heading action={<Button small variant="text" onClick={() => setTab('publicacoes')}>{sieved ? t('Mudar os filtros') : t('Filtrar')}</Button>}>{t('Publicações')}</Heading>{data.total > 3 && !sieved && <div style={{ paddingTop: 12 }}><Chips row label={t('Só estas publicações')} value={undefined} onChange={only} options={[['amigos', t('De amigos')], ['7', t('Desta semana')], ...(found.fotos ? [['fotos', t('Com fotografia')] as [string, string]] : [])]} /></div>}</Pad></Card>{data.posts.map((p) => <PostCard key={p.id} post={p} />)}{data.total > data.posts.length && <Pad><Button full onClick={() => { setTab('publicacoes'); scrollTo({ top: 0 }); }}>{t('Ver as {n} publicações', { n: data.total })}</Button></Pad>}</>}{posts && q && data && !none && here !== 0 && <Found key={JSON.stringify([tab, wanted])} input={{ ...wanted, ...(tab === 'fotos' && { kind: 'foto' as const }), ...(tab === 'videos' && { kind: 'video' as const }) }} empty={null} />}<Grow />
      </Columns>
    </Page>
  );
}
