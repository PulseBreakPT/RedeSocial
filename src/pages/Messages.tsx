import './inbox.css';
import { CafeSlot } from '../features/CafeSlot';
import * as stylex from '@stylexjs/stylex';
import { ArrowDownWideNarrow, CalendarClock, CheckCheck, Coffee, EllipsisVertical, History, Link2, ListChecks, ListPlus, Lock, MessageCircle, MessagesSquare, Pencil, SquarePen, Star, Trash2, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useDo, useGet } from '../api/queries';
import { ChatDetails, openStarred } from '../features/ChatInfo';
import { newChat } from '../features/forms';
import { openScheduled } from '../features/chat-extras';
import { openCalls, openList, useListTools } from '../features/msg-extras';
import { useHabit, useWide } from '../lib/view';
import { byTime, isOpen, unlocked } from '../features/chat-lib';
import { AskCard, ChatRow, Invites, Notas, Pinned } from '../features/ChatRow';
import { ChatStart } from '../features/ChatStart';
import { INK } from '../features/ink';
import { Unlock } from '../features/chat-tools';
import { NextPlan, openCallLinks } from '../features/PlannedCalls';
import { Page, type Tab } from '../layout/Page';
import { t } from '../lib/i18n';
import { fold, plural } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Card, Empty, GoButton, hideOnPhone, IconButton } from '../ui/controls';
import { Menu, SearchField } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';

const MessageThread = lazy(() => import('../features/MessageThread'));

