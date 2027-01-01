// Ver histórias. Tocar anda para a frente ou para trás, manter pára, e deslizar muda de pessoa, fecha ou responde.
import { Faces } from '../../ui/Faces';
import * as stylex from '@stylexjs/stylex';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Flag, Heart, Link2, Lock, Music, Pause, Pencil, Play, Plus, SendHorizontal, Star, Trash2, Users, Volume2, VolumeX, X, CloudOff } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router';
import type { Reaction, Reel, Story } from '../../../core/types';
import { rpc } from '../../api/backend';
import { useMe, fire, touch, useDo, useGet, useGetIf } from '../../api/queries';
import { setMuted, TRACKS, useMuted, useTrack } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { KINDS, REACTION } from '../../lib/reactions';
import { lupa } from '../../ui/lupa';
import { useMark } from '../../ui/motion';
import { absolute, ago, calm, copy, firstName, fold, plural } from '../../lib/util';
import { pickPeople } from '../pick';
import { ask } from '../../ui/ask';
import { night } from '../../theme/themes';
import { Avatar, Icon, IconButton } from '../../ui/controls';
import { Face, Window } from './Cover';
import { between, OUT, pace, rich, rubber, spring, TIME } from '../../ui/motor/spring';
import { Dialog } from '../../ui/Dialog';
import { Menu, Row } from '../../ui/kit';
import { show } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { openReport } from '../Report';
import { openReels, openStoryMaker } from '../Stories';
import { Highlights } from './Highlights';
import { ground, placeOf } from './looks';
import { Piece, type Live, type Shown } from './Piece';
import { Scene, type MediaHow } from './Scene';
import { Sheet } from './Sheet';
import { halo } from './StoryButton';
import { hold } from '../../ui/gesture';
import { feel } from '../../lib/touch';

