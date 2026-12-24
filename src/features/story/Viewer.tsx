// Ver histórias. Tocar anda para a frente ou para trás, manter pára, e deslizar muda de pessoa, fecha ou responde.
import * as stylex from '@stylexjs/stylex';
import { ChevronLeft, ChevronRight, Eye, Flag, Heart, Pencil, SendHorizontal, Star, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Reaction, Reel } from '../../../core/types';
import { rpc } from '../../api/backend';
import { fire, touch, useDo, useGet, useGetIf } from '../../api/queries';
import { setMuted, TRACKS, useMuted, useTrack } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { KINDS, REACTION } from '../../lib/reactions';
import { ago, calm, firstName, plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Avatar, Button, Icon, IconButton, PAPERS } from '../../ui/controls';
import { Window } from './Cover';
import { Dialog } from '../../ui/Dialog';
import { Menu, Row, Text } from '../../ui/kit';
import { show } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { openReport } from '../Report';
import { openReels, openStoryMaker } from '../Stories';
import { Highlights } from './Highlights';
import { placeOf } from './looks';
import { Piece, type Live, type Shown } from './Piece';
import { Scene } from './Scene';

const ACTIVE = new Set(['sondagem', 'quiz', 'pergunta', 'escala', 'contagem', 'junta', 'link']);
/** A história cresce a partir da janela da pessoa no início e, ao fechar, volta a caber nela. */
function grow(el: HTMLElement, id: string, open: boolean, then?: () => void) {
  const tela = el.querySelector<HTMLElement>('.h-tela'), from = document.querySelector(`[data-janela="${CSS.escape(id)}"] .j-capa`)?.getBoundingClientRect();
  if (!tela?.animate || !from?.width || from.right < 0 || from.left > innerWidth || from.bottom < 0 || from.top > innerHeight || calm()) return then?.();
  const to = tela.getBoundingClientRect(), now = to.width / tela.offsetWidth, k = from.width / to.width, cut = Math.max(0, (to.height - from.height / k) / 2 / now), small = { transform: `translate(${(from.left + from.width / 2 - to.left - to.width / 2) / now}px, ${(from.top + from.height / 2 - to.top - to.height / 2) / now}px) scale(${k})`, clipPath: `inset(${cut}px 0 round ${20 / k}px)` }, full = { transform: 'none', clipPath: 'inset(0 round 16px)' };
  el.dataset.voou = ''; el.dataset.voa = open ? 'abre' : 'fecha';
  const go = tela.animate(open ? [small, full] : [full, small], { duration: open ? 380 : 260, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: open ? 'none' : 'forwards' });
  go.onfinish = go.oncancel = () => { delete el.dataset.voa; then?.(); };
}
export function Viewer({ reels: live, start, onClose }: { reels: Reel[]; start: number; onClose: () => void }) {
  // A ordem muda quando uma história fica vista; durante a visita mantém-se a que estava.
  const [reels] = useState(live), [at, setAt] = useState(() => ({ r: start, i: Math.max(0, reels[start]!.stories.findIndex((x) => !x.seen)) })), [stops, setStops] = useState(0), [held, setHeld] = useState(false), [bare, setBare] = useState(false), [typing, setTyping] = useState(false), [frozen, setFrozen] = useState(false), [text, setText] = useState(''), [gave, setGave] = useState<Record<string, Reaction | undefined>>({}), [pull, setPull] = useState(0), [told, setTold] = useState<Record<string, Shown>>({}), muted = useMuted();
  const ref = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null), id = useId(), reel = reels[at.r]!, story = reel.stories[at.i]!, mine = reel.author.friendship === 'eu', m = story.media, words = story.stickers.filter((k) => k.kind === 'texto').reduce((n, k) => n + k.text.length, story.text.length), secs = m?.kind === 'video' ? Math.min(60, Math.max(3, (m.to ?? m.dur ?? 6) - (m.from ?? 0))) : story.stickers.some((k) => ACTIVE.has(k.kind)) ? 10 : Math.min(12, 6 + Math.max(0, words - 90) / 30), paused = held || typing || frozen || stops > 0;
  const reply = useDo('sendMessage', { also: ['chats'] }), del = useDo('deleteStory', { ok: t('História apagada.') }), bond = useDo('setLink', { also: ['reels'] }), tellViews = useGetIf(mine, 'getStoryViews', { id: story.id });
  useTrack(story.music, !paused);
  useLayoutEffect(() => { const el = ref.current; if (!el || el.open) return; el.showModal(); grow(el, reels[start]!.author.id, true); }, [reels, start]);
  useEffect(() => { void rpc('viewStory', { id: story.id }).catch(() => {}); setText(''); }, [story.id]);
  const close = () => { touch('reels'); onClose(); }, leave = () => { const el = ref.current; if (el) grow(el, reel.author.id, false, () => el.close()); }, stop = () => { setStops((n) => n + 1); return () => setStops((n) => n - 1); };
  const person = useCallback((d: 1 | -1, last = false) => { const other = reels[at.r + d]; if (other) setAt({ r: at.r + d, i: last ? other.stories.length - 1 : Math.max(0, other.stories.findIndex((x) => !x.seen)) }); else if (d > 0) ref.current?.close(); }, [at.r, reels]);
  const go = useCallback((d: 1 | -1) => (reel.stories[at.i + d] ? setAt({ r: at.r, i: at.i + d }) : person(d, d < 0)), [at, reel, person]);
  const near = (d: 1 | -1) => { const r = reels[at.r + d]; return r && <Window big reel={r} label={t('História de {name}', { name: r.author.name })} onClick={() => person(d)} />; };
  const given = story.id in gave ? gave[story.id] : story.mine, sound = !!story.music || m?.kind === 'video', react = (kind: Reaction) => { const next = given === kind ? undefined : kind; setGave({ ...gave, [story.id]: next }); fire('reactStory', { id: story.id, ...(next && { kind: next }) }); navigator.vibrate?.(8); };
  const submit = async (e: FormEvent) => { e.preventDefault(); const said = text.trim(); if (!said) return; try { const { id: chat } = await rpc('openChat', { who: reel.author.id }); await reply.mutateAsync({ chat, text: said, story: story.id }); setText(''); input.current?.blur(); toast(t('Resposta enviada a {name}.', { name: firstName(reel.author.name) })); } catch { /* o aviso já apareceu */ } };
  const views = () => { const end = stop(); show((shut) => <Views id={story.id} onClose={() => { shut(); end(); }} onShare={(q, a) => { shut(); leave(); openStoryMaker({ answer: { q, a } }); }} />); };
  const link: Live = { story: story.id, mine, onBusy: setTyping, onAnswer: (k: Shown) => setTold((o) => ({ ...o, [k.id]: k })), onJoin: (k: Shown) => { leave(); openStoryMaker({ join: { chain: k.chain!, text: k.text } }); }, onChain: (k: Shown) => { const end = stop(); void rpc('getChain', { chain: k.chain! }).then((l) => { if (l.length) openReels(l, 0, end); else { end(); toast(t('Já não há histórias nesta corrente.')); } }, (e: Error) => { end(); toast(e.message); }); } };

  // ---------- gestos ----------
  const g = useRef({ id: -1, x: 0, y: 0, at: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined }), done = () => { clearTimeout(g.current.timer); g.current.id = -1; setHeld(false); setBare(false); setPull(0); };
  const pad = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => { if (e.button || !e.isPrimary || (e.target as HTMLElement).closest('button, a, input, form, [data-responde], [role="menu"]')) return; if (typing) return input.current?.blur(); e.currentTarget.setPointerCapture(e.pointerId); g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: Date.now(), timer: setTimeout(() => setBare(true), 260) }; setHeld(true); },
    onPointerMove: (e: PointerEvent) => { if (e.pointerId !== g.current.id) return; const dx = e.clientX - g.current.x, dy = e.clientY - g.current.y; if (dy > 12 && dy > Math.abs(dx)) setPull(dy); else if (pull) setPull(0); },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const s = g.current; if (e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y, r = e.currentTarget.getBoundingClientRect(); if (dy > 110 && dy > Math.abs(dx)) { clearTimeout(s.timer); s.id = -1; return leave(); } done();
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3) return person(dx < 0 ? 1 : -1); if (dy < -70 && Math.abs(dy) > Math.abs(dx)) return mine ? views() : input.current?.focus();
      if (Math.hypot(dx, dy) < 12 && Date.now() - s.at < 300) go(e.clientX - r.left < r.width * 0.32 ? -1 : 1);
    },
    onPointerCancel: done,
  };
  return createPortal(
    <dialog ref={ref} aria-label={t('História de {name}', { name: reel.author.name })} className="h-ecra" data-puxa={pull > 0 || undefined} style={pull ? { backgroundColor: `rgb(19 17 18 / ${Math.max(0.3, 1 - pull / 500)})` } : undefined} onClose={(e) => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={(e) => { if (/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === ' ' && e.target === e.currentTarget) { e.preventDefault(); setFrozen((p) => !p); } }}>
      <span aria-hidden className={`h-luz ${stylex.props(PAPERS[story.tone] ?? PAPERS[0]).className ?? ''}`} />
      <div className="h-trio">
        <div className="h-asa">{near(-1)}<IconButton label={t('História anterior')} icon={ChevronLeft} onClick={() => go(-1)} disabled={at.r === 0 && at.i === 0} /></div>
        <div className="h-palco" style={pull ? { translate: `0 ${pull * 0.6}px`, scale: String(Math.max(0.8, 1 - pull / 1600)), transition: 'none' } : undefined}>
          <div className="h-tela" data-pousado={bare || undefined} {...pad}>
            <Scene key={story.id} media={m} frame={story.frame} back={story.back} tone={story.tone} author={reel.author} ink={story.ink} playing={!paused}>
              {story.stickers.map((k) => <div key={k.id} className="h-peca" style={placeOf(k)} data-responde={ACTIVE.has(k.kind) || undefined}><Piece k={told[k.id] ?? k} live={link} /></div>)}
              {story.text && <p className="h-legenda" data-baixo={!!m || undefined}>{story.text}</p>}
            </Scene>
            <span aria-hidden className="h-sombra" />
            <div className="h-topo-ver">
              <div className="h-linhas">{reel.stories.map((x, i) => <span key={x.id}><i key={i === at.i ? `${x.id}-on` : x.id} data-feito={i < at.i || (i === at.i && calm()) || undefined} data-corre={(i === at.i && !calm()) || undefined} onAnimationEnd={() => go(1)} style={i === at.i ? { animationDuration: `${secs}s`, animationPlayState: paused ? 'paused' : 'running' } : undefined} /></span>)}</div>
              <div className="h-autor">
                <Avatar who={reel.author} size={36} /><span><b>{mine ? t('A tua história') : reel.author.name}</b><small>{ago(story.at)}{story.edited && ` · ${t('editada')}`}{story.audience === 'proximos' && ` · ${t('amigos próximos')}`}{story.ai && ` · ${t('feito com IA')}`}{story.music && ` · ${t(TRACKS[story.music]?.name ?? '')}`}</small></span>
                {sound && <IconButton label={muted ? t('Ligar o som') : t('Desligar o som')} icon={muted ? VolumeX : Volume2} onClick={() => setMuted(!muted)} />}
                <Menu label={t('Opções da história')} items={() => mine ? [story.fresh && { label: t('Editar'), icon: Pencil, run: () => { leave(); openStoryMaker({ edit: story }); } }, { label: t('Juntar aos destaques'), icon: Star, run: () => { const end = stop(); show((shut) => <Highlights story={story.id} onClose={() => { shut(); end(); }} />); } }, { label: t('Apagar'), icon: Trash2, danger: true, run: async () => { const end = stop(); if (await ask({ title: t('Apagar esta história?'), yes: t('Apagar'), danger: true })) { del.mutate({ id: story.id }); leave(); } else end(); } }] : [{ label: t('Silenciar {name}', { name: firstName(reel.author.name) }), icon: VolumeX, run: () => { bond.mutate({ who: reel.author.id, kind: 'silencia', on: true }); toast(t('Silenciado. Podes desfazer nas definições.')); person(1); } }, { label: t('Denunciar'), icon: Flag, danger: true, run: () => { setFrozen(true); openReport('historia', story.id); } }]} />
                <IconButton label={t('Fechar')} icon={X} onClick={leave} />
              </div>
            </div>
            {typing && !mine && document.activeElement === input.current && <div className="h-reacoes" role="group" aria-label={t('Reagir')}>{KINDS.map((k) => <button key={k} type="button" aria-label={t(REACTION[k][0])} aria-pressed={given === k} onPointerDown={(e) => e.preventDefault()} onClick={() => { react(k); input.current?.blur(); }}><Icon as={REACTION[k][1]} size={26} /><small>{t(REACTION[k][0])}</small></button>)}</div>}
          </div>
          <div className="h-pe">
            {mine ? <button type="button" className="h-vistas" onClick={views}><Icon as={Eye} />{plural(tellViews.data?.length ?? story.views ?? 0, 'pessoa viu', 'pessoas viram')}</button> : <form className="h-responder" onSubmit={submit}>
              <label htmlFor={id} className="h-sr">{t('Responder a {name}', { name: reel.author.name })}</label><input ref={input} id={id} value={text} maxLength={300} autoComplete="off" enterKeyHint="send" placeholder={t('Responder a {name}', { name: firstName(reel.author.name) })} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => setText(e.target.value)} />
              {text.trim() ? <button type="submit" className="h-b" aria-label={t('Enviar resposta')} disabled={reply.isPending} onPointerDown={(e) => e.preventDefault()}><Icon as={SendHorizontal} size={24} /></button> : <button type="button" className="h-b" data-dado={given || undefined} aria-label={given && given !== 'gosto' ? t(REACTION[given][0]) : t('Gosto')} aria-pressed={!!given} onClick={() => react(given ?? 'gosto')}><Icon as={given && given !== 'gosto' ? REACTION[given][1] : Heart} size={26} filled={given === 'gosto'} /></button>}
            </form>}
          </div>
        </div>
        <div className="h-asa"><IconButton label={t('História seguinte')} icon={ChevronRight} onClick={() => go(1)} />{near(1)}</div>
      </div>
    </dialog>, document.body);
}
function Views({ id, onClose, onShare }: { id: string; onClose: () => void; onShare: (q: string, a: string) => void }) {
  const { data } = useGet('getStoryViews', { id });
  return <Dialog title={t('Quem viu')} onClose={onClose}>{data?.length ? <ul>{data.map((v) => { const said = v.answers.find((a) => a.kind === 'pergunta'); return <Row key={v.person.id} flat to={`/perfil/${v.person.handle}`} lead={<Avatar who={v.person} size={42} />} title={v.person.name} sub={[ago(v.at), v.reaction && t(REACTION[v.reaction][0]), ...v.answers.map((a) => (a.q ? `${a.q}: ${a.a}` : a.a))].filter(Boolean).join(' · ')}{...(said && { children: <Button small onClick={() => onShare(said.q, said.a)}>{t('Partilhar resposta')}</Button> })} />; })}</ul> : <Text>{t('Ainda ninguém viu. Dura 24 horas.')}</Text>}</Dialog>;
}