type Sort = 'recentes' | 'antigas' | 'porler' | 'nome';
const SORTS: [Sort, string][] = [['recentes', 'Mais recentes primeiro'], ['antigas', 'Mais antigas primeiro'], ['porler', 'Por ler primeiro'], ['nome', 'Por nome']];
/** `l:nome` é uma lista feita pela pessoa. */
type View = 'todas' | 'porler' | 'mencoes' | 'responder' | 'grupos' | 'pedidos' | 'arquivo' | 'trancadas' | `l:${string}`;
const s = stylex.create({
  inner: { minHeight: 0, display: 'flex', flexDirection: 'column', paddingInline: { default: 8, [bp.compact]: 0 }, paddingBottom: 0 }, innerThread: { paddingTop: { default: 12, [bp.compact]: 0 }, paddingBottom: 0 },
  frame: { flexGrow: 1, flexBasis: 0, minHeight: 0, display: 'grid', gridTemplateColumns: { default: 'clamp(300px, 34%, 420px) minmax(0, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: 'minmax(0, 1fr)', overflow: 'hidden' }, list: { display: 'flex', flexDirection: 'column', minHeight: 0, color: c.ink }, thread: { minHeight: 0 }, offCompact: { display: { default: null, [bp.compact]: 'none' } },
  flat: { borderRadius: { default: 16, [bp.phone]: 0 } }, wideOnly: { display: { default: null, [bp.compact]: 'none' } },
});
export default function Messages() {
  const roll = useRef<HTMLDivElement>(null);
  const { id } = useParams(), [params] = useSearchParams(), navigate = useNavigate(), { data: chats, error, refetch, isFetching } = useGet('getChats'), [view, setView] = useState<View>('todas'), [text, setText] = useState(''), open = unlocked.use(), readAll = useDo('readAll', { ok: t('Está tudo lido.') }), { data: later } = useGet('getScheduled'), /* A próxima chamada marcada fica por cima da lista: espera-se por ela, para a lista não saltar depois. */ planned = useGet('getPlans').isFetched, [sort, setSort] = useHabit<Sort>('conversas-ordem', 'recentes', ['recentes', 'antigas', 'porler', 'nome']), [picked, setPicked] = useState<string[]>(), many = useDo('manyChats', { done: () => setPicked(undefined) }), lost = useListTools(() => setView('todas'));
  /** Outra vista começa sempre pelo topo. */
  useEffect(() => { if (roll.current) roll.current.scrollTop = 0; }, [view]);
  const main = chats?.filter((x) => !x.request && !x.archived && !x.locked), n = { porler: main?.filter((x) => x.unread > 0).length ?? 0, mencoes: main?.reduce((k, x) => k + (x.mentions ?? 0), 0) ?? 0, responder: main?.filter((x) => x.owed).length ?? 0, pedidos: chats?.filter((x) => x.request).length ?? 0, arquivo: chats?.filter((x) => x.archived && !x.locked).length ?? 0, trancadas: chats?.filter((x) => x.locked).length ?? 0 };
  const lists = [...new Set((main ?? []).flatMap((x) => x.lists))], mine = view.startsWith('l:') ? view.slice(2) : '';
  const raw = (view === 'pedidos' ? chats?.filter((x) => x.request) : view === 'arquivo' ? chats?.filter((x) => x.archived && !x.locked) : view === 'trancadas' ? chats?.filter((x) => x.locked) : main?.filter((x) => (view === 'porler' ? x.unread > 0 : view === 'mencoes' ? x.mentioned : view === 'responder' ? !!x.owed : view === 'grupos' ? x.isGroup : mine ? x.lists.includes(mine) : true)))?.filter((x) => fold(`${x.name} ${x.people.map((p) => p.name).join(' ')}`).includes(fold(text))), list = raw && sort !== 'recentes' ? [...raw].sort((a, b) => (sort === 'nome' ? a.name.localeCompare(b.name, 'pt') : sort === 'antigas' ? (a.last?.at ?? 0) - (b.last?.at ?? 0) : Number(b.unread > 0) - Number(a.unread > 0))) : raw, flip = (k: string) => setPicked((l) => (l?.includes(k) ? l.filter((x) => x !== k) : [...l ?? [], k])), act = (what: 'arquivar' | 'desarquivar' | 'silenciar' | 'ouvir' | 'ler') => picked?.length && many.mutate({ ids: picked, do: what }, { onSuccess: (r) => toast(plural(r.n, 'conversa tratada.', 'conversas tratadas.')) }), gate = view === 'trancadas' && !isOpen(open);
  const [aside, setAside] = useHabit<'sim' | 'nao'>('conversa-detalhes', 'sim', ['sim', 'nao']), roomy = useWide(1280), wide = useWide(761), third = !!id && roomy && aside === 'sim', chosen = chats?.filter((x) => picked?.includes(x.id)) ?? [], quiet = chosen.length > 0 && chosen.every((k) => k.muted);
  // As fixadas têm sítio próprio no topo. O resto arruma-se por alturas, menos quando se pede outra ordem.
  const plain = view === 'todas' && !text && !picked, fixed = plain ? list?.filter((x) => x.pinned) ?? [] : [], rest = fixed.length ? list!.filter((x) => !x.pinned) : list, blocks = rest && (sort === 'recentes' && !text ? byTime(rest) : [['', rest] as const]);
  const rows = (l: NonNullable<typeof list>) => <ul data-linhas-caixa>{l.map((x) => <ChatRow key={x.id} chat={x} on={x.id === id} pick={picked && { on: picked.includes(x.id), flip: () => flip(x.id) }} />)}</ul>;
  const extras = <Menu label={t('Mais opções das mensagens')} icon={EllipsisVertical} items={() => [{ label: t('Marcar tudo como lido'), icon: CheckCheck, run: () => readAll.mutate(undefined) }, { label: t('Café?'), note: t('Pergunta a quem quiseres, sem combinar nada antes'), icon: Coffee, run: () => void import('../features/Cafe').then((m) => m.openCafe()) }, { label: t('Mensagens agendadas'), icon: CalendarClock, ...(later?.length && { note: plural(later.length, 'à espera', 'à espera') }), run: () => openScheduled() }, { label: t('Mensagens com estrela'), icon: Star, run: openStarred }, { label: t('Chamadas por ligação'), icon: Link2, run: openCallLinks }, { label: t('Histórico de chamadas'), icon: History, run: openCalls }]} />, start = () => newChat((k) => void navigate(`/mensagens/${k}`));
  const tools = <><IconButton label={t('Mensagens com estrela')} icon={Star} style={hideOnPhone} onClick={openStarred} />{extras}<Button variant="primary" icon={SquarePen} onClick={start}>{t('Nova conversa')}</Button></>, tabs: Tab<View>[] = [{ id: 'todas', label: t('Todas'), icon: MessagesSquare }, { id: 'porler', label: t('Por ler'), count: n.porler }, ...(n.mencoes || view === 'mencoes' ? [{ id: 'mencoes' as const, label: t('Menções'), count: n.mencoes }] : []), ...(n.responder || view === 'responder' ? [{ id: 'responder' as const, label: t('Por responder'), count: n.responder }] : []), { id: 'grupos', label: t('Grupos') }, ...lists.map((k) => ({ id: `l:${k}` as const, label: k })), ...(n.pedidos || view === 'pedidos' ? [{ id: 'pedidos' as const, label: t('Pedidos'), count: n.pedidos }] : []), ...(n.arquivo || view === 'arquivo' ? [{ id: 'arquivo' as const, label: t('Arquivo') }] : []), ...(n.trancadas || view === 'trancadas' ? [{ id: 'trancadas' as const, label: t('Trancadas'), icon: Lock }] : [])];
  return (
    <Page title={t('Mensagens')} actions={tools} tabs={tabs} tab={view} onTab={(v: View) => setView(v)} hideHead={!!id} bare style={[s.inner, !!id && s.innerThread]}>
      <Card data-peca="caixa" style={[s.frame, !!id && s.flat]} data-tres={third ? '' : undefined}>
        <div data-caixa {...stylex.props(wide && deckTheme, s.list, !!id && s.offCompact)}>
          <div data-topo-caixa {...stylex.props(deckTheme)} style={INK}>
            <div className="i-topo"><h1>{t('Mensagens')}</h1>{extras}<IconButton label={t('Nova conversa')} icon={SquarePen} onClick={start} /></div>
            <div className="i-procura"><SearchField label={t('Procurar conversa')} value={text} onChange={setText} /><Menu label={t('Ordenar e arrumar')} icon={ArrowDownWideNarrow} items={[...SORTS.map(([id2, label]) => ({ label: t(label), on: sort === id2, run: () => setSort(id2) })), !!list?.length && !gate && view !== 'pedidos' && { label: picked ? t('Deixar de escolher') : t('Escolher várias'), icon: ListChecks, run: () => setPicked(picked ? undefined : []) }, { label: t('Nova lista'), icon: ListPlus, run: () => openList(undefined, (k) => setView(`l:${k}`)) }, !!mine && { label: t('Editar a lista {name}', { name: mine }), icon: Pencil, run: () => openList(mine, (k) => setView(`l:${k}`)) }, !!mine && { label: t('Apagar a lista {name}', { name: mine }), icon: Trash2, danger: true, run: () => void lost.drop(mine) }]} /></div>
            <div className="i-vistas" role="group" aria-label={t('Que conversas mostrar')}>{tabs.map((k) => <button key={k.id} type="button" aria-pressed={view === k.id} onClick={() => setView(k.id)}>{k.label}{!!k.count && <b>{k.count}</b>}</button>)}</div>
            {plain && <Notas />}
          </div>
          {picked && <div className="i-escolha" style={INK} role="toolbar" aria-label={t('Conversas escolhidas')}><IconButton label={t('Deixar de escolher')} icon={X} onClick={() => setPicked(undefined)} /><strong role="status">{picked.length ? t('{n} escolhidas', { n: picked.length }) : t('Toca nas conversas')}</strong><div><Button small disabled={!picked.length} onClick={() => act('ler')}>{t('Marcar como lidas')}</Button><Button small disabled={!picked.length} onClick={() => act(quiet ? 'ouvir' : 'silenciar')}>{quiet ? t('Voltar a avisar') : t('Silenciar')}</Button><Button small disabled={!picked.length} onClick={() => act(view === 'arquivo' ? 'desarquivar' : 'arquivar')}>{view === 'arquivo' ? t('Tirar do arquivo') : t('Arquivar')}</Button></div></div>}
          <div ref={roll} data-lista-conversas style={INK}>{plain && <Invites />}{error ? <Empty icon={MessageCircle} title={t('Não deu para abrir')} action={<Button disabled={isFetching} onClick={() => void refetch({ cancelRefetch: false })}>{t('Tentar outra vez')}</Button>}><span role="alert">{error.message}</span></Empty> : !list || !planned ? <RowsSkeleton /> : gate ? <Unlock /> : list.length ? view === 'pedidos' ? <ul className="i-pedidos">{list.map((x) => <AskCard key={x.id} chat={x} on={x.id === id} />)}</ul> : <>{plain && <><NextPlan /><CafeSlot /></>}{fixed.length > 0 && <Pinned list={fixed} at={id} />}{blocks?.map(([name, l]) => (blocks.length > 1 || fixed.length > 0) && name ? <section key={name} aria-label={name}><h2 className="i-altura">{name}</h2>{rows(l)}</section> : <div key={name}>{rows(l)}</div>)}</> : <Empty icon={MessageCircle} title={text ? t('Não tens conversas com esse nome') : view === 'porler' ? t('Não te falta ler nada') : view === 'responder' ? t('Já respondeste a toda a gente') : view === 'mencoes' ? t('Já viste onde falaram de ti') : t('Ainda não tens conversas')} action={text.trim().length > 1 ? <GoButton to={`/pesquisa?q=${encodeURIComponent(text.trim())}&ver=mensagens`}>{t('Procurar no que foi dito')}</GoButton> : ['porler', 'responder', 'mencoes'].includes(view) ? <Button onClick={() => setView('todas')}>{t('Ver todas')}</Button> : view === 'todas' ? <Button variant="primary" icon={SquarePen} onClick={start}>{t('Nova conversa')}</Button> : undefined} />}</div>
        </div>
        <div data-pagina-conversa data-nenhuma={id ? undefined : ''} {...stylex.props(s.thread, !id && s.wideOnly)}>{id ? <Suspense fallback={<div className="b-folha"><RowsSkeleton /></div>}><MessageThread key={id} id={id} at={params.get('em')} side={roomy ? third : undefined} info={() => { if (innerWidth < 1280) return false; setAside(aside === 'sim' ? 'nao' : 'sim'); return true; }} /></Suspense> : <ChatStart start={start} />}</div>
        {third && <aside className="x-lado" aria-label={t('Detalhes da conversa')}><ChatDetails key={id} id={id} side onClose={() => {}} /></aside>}
      </Card>
    </Page>
  );
}