/** As linhas de cima também se arrastam: mostram a história que está debaixo do dedo e só mudam ao largar. */
function Scrub({ reel, at, onPick, onHold }: { reel: Reel; at: number; onPick: (i: number) => void; onHold: (on: boolean) => void }) {
  const [over, setOver] = useState<number>(), n = reel.stories.length, story = over === undefined ? undefined : reel.stories[over], find = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return between(Math.floor(((e.clientX - r.left) / r.width) * n), 0, n - 1); };
  const move = (e: PointerEvent<HTMLElement>) => { if (over === undefined) return; const i = find(e); if (i !== over) { feel('passo'); setOver(i); } }, end = () => { setOver(undefined); onHold(false); };
  return <div className="h-percorre" aria-hidden onPointerDown={(e) => { if (e.button || !e.isPrimary) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); onHold(true); setOver(find(e)); }} onPointerMove={move} onPointerUp={() => { if (over !== undefined && over !== at) onPick(over); end(); }} onPointerCancel={end}>
    {story && <span className="h-espreita" style={{ '--sitio': (over! + 0.5) / n } as CSSProperties}><Face key={story.id} story={story} /><small>{ago(story.at)}</small></span>}
  </div>;
}
/** Quem tem histórias, ao lado da tela: vê-se por quem se vai e salta-se para qualquer pessoa. */
function Line({ reels, at, onPick, onNew }: { reels: Reel[]; at: number; onPick: (r: number) => void; onNew: () => void }) {
  const box = useRef<HTMLUListElement>(null); useEffect(() => { box.current?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }, [at]);
  return <aside className="h-fila" aria-label={t('Quem tem histórias')}><header><h2>{t('Histórias')}</h2><button type="button" onClick={onNew}><Icon as={Plus} size={18} />{t('Criar')}</button></header>
    <ul ref={box}>{reels.map((r, i) => { const fresh = r.stories.filter((x) => !x.seen).length, last = r.stories.at(-1)!; return <li key={r.author.id}><button type="button" aria-current={i === at || undefined} data-vista={(!fresh && i !== at) || undefined} onClick={() => onPick(i)}><span className="h-aro" style={{ '--aro': halo(r.stories) } as CSSProperties}><Avatar who={r.author} size={48} /></span><span><b>{r.author.friendship === 'eu' ? t('A tua história') : r.author.name}</b><small>{fresh && r.author.friendship !== 'eu' ? `${plural(fresh, 'nova', 'novas')}, ${ago(last.at)}` : ago(last.at)}</small></span></button></li>; })}</ul></aside>;
}
const ACTIVE = new Set(['sondagem', 'quiz', 'pergunta', 'escala', 'contagem', 'junta', 'link']);
/** A história cresce a partir da janela da pessoa no início e, ao fechar, volta a caber nela. */
function grow(el: HTMLElement, id: string, open: boolean, then?: () => void) {
  const tela = el.querySelector<HTMLElement>('.h-tela'), from = document.querySelector(`[data-janela="${CSS.escape(id)}"] .j-previa`)?.getBoundingClientRect();
  if (!tela?.animate || !from?.width || from.right < 0 || from.left > innerWidth || from.bottom < 0 || from.top > innerHeight || calm()) return then?.();
  const to = tela.getBoundingClientRect(), now = to.width / tela.offsetWidth, k = from.width / to.width, cut = Math.max(0, (to.height - from.height / k) / 2 / now), small = { transform: `translate(${(from.left + from.width / 2 - to.left - to.width / 2) / now}px, ${(from.top + from.height / 2 - to.top - to.height / 2) / now}px) scale(${k})`, clipPath: `inset(${cut}px 0 round ${20 / k}px)` }, full = { transform: 'none', clipPath: 'inset(0 round 16px)' };
  el.dataset.voou = ''; el.dataset.voa = open ? 'abre' : 'fecha';
  const go = tela.animate(open ? [small, full] : [full, small], { duration: open ? TIME.longo : TIME.medio, easing: OUT, fill: open ? 'none' : 'forwards' });
  go.onfinish = go.oncancel = () => { if (open) delete el.dataset.voa; then?.(); };
}
export function Viewer({ reels: live, start, onClose }: { reels: Reel[]; start: number; onClose: () => void }) {
  // A ordem muda quando uma história fica vista; durante a visita mantém-se a que estava.
  useMark('data-historia'); const autoplay=useMe().settings.autoplay, [played,setPlayed]=useState('');
  const [reels] = useState(live), [at, setAt] = useState(() => ({ r: start, i: Math.max(0, reels[start]!.stories.findIndex((x) => !x.seen)) })), [stops, setStops] = useState(0), [held, setHeld] = useState(false), [bare, setBare] = useState(false), [typing, setTyping] = useState(false), [frozen, setFrozen] = useState(false), [text, setText] = useState(''), [gave, setGave] = useState<Record<string, Reaction | undefined>>({}), [pull, setPull] = useState(0), [told, setTold] = useState<Record<string, Shown>>({}), [list, setList] = useState(false), [burst, setBurst] = useState<{ n: number; kind: Reaction }>(), [emo, setEmo] = useState(false), muted = useMuted();
  const [turn, setTurn] = useState<{ r: number; i: number; d: 1 | -1 }>(), face = useRef<HTMLDivElement>(null), side = useRef<HTMLDivElement>(null), roll = useRef({ d: 0 as 0 | 1 | -1, speed: pace(), lands: false });
  const [onceReady, setOnceReady] = useState(''), onceRequests = useRef(new Map<string, Promise<unknown>>()), previousStory = useRef('');
  const ref = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null), id = useId(), reel = reels[at.r]!, story = reel.stories[at.i]!, mine = reel.author.friendship === 'eu', waiting = story.once && !mine && (onceReady !== story.id || previousStory.current !== story.id), m = waiting ? undefined : story.media, words = story.stickers.filter((k) => k.kind === 'texto').reduce((n, k) => n + k.text.length, story.text.length), secs = story.secs && m?.kind !== 'video' ? story.secs : m?.kind === 'video' ? Math.min(60, Math.max(3, (m.to ?? m.dur ?? 6) - (m.from ?? 0))) : story.stickers.some((k) => ACTIVE.has(k.kind)) ? 10 : Math.min(12, 6 + Math.max(0, words - 90) / 30), manual = !autoplay && m?.kind==='video' && played!==story.id, paused = manual || waiting || held || typing || frozen || list || emo || !!turn || stops > 0;
  const [film, setFilm] = useState<{ id: string; how: MediaHow }>(), [tries, setTries] = useState(0);
  // O tempo só corre com a fotografia ou o vídeo à vista: com rede fraca, a história não passa sem ninguém a ver.
  const how: MediaHow = !m ? 'pronta' : film?.id === story.id ? film.how : 'espera', late = waiting || (how === 'espera' && !manual), stuck = paused || how !== 'pronta';
  useEffect(() => { if (!m || how !== 'espera' || manual) return; const k = setTimeout(() => setFilm({ id: story.id, how: 'falhou' }), 20_000); return () => clearTimeout(k); }, [story.id, how, manual, tries, !m]);
  const reply = useDo('sendMessage', { also: ['chats'] }), del = useDo('deleteStory', { ok: t('Já apagámos a história.') }), bond = useDo('setLink', { also: ['reels'] }), tellViews = useGetIf(mine, 'getStoryViews', { id: story.id });
  useTrack(story.music, !paused);
  useLayoutEffect(() => { const el = ref.current; if (!el || el.open) return; el.showModal(); el.querySelector<HTMLElement>('.h-autor button')?.focus({ preventScroll: true }); grow(el, reels[start]!.author.id, true); }, [reels, start]);
  useEffect(() => {
    let current = true; const revisiting = previousStory.current !== story.id && onceRequests.current.has(story.id); previousStory.current = story.id;
    if (story.once && !mine) {
      // A one-time view must first be authorized by the server, before requesting
      // any attachment. Do not retry opening after a successful opening.
      if (revisiting) { ref.current?.close(); return; }
      let opening = onceRequests.current.get(story.id);
      if (!opening) { opening = rpc('viewStory', { id: story.id }); onceRequests.current.set(story.id, opening); }
      void opening.then(() => { if (current) setOnceReady(story.id); }, () => { if (current) ref.current?.close(); });
    } else void rpc('viewStory', { id: story.id }).catch(() => {});
    setText(''); return () => { current = false; };
  }, [story.id]);
  const close = () => { touch('reels'); onClose(); }, leave = () => { const el = ref.current; if (el) grow(el, reel.author.id, false, () => el.close()); }, stop = () => { setStops((n) => n + 1); return () => setStops((n) => n - 1); };
  const person = useCallback((d: 1 | -1, last = false) => { const other = reels[at.r + d]; if (other) setAt({ r: at.r + d, i: last ? other.stories.length - 1 : Math.max(0, other.stories.findIndex((x) => !x.seen)) }); else if (d > 0) ref.current?.close(); }, [at.r, reels]);
  const go = useCallback((d: 1 | -1) => (reel.stories[at.i + d] ? setAt({ r: at.r, i: at.i + d }) : person(d, d < 0)), [at, reel, person]);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined), linger = (on: boolean) => { clearTimeout(rest.current); if (on) setEmo(true); else rest.current = setTimeout(() => setEmo(false), 260); }, grip = useMemo(() => hold(() => setEmo(true)), []), first = (r: number) => Math.max(0, reels[r]!.stories.findIndex((x) => !x.seen));
  useEffect(() => { setEmo(false); return () => clearTimeout(rest.current); }, [story.id]);
  const near = (d: number) => { const r = reels[at.r + d]; return r && <span className="h-vizinha" data-longe={Math.abs(d) > 1 || undefined}><Window reel={r} label={t('História de {name}', { name: r.author.name })} onClick={() => setAt({ r: at.r + d, i: Math.max(0, r.stories.findIndex((x) => !x.seen)) })} /></span>; };
  const beside = turn && reels[turn.r], next = turn && beside?.stories[turn.i];
  const given = story.id in gave ? gave[story.id] : story.mine, sound = !!story.music || m?.kind === 'video', react = (kind: Reaction) => { const next = given === kind ? undefined : kind; setGave({ ...gave, [story.id]: next }); if (next && !calm()) setBurst((o) => ({ n: (o?.n ?? 0) + 1, kind: next })); fire('reactStory', { id: story.id, ...(next && { kind: next }) }); feel('toque'); };
  const submit = async (e: FormEvent) => { e.preventDefault(); const said = text.trim(); if (!said) return; try { const { id: chat } = await rpc('openChat', { who: reel.author.id }); await reply.mutateAsync({ chat, text: said, story: story.id }); setText(''); input.current?.blur(); toast(t('A resposta já seguiu para {name}.', { name: firstName(reel.author.name) })); } catch { /* o aviso já apareceu */ } };
  const views = () => setList(true), keep = () => { const end = stop(); show((shut) => <Highlights story={story.id} onClose={() => { shut(); end(); }} />); }, felt = tellViews.data?.filter((v) => v.reaction).length ?? 0, seen = tellViews.data?.length ?? story.views ?? 0;
  // Só se passa adiante o que é público ou nosso. Quem recebe continua a precisar de licença para ver, e a ligação morre com a história.
  const on = story.until > Date.now(), free = on && (mine || (story.audience === 'publico' && !story.once)), pass = () => { const was = frozen; setFrozen(true); pickPeople({ title: t('Enviar a…'), yes: t('Enviar'), min: 1, max: 20, onDone: (ids) => { void Promise.allSettled(ids.map(async (who) => { const { id: chat } = await rpc('openChat', { who }); await rpc('sendMessage', { chat, text: t('Anda ver esta história'), story: story.id }); })).then((l) => { const n = l.filter((k) => k.status === 'fulfilled').length; toast(n ? t('Enviada a {n}.', { n }) : t('Não deu para enviar.')); }); }, onShut: () => setFrozen(was) }); }, shares = () => (free ? [{ label: t('Enviar por mensagem'), icon: SendHorizontal, run: pass }, { label: t('Copiar ligação'), note: t('Funciona enquanto a história estiver no ar'), icon: Link2, run: () => void copy(absolute(`/perfil/${reel.author.handle}?historia=${story.id}`)).then((ok) => toast(ok ? t('Ligação copiada.') : t('Não deu para copiar.'))) }] : []);
  const seenBy = () => { setFrozen(true); show((shut) => <Dialog title={t('Quem vê esta história')} onClose={shut}><ul>{([['publico', t('Toda a gente')], ['amigos', t('Amigos')], ['proximos', t('Amigos próximos')]] as const).map(([k, name]) => <Row key={k} flat title={name} sub={k === story.audience ? t('É como está agora') : undefined} onClick={() => { shut(); if (k !== story.audience) void rpc('setStoryAudience', { id: story.id, audience: k }).then(() => { story.audience = k; touch('reels'); toast(t('Já mudámos quem vê.')); }, (e: Error) => toast(e.message)); }} />)}</ul></Dialog>); };
  const hours = Math.round((story.until - Date.now()) / 36e5), about = [ago(story.at), mine && on && (hours > 0 ? t('mais {n} h no ar', { n: hours }) : t('quase a sair')), story.edited && t('editada'), story.ai && t('feito com IA')].filter(Boolean).join(', '), track = story.music && t(TRACKS[story.music]?.name ?? ''), only = story.chat ? [Users, story.chat.name] as const : story.audience === 'proximos' ? [Star, t('Próximos')] as const : mine && story.audience === 'amigos' ? [Users, t('Amigos')] as const : story.once ? [Lock, t('Uma vez')] as const : undefined;
  /** As seis reações, por cima da tela: ao escrever, ao manter o dedo no coração ou ao passar-lhe o rato. */
  const faces = !mine && (emo || (typing && document.activeElement === input.current));
  const link: Live = { story: story.id, mine, onBusy: setTyping, onAnswer: (k: Shown) => setTold((o) => ({ ...o, [k.id]: k })), onJoin: (k: Shown) => { leave(); openStoryMaker({ join: { chain: k.chain!, text: k.text } }); }, onChain: (k: Shown) => { const end = stop(); void rpc('getChain', { chain: k.chain! }).then((l) => { if (l.length) openReels(l, 0, end); else { end(); toast(t('Já não há mais histórias nesta corrente.')); } }, (e: Error) => { end(); toast(e.message); }); } };

  // ---------- mudar de pessoa com o dedo: duas faces de um cubo ----------
  const [cube] = useState(() => spring(0, (k) => { const deg = rich() ? 62 : 0, set = (el: HTMLElement | null, n: number) => { if (!el) return; el.style.transform = n ? `perspective(1100px) translateX(${n * 100}%) rotateY(${n * deg}deg)` : ''; el.style.transformOrigin = n ? (n < 0 ? '100% 50%' : '0 50%') : ''; /* direita, volta ao centro: é daí que voa para o círculo ao fechar */ el.style.setProperty('--longe', String(Math.min(1, Math.abs(n)))); }; set(face.current, k); set(side.current, k + (roll.current.d || 1)); }, { stiff: 190, damp: 27 }));
  useEffect(() => () => { cube.stop(); }, [cube]); useLayoutEffect(() => { if (turn) cube.set(cube.at); /* a face do lado acabou de aparecer */ }, [turn, cube]);
  const lean = (dx: number, stamp: number) => { const w = face.current?.offsetWidth || 1, d = dx < 0 ? 1 : -1, r = reels[at.r + d]; roll.current.speed.add(dx, stamp); if (roll.current.d !== d) { roll.current.d = d; setTurn({ r: r ? at.r + d : -1, i: r ? Math.max(0, r.stories.findIndex((x) => !x.seen)) : 0, d }); } cube.set(r ? between(dx / w, -1, 1) : rubber(dx, 60) / w); };
  /** Largar: segue para a pessoa do lado ou volta, conforme o sítio e a velocidade. A meio pode-se agarrar outra vez. */
  const release = (dx: number, stamp: number, keep = true) => {
    const w = face.current?.offsetWidth || 1, d = roll.current.d as 1 | -1, v = roll.current.speed.speed(stamp), go = keep && -(dx + v * 180) * d > w * 0.35, ok = !!reels[at.r + d], end = () => { roll.current.d = 0; setTurn(undefined); };
    if (go && !ok) { cube.to(0, v / w, end); if (d > 0) leave(); return; } if (!go) return cube.to(0, v / w, end);
    feel('passo'); cube.to(-d, v / w, () => { roll.current.lands = true; flushSync(() => person(d)); if (face.current) { face.current.style.transform = ''; face.current.style.removeProperty('--longe'); } requestAnimationFrame(() => requestAnimationFrame(() => { roll.current.lands = false; cube.set(0); end(); })); });
  };
  // ---------- gestos ----------
  const g = useRef({ id: -1, x: 0, y: 0, at: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined }), done = () => { clearTimeout(g.current.timer); if (g.current.id >= 0 && roll.current.d && !cube.moving) cube.to(0, 0, () => { roll.current.d = 0; setTurn(undefined); }); g.current.id = -1; setHeld(false); setBare(false); setPull(0); };
  const pad = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => { if (e.button || !e.isPrimary || (e.target as HTMLElement).closest('button, a, input, form, [data-responde], [role="menu"]')) return; if (roll.current.lands) return; if (emo) return setEmo(false); if (typing) return input.current?.blur(); e.currentTarget.setPointerCapture(e.pointerId); const held0 = roll.current.d ? cube.stop() * (face.current?.offsetWidth ?? 0) : 0; roll.current.speed = pace(); g.current = { id: e.pointerId, x: e.clientX - held0, y: e.clientY, at: Date.now(), timer: setTimeout(() => setBare(true), 260) }; setHeld(true); },
    onPointerMove: (e: PointerEvent) => { if (e.pointerId !== g.current.id) return; const dx = e.clientX - g.current.x, dy = e.clientY - g.current.y; if (roll.current.d || (!calm() && !pull && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy))) return lean(dx, e.timeStamp); if (dy > 12 && dy > Math.abs(dx)) setPull(dy); else if (pull) setPull(0); },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const s = g.current; if (e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y, r = e.currentTarget.getBoundingClientRect(); if (roll.current.d) { clearTimeout(s.timer); s.id = -1; setHeld(false); setBare(false); return release(dx, e.timeStamp); } if (dy > 110 && dy > Math.abs(dx)) { clearTimeout(s.timer); s.id = -1; return leave(); } done();
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3) return person(dx < 0 ? 1 : -1); if (dy < -70 && Math.abs(dy) > Math.abs(dx)) return mine ? views() : input.current?.focus();
      if (Math.hypot(dx, dy) < 12 && Date.now() - s.at < 300) go(e.clientX - r.left < r.width * 0.32 ? -1 : 1);
    },
    onPointerCancel: done,
  };
  return createPortal(
    <dialog ref={ref} aria-label={t('História de {name}', { name: reel.author.name })} className={`h-ecra ${stylex.props(night).className ?? ''}`} data-puxa={pull > 0 || undefined} style={pull ? { backgroundColor: `rgb(15 17 23 / ${Math.max(0.3, 1 - pull / 500)})` } : undefined} onClose={(e) => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={(e) => { if (/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === ' ' && e.target === e.currentTarget) { e.preventDefault(); setFrozen((p) => !p); } }}>
      <span aria-hidden className="h-luz" style={ground(story.tone, true)} />
      <div className="h-trio" data-lista={list || undefined} data-com-fila={reels.length > 1 || undefined}>
        {reels.length > 1 && <Line reels={reels} at={at.r} onPick={(i) => setAt({ r: i, i: first(i) })} onNew={() => { leave(); openStoryMaker(); }} />}
        <div className="h-asa">{reels.length < 2 && near(-1)}<IconButton label={t('História anterior')} icon={ChevronLeft} onClick={() => go(-1)} disabled={at.r === 0 && at.i === 0} /></div>
        <div className="h-palco" style={pull ? { translate: `0 ${pull * 0.6}px`, scale: String(Math.max(0.8, 1 - pull / 1600)), transition: 'none' } : undefined}>
          {next && beside && <div ref={side} className="h-tela h-outra-face" aria-hidden inert><Scene media={next.once ? undefined : next.media} frame={next.frame} back={next.back} tone={next.tone} ink={next.once ? undefined : next.ink} playing={false}>{!next.once && next.stickers.map((k) => <div key={k.id} className="h-peca" style={placeOf(k)}><Piece k={k} live={link} /></div>)}{!next.once && next.text && <p className="h-legenda" data-baixo={!!next.media || undefined}>{next.text}</p>}</Scene><span className="h-sombra" /><div className="h-topo-ver"><div className="h-autor"><Avatar who={beside.author} size={48} /><span><b>{beside.author.name}</b><small>{ago(next.at)}</small></span></div></div></div>}
          <div ref={face} className="h-tela" data-pousado={bare || undefined} {...pad}>
            <Scene key={`${story.id}:${tries}`} media={m} frame={story.frame} back={story.back} tone={story.tone} ink={story.ink} playing={!paused} onMedia={(x) => setFilm({ id: story.id, how: x })}>
              {!waiting && story.stickers.map((k) => <div key={k.id} className="h-peca" style={placeOf(k)} data-responde={ACTIVE.has(k.kind) || undefined}><Piece k={told[k.id] ?? k} live={link} /></div>)}
              {!waiting && story.text && <p className="h-legenda" data-baixo={!!m || undefined}>{story.text}</p>}
            </Scene>
            <span aria-hidden className="h-sombra" />
            {late && <span className="h-espera" role="status"><i /><span className="h-sr">{t('A história vem a caminho')}</span></span>}
            {how === 'falhou' && <div className="h-partiu" role="alert"><Icon as={CloudOff} size={30} /><strong>{t('Não conseguimos abrir esta história')}</strong><p>{t('Pode ser da rede. O tempo está parado, não perdes nada.')}</p><span className="h-linha"><button type="button" className="h-pilula" data-forte onClick={() => { setFilm(undefined); setTries(tries + 1); }}>{t('Tentar outra vez')}</button><button type="button" className="h-pilula" onClick={() => go(1)}>{t('Passar à frente')}</button></span></div>}
            <div className="h-topo-ver">
              <div className="h-linhas">{reel.stories.map((x, i) => <span key={x.id}><i key={i === at.i ? `${x.id}-on` : x.id} data-feito={i < at.i || (i === at.i && calm()) || undefined} data-corre={(i === at.i && !calm()) || undefined} onAnimationEnd={() => go(1)} style={i === at.i ? { animationDuration: `${secs}s`, animationPlayState: stuck ? 'paused' : 'running' } : undefined} /></span>)}{reel.stories.length > 1 && <Scrub reel={reel} at={at.i} onHold={setHeld} onPick={(i) => setAt({ r: at.r, i })} />}</div>
              <div className="h-autor">
                {mine ? <Avatar who={reel.author} size={48} /> : <Link to={`/perfil/${reel.author.handle}`} aria-label={t('Perfil de {name}', { name: reel.author.name })} onClick={() => ref.current?.close()}><Avatar who={reel.author} size={48} /></Link>}<span><b>{mine ? t('A tua história') : reel.author.name}</b><small>{about}</small></span>
                <IconButton label={frozen || manual ? t('Continuar') : t('Pausa')} icon={frozen || manual ? Play : Pause} onClick={() => {setPlayed(story.id); setFrozen(manual?false:!frozen);}} />{sound && <IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} onClick={() => setMuted(!muted)} />}
                <Menu label={t('Opções da história')} onOpen={(on) => setStops((n) => n + (on ? 1 : -1))} items={() => mine ? [story.fresh && { label: t('Editar'), icon: Pencil, run: () => { leave(); openStoryMaker({ edit: story }); } }, on && { label: t('Mudar quem vê'), icon: Eye, run: seenBy }, ...shares(), { label: t('Juntar aos destaques'), icon: Star, run: keep }, { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { const end = stop(); if (await ask({ title: t('Apagar esta história?'), yes: t('Apagar'), danger: true })) { del.mutate({ id: story.id }); leave(); } else end(); } }] : [...shares(), { label: t('Silenciar {name}', { name: firstName(reel.author.name) }), icon: VolumeX, run: () => { bond.mutate({ who: reel.author.id, kind: 'silencia', on: true }); toast(t('Silenciado. Toca para veres quem silenciaste.'), { to: '/definicoes/bloqueados' }); person(1); } }, { label: t('Denunciar'), icon: Flag, danger: true, run: () => { setFrozen(true); openReport('historia', story.id, reel.author); } }]} />
                <IconButton label={t('Fechar')} icon={X} onClick={leave} />
              </div>
              {(track || only || story.pals) && <div className="h-marcas">{story.pals && <span><Faces who={story.pals.who} size={24} />{plural(story.pals.n, 'amigo viu isto', 'amigos viram isto')}</span>}{only && <span data-certo={story.audience === 'proximos' || undefined}><Icon as={only[0]} size={14} filled={only[0] === Star} />{only[1]}</span>}{track && <span><Icon as={Music} size={14} />{track}</span>}</div>}
            </div>
            {frozen && !typing && <span aria-hidden className="h-parada"><Icon as={Play} size={40} filled /></span>}
            {faces && <div className="h-reacoes" data-escuro={typing || undefined} role="group" aria-label={t('Reagir')} onPointerEnter={() => linger(true)} onPointerMove={(e) => lupa(e.currentTarget, e.clientX)} onPointerLeave={(e) => { lupa(e.currentTarget); if (e.pointerType === 'mouse') linger(false); }}>{KINDS.map((k, i) => <button key={k} type="button" data-r={k} style={{ '--i': i } as CSSProperties} aria-label={t(REACTION[k][0])} aria-pressed={given === k} onPointerDown={(e) => e.preventDefault()} onClick={() => { react(k); setEmo(false); input.current?.blur(); }}><span><Icon as={REACTION[k][1]} size={27} /></span><small>{t(REACTION[k][0])}</small></button>)}</div>}
            {burst && <span key={burst.n} aria-hidden className="h-voam" data-r={burst.kind}>{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties}><Icon as={REACTION[burst.kind][1]} size={30} filled={burst.kind === 'gosto'} /></i>)}</span>}
          </div>
          <div className="h-pe">
            {mine ? <><button type="button" className="h-vistas" onClick={views}>{tellViews.data?.length ? <span className="h-rostos">{tellViews.data.slice(0, 3).map((v) => <Avatar key={v.person.id} who={v.person} size={32} />)}</span> : <Icon as={Eye} />}{seen ? plural(seen, 'pessoa viu', 'pessoas viram') : t('Ainda sem vistas')}{felt > 0 && ` · ${plural(felt, 'reação', 'reações')}`}</button><span className="h-linha"><button type="button" className="h-b" aria-label={t('Juntar aos destaques')} data-dica={t('Juntar aos destaques')} onClick={keep}><Icon as={Star} size={22} /></button>{free && <button type="button" className="h-b" aria-label={t('Enviar por mensagem')} data-dica={t('Enviar por mensagem')} onClick={pass}><Icon as={SendHorizontal} size={22} /></button>}</span></> : <form className="h-responder" onSubmit={submit}>
              <label htmlFor={id} className="h-sr">{t('Responder a {name}', { name: reel.author.name })}</label><input ref={input} id={id} value={text} maxLength={300} autoComplete="off" enterKeyHint="send" placeholder={t('Responder a {name}', { name: firstName(reel.author.name) })} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => setText(e.target.value)} />
              {text.trim() ? <button type="submit" className="h-b" aria-label={t('Enviar resposta')} disabled={reply.isPending} onPointerDown={(e) => e.preventDefault()}><Icon as={SendHorizontal} size={24} /></button> : <button type="button" className="h-b" data-r={given || undefined} aria-label={given && given !== 'gosto' ? t(REACTION[given][0]) : t('Gosto')} aria-pressed={!!given} {...grip} onPointerEnter={(e) => { if (e.pointerType === 'mouse') linger(true); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') linger(false); }} onClick={() => react(given ?? 'gosto')}><Icon as={given && given !== 'gosto' ? REACTION[given][1] : Heart} size={26} filled={given === 'gosto'} /></button>}
              {free && !typing && !text.trim() && <button type="button" className="h-b" aria-label={t('Enviar por mensagem')} aria-haspopup="dialog" onClick={pass}><Icon as={SendHorizontal} size={24} /></button>}
            </form>}
          </div>
          {list && <Views story={story} onClose={() => setList(false)} onPerson={() => ref.current?.close()} onShare={(q, a) => { leave(); openStoryMaker({ answer: { q, a } }); }} />}
        </div>
        <div className="h-asa"><IconButton label={t('História seguinte')} icon={ChevronRight} onClick={() => go(1)} />{near(1)}</div>
      </div>
    </dialog>, document.body);
}
/** Quem viu: primeiro os números e o que se votou, depois as pessoas. Quem fez alguma coisa vem à frente de quem só viu. */
function Views({ story, onClose, onPerson, onShare }: { story: Story; onClose: () => void; onPerson: () => void; onShare: (q: string, a: string) => void }) {
  const { data } = useGet('getStoryViews', { id: story.id }), [show, setShow] = useState<'' | 'reagiu' | 'respondeu'>(''), [q, setQ] = useState(''), hide = useDo('setLink', { also: ['reels'] }), navigate = useNavigate(), f = fold(q.trim());
  const did = data?.filter((v) => v.reaction).length ?? 0, said = data?.filter((v) => v.answers.length).length ?? 0, sums: [typeof show, number, string][] = [['', data?.length ?? 0, t('Viram')], ['reagiu', did, t('Reagiram')], ['respondeu', said, t('Responderam')]];
  const list = data?.filter((v) => (!show || (show === 'reagiu' ? v.reaction : v.answers.length)) && fold(`${v.person.name} ${v.person.handle}`).includes(f)).sort((a, b) => Number(!!b.answers.length) - Number(!!a.answers.length) || Number(!!b.reaction) - Number(!!a.reaction)) ?? [];
  const polls = story.stickers.filter((k) => (k.kind === 'sondagem' || k.kind === 'quiz') && k.tally), talk = async (who: string) => { try { const { id } = await rpc('openChat', { who }); onPerson(); void navigate(`/mensagens/${id}`); } catch (e) { toast((e as Error).message); } };
  return <Sheet title={t('Quem viu')} onClose={onClose}>
    {data?.length ? <><div className="h-contas" role="group" aria-label={t('Mostrar')}>{sums.map(([k, n, name]) => <button key={name} type="button" aria-pressed={show === k} disabled={!n} onClick={() => setShow(k)}><b>{n}</b>{name}</button>)}</div>
      {data.length > 7 && <label className="h-procura"><input aria-label={t('Procurar pessoas')} placeholder={t('Procurar')} value={q} onChange={(e) => setQ(e.target.value)} /></label>}
      <div className="h-rolo">
        {!f && !show && polls.map((k) => { const all = Object.values(k.tally!).reduce((a, b) => a + b, 0); return <div key={k.id} className="h-soma"><strong>{k.text || t('Sondagem')}</strong>{k.options?.map((o, i) => { const n = k.tally![o] ?? 0; return <span key={o} style={{ '--parte': `${all ? (n / all) * 100 : 0}%` } as CSSProperties}><em>{o}{k.right === i && `, ${t('certa')}`}</em><b>{n}</b></span>; })}</div>; })}
        <ul className="h-gentes">{list.map((v) => { const ask = v.answers.find((a) => a.kind === 'pergunta'), name = firstName(v.person.name); return <li key={v.person.id}>
          <span className="h-pessoa"><Link to={`/perfil/${v.person.handle}`} onClick={onPerson}><Avatar who={v.person} size={48} /><span><b>{v.person.name}</b><small>{ago(v.at)}</small></span>{v.reaction && <span data-r={v.reaction} role="img" aria-label={t(REACTION[v.reaction][0])}><Icon as={REACTION[v.reaction][1]} size={22} filled={v.reaction === 'gosto'} /></span>}</Link>
            <Menu label={t('Opções de {name}', { name })} items={() => [{ label: t('Mandar mensagem'), icon: SendHorizontal, run: () => void talk(v.person.id) }, { label: t('Esconder as minhas histórias'), note: t('{name} deixa de as ver e não fica a saber', { name }), icon: EyeOff, danger: true, run: () => hide.mutate({ who: v.person.id, kind: 'oculta', on: true }, { onSuccess: () => toast(t('{name} já não vê as tuas histórias.', { name }), { action: { label: t('Voltar atrás'), run: () => hide.mutate({ who: v.person.id, kind: 'oculta', on: false }) } }) }) }]} /></span>
          {v.answers.map((a, i) => <p key={i}>{a.q && <small>{a.q}</small>}{a.a}</p>)}{ask && <button type="button" className="h-pilula" onClick={() => onShare(ask.q, ask.a)}>{t('Partilhar resposta')}</button>}
        </li>; })}</ul>{!list.length && <p className="h-nada">{t('Com esse nome, ainda ninguém a viu.')}</p>}
      </div></> : <p className="h-nada"><Icon as={Eye} size={30} /><strong>{t('Ainda ninguém passou por cá')}</strong>{t('A história fica no ar durante 24 horas. Há de aparecer alguém.')}</p>}
  </Sheet>;
}
