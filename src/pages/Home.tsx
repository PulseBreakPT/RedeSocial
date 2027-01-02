import {sessionState} from '../lib/workspaceStorage';
import { Momento } from '../features/Momento';
import './home.css';
import { CirclePlay, Clock, EyeOff, History, House, ListFilter, ListPlus, MapPin, RefreshCw, SlidersHorizontal, Star, UserRound, UsersRound, X } from 'lucide-react';
import { useState, useCallback, lazy, Suspense, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { DEMO, rpc } from '../api/backend';
import { CafeSlot, ShotsSlot } from '../features/CafeSlot';
import { openHidden } from '../features/PostCard';
import { toast } from '../ui/toast';
import { fire, touch, useGet, useMe, usePages } from '../api/queries';
import { ComposerInvite } from '../features/ComposerInvite';
import { Aside } from '../features/people';
import { Columns, Feed, refreshFeed, Slot } from '../features/PostList';
import { Return } from '../features/Return';
import { openStart, Start } from '../features/Start';
import { useNew, useNewReady } from '../lib/novo';
import { Stories } from '../features/story/Rail';
import { Today, useTodayReady } from '../features/Today';
import { t } from '../lib/i18n';
import { fullDate } from '../lib/util';
import { Pulso, usePulsoReady } from '../features/Pulso';
import { Page } from '../layout/Page';
import { hideOnPhone, IconButton } from '../ui/controls';
import { Menu } from '../ui/kit';
import { PostSkeleton } from '../ui/Skeleton';


/** O que não são publicações reparte-se pelo feed, um de cada vez, em vez de vir tudo junto. */
const Topics = lazy(() => import('../features/Subjects').then((m) => ({ default: m.Subjects })));
/** Só pede o módulo e os dados ao aproximar-se do ecrã. */
function Near({ margin, children }: { margin: number; children: ReactNode }) {
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const observe = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const eye = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setNear(true);
    }, { rootMargin: `${margin}px 0px` });
    eye.observe(el);
    return () => eye.disconnect();
  }, [margin]);
  return near ? <Suspense fallback={null}>{children}</Suspense> : <div aria-hidden="true" ref={observe} />;
}
const Cara = lazy(() => import('../features/FirstFace').then((m) => ({ default: m.NoFace })));
const Town = lazy(() => import('../features/Town').then((m) => ({ default: m.Town })));
const Novidades = lazy(() => import('../features/Novidades'));
const Semana = lazy(() => import('../features/montra/Semana'));
// Poucos e espaçados: o Início é das publicações. O que só serve hoje vem logo a seguir à primeira; o que pode esperar fica mais abaixo.
const BETWEEN = { 1: <Slot><CafeSlot /><Momento /><Today /></Slot>, 3: <Slot><Return /></Slot>, 8: <Near margin={400}><Slot><Novidades /></Slot></Near>, 12: <Near margin={40}><Slot><ShotsSlot /><Semana /></Slot></Near>, 18: <Near margin={900}><Topics title="Explora por assunto" /></Near> };
/** No primeiro dia, só publicações: nada de saudades, festas ou cartões a pedir resposta. */
const FIRST = { 18: BETWEEN[18] };
const KEY = 'largo:feed', read = () => { try { const value = (import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).getItem(KEY); return value === 'aSeguir' ? null : value; } catch { return null; } };
const tabs = () => [
  { id: 'paraTi', label: t('Para ti'), icon: House },
  { id: 'amigos', label: t('Amigos'), icon: UserRound },
  { id: 'perto', label: t('Por perto'), icon: MapPin },
] as const;
/** Quem acabou de se registar põe primeiro a cara. */
const justJoined = () => { try { const on = sessionStorage.getItem('largo:cara') === '1'; sessionStorage.removeItem('largo:cara'); if (on) openStart(); return on; } catch { return false; } };
/** O pedido das publicações segue logo, mesmo enquanto se espera pela fila de cima. */
const Warm = () => { usePages('getFeed', { scope: 'paraTi' }); return <PostSkeleton />; };
export default function Home() {
  const [contacts, setContacts] = useState(false), [face, setFace] = useState(justJoined);
  const me = useMe(), { data: lists } = useGet('getLists'), { data: people } = useGet('getPeople'), here = people?.filter((p) => p.friendship === 'amigo' && p.online) ?? [], navigate = useNavigate(), [unseen, setUnseen] = useState(false), calmOn = (me.settings.semSugestoes ?? 0) > Date.now(), [wanted, set] = useState(() => read() ?? (me.settings.feed === 'recente' ? 'recente' : 'paraTi'));
  const pick = (v: string) => { set(v); try { (import.meta.env.VITE_REVIEW_PREFIX==='1'?sessionState():sessionStorage).setItem(KEY, v); } catch { /* só nesta página */ } };
  // Uma lista que entretanto se apagou não deixa o Início vazio.
  const scope = wanted.startsWith('lista:') && lists && !lists.some((l) => `lista:${l.id}` === wanted) ? 'paraTi' : wanted, list = lists?.find((l) => `lista:${l.id}` === scope), filters = [{ id: 'recente', label: t('Recente'), icon: Clock }, { id: 'grupos', label: t('Comunidades'), icon: UsersRound }, { id: 'favoritos', label: t('Favoritos'), icon: Star }, ...(list ? [{ id: scope, label: list.name, icon: ListFilter }] : [])];
  const active = filters.find(f => f.id === scope);
  const [start, friends, near] = tabs();
  const pulso = scope === 'paraTi' && !unseen, { ready, late } = usePulsoReady([useTodayReady(), useNewReady()].every(Boolean)), fresh = useNew();
  const scopes = [start, active ?? friends, near];
  return (
    <Page title={t('Início')}
      lean tabEnd={<><IconButton label={t('Atualizar')} icon={RefreshCw} style={hideOnPhone} onClick={()=>void refreshFeed(scope==='perto'?undefined:scope,unseen)} /><Menu label={t('Opções do Início')} icon={SlidersHorizontal} items={() => [
        // Em roda, cada pergunta é uma fatia e as respostas ficam no arco de fora.
        { label: t('Mostrar'), icon: House, more: [...(active ? [friends] : []), ...filters.slice(0, 3)].map(f => ({ label: f.label, icon: f.icon, on: f.id === scope, run: () => pick(f.id) })) },
        here.length > 0 && { label: t('Amigos online'), icon: UsersRound, on: contacts, run: () => setContacts(!contacts) },
        { label: t('Só o que ainda não vi'), icon: EyeOff, on: unseen, run: () => setUnseen(!unseen) },
        !me.minor && { label: t('Dar mais peso'), icon: SlidersHorizontal, more: ([['equilibrio', 'Equilibrado'], ['amigos', 'Aos amigos'], ['assuntos', 'Aos assuntos'], ['terra', 'À minha terra']] as const).map(([prioridade, nome]) => ({ label: t(nome), on: (me.settings.prioridade ?? 'equilibrio') === prioridade, run: () => { fire('updateSettings', { prioridade }); pick('paraTi'); } })) },
        { label: t('Abrir sempre em'), icon: Clock, more: [{ label: t('Para ti'), note: t('Primeiro a tua gente, depois o resto'), on: me.settings.feed === 'paraTi', run: () => { fire('updateSettings', { feed: 'paraTi' }); pick('paraTi'); } }, { label: t('Recente'), note: t('Por ordem de chegada, sem escolhas nossas'), on: me.settings.feed === 'recente', run: () => { fire('updateSettings', { feed: 'recente' }); pick('recente'); } }] },
        { label: t('Listas'), icon: ListFilter, more: [...lists?.map((l) => ({ label: l.name, on: scope === `lista:${l.id}`, run: () => pick(`lista:${l.id}`) })) ?? [], { label: t('Gerir as listas'), icon: ListPlus, run: () => void navigate('/amigos?ver=listas') }] },
        calmOn ? { label: t('Retomar as sugestões'), note: t('Em pausa até {when}', { when: fullDate(me.settings.semSugestoes!) }), icon: CirclePlay, run: () => { fire('updateSettings', { semSugestoes: 0 }); touch('posts'); } } : { label: t('Pausar sugestões'), note: t('Uma semana só com a tua gente'), icon: CirclePlay, run: () => { void rpc('updateSettings', { semSugestoes: Date.now() + 7 * 864e5 }).then(() => { touch('me', 'posts'); toast(t('Durante uma semana só vês a tua gente.')); }, (e: Error) => toast(e.message)); } },
        { label: t('Afinar'), icon: History, more: [{ label: t('O que escondi'), run: openHidden }, { label: t('Acertar o que vejo'), run: () => void navigate('/definicoes/feed') }] }]} /></>}
      above={<Stories here={here} showContacts={contacts} onChange={setContacts} />}
      tabs={scopes} tab={scope} onTab={pick}>
      <Columns side={<Aside />}>
        {DEMO && <p className="inicio-demo">{t('Demonstração: as pessoas e as conversas são inventadas.')}</p>}
        {/* Primeiro os primeiros passos; a fotografia pede-se depois. */}
        {face && !fresh && !me.photo && <Suspense fallback={null}><Cara onClose={() => setFace(false)} /></Suspense>}
        <ComposerInvite />
        {scope === 'paraTi' && <Start />}
        {unseen && scope !== 'perto' && <div className="inicio-filtro"><button type="button" onClick={() => setUnseen(false)} aria-label={t('Mostrar também as publicações já vistas')}>
          <EyeOff size={16} aria-hidden />{t('Só por ver')}<X size={16} aria-hidden />
        </button></div>}
        {pulso && ready && !late && !fresh && <Pulso />}
        {scope === 'perto' ? <Suspense fallback={<Warm />}><Town /></Suspense> : pulso && !ready ? <Warm /> : <Feed key={`${scope}${unseen}`} scope={scope} unseen={unseen} between={scope === 'paraTi' ? fresh ? FIRST : BETWEEN : undefined} go={(k) => { pick(k); scrollTo({ top: 0 }); }} />}
      </Columns>
    </Page>
  );
}
