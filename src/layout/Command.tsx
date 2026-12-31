// A paleta: escreve-se o que se quer e vai-se lá. Abre e fecha sem animação, porque é para se usar muitas vezes ao dia.
import * as stylex from '@stylexjs/stylex';
import { CornerDownLeft, Search, X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { useGet, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { prefetch } from '../routes';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Icon, IconButton } from '../ui/controls';
import { show } from '../ui/modal';
import { byUse, DO, match, PLACES, used, type Command } from './commands';
import { swallow } from '../ui/swallow';
import { firstName } from '../lib/util';
import './paleta.css';

const s = stylex.create({
  // Ao alcance do polegar no telemóvel, e a meio do olhar no computador.
  box: { position: 'fixed', inset: 0, margin: 'auto', marginTop: { default: '12dvh', [bp.phone]: 'auto' }, marginBottom: { default: 'auto', [bp.phone]: 'calc(var(--teclado, 0px) + 10px + env(safe-area-inset-bottom))' }, padding: 0, width: { default: 'min(580px, calc(100vw - 32px))', [bp.phone]: 'calc(100vw - 20px)' }, maxWidth: 'none', maxHeight: { default: 'min(560px, 76dvh)', [bp.phone]: 'calc(100dvh - var(--teclado, 0px) - 40px - env(safe-area-inset-top))' }, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, borderRadius: 24, overflow: 'hidden', backgroundColor: c.paper, color: c.ink, boxShadow: c.float, '::backdrop': { backgroundColor: '#14171f80' } },
  in: { display: 'flex', flexDirection: { default: 'column', [bp.phone]: 'column-reverse' }, maxHeight: 'inherit' },
  ask: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, paddingLeft: 20, paddingRight: 8, color: c.muted, borderStyle: 'solid', borderColor: c.edge, borderWidth: 0, borderBottomWidth: { default: 1, [bp.phone]: 0 }, borderTopWidth: { default: 0, [bp.phone]: 1 } },
  input: { flexGrow: 1, minHeight: 48, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: c.ink, fontSize: 16, '::placeholder': { color: c.muted, opacity: 1 } },
  list: { flexGrow: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: 8 },
  name: { padding: '12px 12px 4px', fontSize: 13, fontWeight: 600, color: c.muted },
  row: { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 48, paddingInline: 12, borderRadius: 12, fontSize: 16, fontWeight: 500, color: c.ink, cursor: 'pointer' }, on: { backgroundColor: c.hover },
  what: { flexGrow: 1, minWidth: 0 }, note: { display: 'block', color: c.muted, fontSize: 13, fontWeight: 400, lineHeight: 1.3, paddingBottom: 3 }, face: { display: 'grid', placeItems: 'center', width: 32, height: 32, flexShrink: 0 },
  key: { display: { default: 'inline', [bp.phone]: 'none' }, paddingInline: 8, paddingBlock: 2, borderRadius: 6, borderWidth: 1, borderStyle: 'solid', borderColor: c.edge, color: c.muted, fontSize: 12 }, enter: { color: c.muted },
});
interface Hit { id: string; label: string; note?: string; icon?: LucideIcon; who?: Parameters<typeof Avatar>[0]['who']; square?: boolean; key?: string; score: number; go: () => void; warm?: string }
let open = false;
export function openCommand(start = '') { if (open) return; open = true; show((close) => <Palette start={start} onClose={() => { open = false; close(); }} />); }

