// O cartão que aparece ao parar o rato sobre o nome ou a cara de alguém. Só mostra o que o perfil já mostra.
import * as stylex from '@stylexjs/stylex';
import { Briefcase, Hand, MapPin, MessageCircle } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { useGet, useGetIf } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, plural } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { c, font } from '../theme/tokens.stylex';
import { Avatar, Button, Go, Icon } from '../ui/controls';
import { aiming } from '../ui/aim';
import { Faces } from '../ui/Faces';
import { Photo } from '../ui/media';
import { show } from '../ui/modal';
import { parting, still } from '../ui/motion';
import { Say } from './Notes';
import { FollowButton, FriendButton, useOpenChat, useWave } from './people';
import { Verified } from './PostCard';

const WIDE = 324, GAP = 8;
const s = stylex.create({
  card: { position: 'fixed', zIndex: 50, width: WIDE, borderRadius: 16, overflow: 'hidden', backgroundColor: c.wash, color: c.ink, boxShadow: `0 0 0 1px ${c.edge}, ${c.float}` }, at: (left: number, top: number) => ({ left, top }),
  band: { position: 'relative', height: 92, overflow: 'hidden', padding: '12px 16px 0 104px', backgroundColor: c.deck, color: c.ink }, say: { fontFamily: font.big, fontSize: 16, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-.025em', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, photo: { position: 'absolute', inset: 0 },
  body: { display: 'grid', gap: 12, padding: '0 16px 16px' }, face: { position: 'relative', width: 'fit-content', marginTop: -44, padding: 4, borderRadius: '50%', backgroundColor: c.wash }, name: { fontSize: 20, fontWeight: 700, letterSpacing: '-.02em', textDecorationLine: { default: 'none', ':hover': 'underline' } }, sub: { display: 'block', color: c.muted, fontSize: 14 }, live: { color: c.live, fontWeight: 600 },
  fact: { display: 'flex', alignItems: 'center', gap: 8, color: c.second, fontSize: 14 }, facts: { display: 'grid', gap: 8 }, acts: { display: 'flex', flexWrap: 'wrap', gap: 8 },
});
function Peek({ handle, link, onClose }: { handle: string; link: HTMLElement; onClose: () => void }) {
  const { data: who, error } = useGet('getProfile', { who: handle }), { data: common } = useGetIf(who?.mutual && who.friendship !== 'eu' ? who.id : undefined, 'getLinks', { who: who?.id ?? '', what: 'comum' }), chat = useOpenChat(), wave = useWave(), box = useRef<HTMLDivElement>(null), [spot, setSpot] = useState<[number, number]>(), { pathname } = useLocation(), first = useRef(pathname);
  const wanted = !!who && who.friendship !== 'eu' && !who.blocked;
  useEffect(() => { if (error || (who && !wanted) || pathname !== first.current) onClose(); }, [error, who, wanted, pathname, onClose]);
  // Por baixo do nome; se não couber, por cima.
  useLayoutEffect(() => { const el = box.current; if (!el) return; const r = link.getBoundingClientRect(), h = el.offsetHeight, below = r.bottom + GAP; setSpot([Math.max(12, Math.min(r.left - 16, innerWidth - WIDE - 12)), below + h < innerHeight - 12 ? below : Math.max(12, r.top - GAP - h)]); }, [link, wanted, common]);
  useLayoutEffect(() => (wanted ? parting(6)(box.current) : undefined), [wanted]);
  useEffect(() => { if (wanted && !still()) box.current?.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'ease-out' }); }, [wanted]);
  useEffect(() => {
    let leaving: ReturnType<typeof setTimeout> | undefined; const stay = () => { clearTimeout(leaving); leaving = undefined; };
    let from: [number, number] | undefined; const over = (e: PointerEvent) => { const k = e.target as Element, at: [number, number] = [e.clientX, e.clientY]; if (link.contains(k) || box.current?.contains(k)) { from = at; stay(); } else if (from && box.current && aiming(from, at, box.current.getBoundingClientRect())) { stay(); leaving = setTimeout(onClose, 320); } else leaving ??= setTimeout(onClose, 160); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }, down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    addEventListener('pointermove', over); addEventListener('keydown', key); addEventListener('pointerdown', down); addEventListener('scroll', onClose, true);
    return () => { stay(); removeEventListener('pointermove', over); removeEventListener('keydown', key); removeEventListener('pointerdown', down); removeEventListener('scroll', onClose, true); };
  }, [link, onClose]);
  if (!who || !wanted) return null;
  const to = `/perfil/${who.handle}`;
  return createPortal(
    <div ref={box} role="group" aria-label={t('Cartão de {name}', { name: who.name })} data-gente {...stylex.props(s.card, s.at(...(spot ?? [-9999, 0])))}>
      <div {...stylex.props(deckTheme, s.band)}>{who.cover ? <span {...stylex.props(s.photo)}><Photo id={who.cover} /></span> : !who.note && <p {...stylex.props(s.say)}>{who.bio}</p>}</div>
      <div {...stylex.props(s.body)}>
        <div><div {...stylex.props(s.face)}><Go to={to} aria-hidden tabIndex={-1}><Avatar who={who} size={64} presence /></Go>{who.note && <Say big side text={who.note.text} />}</div><Go to={to} style={s.name}>{who.name}</Go><Verified on={who.verified} /><span {...stylex.props(s.sub)}>@{who.handle}{who.followsMe && `, ${t('segue-te')}`}{who.friendship === 'amigo' && (who.online ? <>, <span {...stylex.props(s.live)}>{t('Está por cá')}</span></> : who.lastSeen && `, ${t('visto {when}', { when: ago(who.lastSeen) })}`)}</span></div>
        <div {...stylex.props(s.facts)}>{who.work && <span {...stylex.props(s.fact)}><Icon as={Briefcase} size={16} />{who.work}</span>}{who.city && <span {...stylex.props(s.fact)}><Icon as={MapPin} size={16} />{who.city}</span>}<span {...stylex.props(s.fact)}>{who.mutual ? <>{common && <Faces who={common} of={who.mutual} />}{plural(who.mutual, 'amigo em comum', 'amigos em comum')}</> : <>{who.counts.friends!==null&&plural(who.counts.friends,'amigo','amigos')} {who.counts.followers !== null && <>{who.counts.friends!==null?', ':''}{plural(who.counts.followers, 'seguidor', 'seguidores')}</>}</>}</span></div>
        <div {...stylex.props(s.acts)}>{who.friendship === 'amigo' ? <Button small variant="primary" icon={MessageCircle} onClick={() => { onClose(); void chat(who.id); }}>{t('Mensagem')}</Button> : <FriendButton who={who} small />}{who.friendship === 'amigo' ? <><Button small icon={Hand} onClick={() => { onClose(); wave(who); }}>{t('Acenar')}</Button><FriendButton who={who} small /></> : !who.hidden && <FollowButton who={who} small />}</div>
      </div>
    </div>, document.body);
}
let shown: HTMLElement | undefined;
export function openPeek(handle: string, link: HTMLElement) {
  if (shown) return; shown = link;
  show((close) => <Peek handle={handle} link={link} onClose={() => { shown = undefined; close(); }} />);
}