function Palette({ start, onClose }: { start: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), list = useRef<HTMLDivElement>(null), me = useMe(), navigate = useNavigate(), [text, setText] = useState(start), [at, setAt] = useState(0), { data: people } = useGet('getPeople'), { data: groups } = useGet('getGroups'), q = text.trim();
  useEffect(() => { const el = ref.current!; el.showModal(); return () => { open = false; }; }, []);
  // Em alguns telemóveis o teclado tapa a página em vez de a encolher.
  useEffect(() => { const v = window.visualViewport; if (!v) return; const fit = () => ref.current?.style.setProperty('--teclado', `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`); fit(); v.addEventListener('resize', fit); v.addEventListener('scroll', fit); return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); }; }, []);
  const sets = useMemo((): [string, Hit[]][] => {
    const to = (path: string) => () => { onClose(); void navigate(path); }, of = (k: Command): Hit => ({ id: k.id, label: t(k.label), icon: k.icon, ...(k.key && { key: k.key }), score: match(q, t(k.label), k.also ?? ''), ...(k.to && { warm: k.to }), go: () => { used(k.id); if (k.to) to(k.to)(); else { onClose(); k.run?.(); } } }), top = (l: Hit[], n: number) => l.filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, n);
    const face = (p: NonNullable<typeof people>[number]): Hit => ({ id: `u:${p.id}`, label: p.name, note: `@${p.handle}`, who: p, score: match(q.replace(/^@/, ''), p.name, p.handle), warm: `/perfil/${p.handle}`, go: to(`/perfil/${p.handle}`) });
    // Antes de escrever: o que se faz mais em quadros, a gente que está por cá em caras e as páginas em lista.
    if (!q) return ([[t('Fazer'), byUse(DO).slice(0, 4).map(of)], [t('Gente'), [...(people ?? [])].filter((p) => p.friendship === 'amigo').sort((a, b) => +b.online - +a.online).slice(0, 6).map(face)], [t('Ir para'), byUse(PLACES(me.handle)).slice(0, 6).map(of)]] as [string, Hit[]][]).filter(([, l]) => l.length);
    const who = (people ?? []).map(face), where = (groups ?? []).map((g): Hit => ({ id: `g:${g.id}`, label: g.name, note: t('Comunidade'), who: g, square: true, score: match(q, g.name), warm: `/grupos/${g.id}`, go: to(`/grupos/${g.id}`) }));
    const all: Hit = { id: 'tudo', label: t('Procurar «{q}» em todo o Lusorae', { q }), icon: Search, score: 1, warm: '/pesquisa', go: to(`/pesquisa?q=${encodeURIComponent(q)}`) };
    return ([[t('Fazer e abrir'), top([...DO, ...PLACES(me.handle)].map(of), 4)], [t('Pessoas'), top(who, 4)], [t('Comunidades'), top(where, 3)], [t('Pesquisar'), [all]]] as [string, Hit[]][]).filter(([, l]) => l.length);
  }, [q, people, groups, me.handle, navigate, onClose]);
  const flat = sets.flatMap(([, l]) => l), now = flat[Math.min(at, flat.length - 1)];
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); if (now?.warm) prefetch(now.warm); }, [now?.id, now?.warm]);
  const key = (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); setAt((Math.min(at, flat.length - 1) + d + flat.length) % flat.length); } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); now?.go(); } };
  return (
    <dialog ref={ref} data-paleta aria-label={t('Procurar ou abrir')} onClose={onClose} onPointerDown={(e) => { if (e.target === e.currentTarget) { swallow(e); onClose(); } }} {...stylex.props(s.box)}>
      <div {...stylex.props(s.in)}>
        <div role="search" data-desenrola {...stylex.props(s.ask)}><Icon as={Search} /><input autoFocus role="combobox" aria-expanded aria-controls="paleta" aria-activedescendant={now && `paleta-${now.id}`} aria-label={t('O que procuras?')} placeholder={t('Procurar ou fazer alguma coisa')} enterKeyHint="go" autoComplete="off" maxLength={80} value={text} onChange={(e) => { setText(e.target.value); setAt(0); }} onKeyDown={key} {...stylex.props(s.input)} /><IconButton label={t('Fechar')} icon={X} onClick={onClose} /></div>
        <div ref={list} id="paleta" role="listbox" aria-label={t('Resultados')} {...stylex.props(s.list)}>
          {sets.map(([name, l]) => <div key={name} role="group" aria-label={name} className="pa-grupo" data-forma={q ? undefined : name === t('Fazer') ? 'quadros' : name === t('Gente') ? 'caras' : 'duas'}><div aria-hidden {...stylex.props(s.name)}>{name}</div><div role="presentation">{l.map((h) => { const on = h === now; return <div key={h.id} id={`paleta-${h.id}`} role="option" aria-selected={on} onPointerMove={() => { const i = flat.indexOf(h); if (i !== at) setAt(i); }} onClick={h.go} {...stylex.props(s.row, on && s.on)}><span {...stylex.props(s.face)}>{h.who ? <Avatar who={h.who} size={q ? 32 : 48} square={!!h.square} presence={!h.square} /> : h.icon && <Icon as={h.icon} />}</span><span {...stylex.props(s.what)}>{q || !h.who ? h.label : firstName(h.label)}{h.note && <span {...stylex.props(s.note)}>{h.note}</span>}</span>{h.key ? <kbd {...stylex.props(s.key)}>{h.key}</kbd> : on && <Icon as={CornerDownLeft} size={16} style={s.enter} />}</div>; })}</div></div>)}
        </div>
      </div>
    </dialog>
  );
}
