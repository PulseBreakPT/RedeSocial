// No computador, as conversas estão sempre à mão no canto do ecrã.
import * as stylex from '@stylexjs/stylex';
import { ChevronDown, Maximize2, MessageCircle, SquarePen } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';
import { useLocation } from 'react-router';
import type { Chat } from '../../core/types';
import { useGet } from '../api/queries';
import { typing } from '../layout/live';
import { t } from '../lib/i18n';
import { deckTheme, liquid, night } from '../theme/themes';
import { c } from '../theme/tokens.stylex';
import { Button, Go, Icon, IconButton, iconLink } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { ChatFace, LastIcon, LastState } from './ChatFace';
import { chatFace, chatStatus, lastLine, stamp } from './chat-lib';
import { newChat } from './forms';
import { openChat } from './dock-state';
import { Near } from './Near';
import { INK } from './rows';
import { bloom } from '../ui/bloom';
import './desk.css';

export const DESK = { ...INK, '--deck': c.deck, '--solid': c.solid, '--on-solid': c.onSolid, '--float': c.float } as CSSProperties;
const deck = stylex.props(deckTheme).className ?? '', dark = stylex.props(night).className ?? '', agua = stylex.props(liquid).className ?? '';
const usual = (x: Chat) => !x.request && !x.archived && !x.locked;

type Seen = 'todas' | 'porler' | 'grupos';
/** O número de mensagens já se vê no menu, mesmo ao lado. */
export function Talk({ count, slim }: { count: number; /** Já há conversas abertas ao lado: fica só o símbolo. */ slim: boolean }) {
  const { data } = useGet('getChats'), [open, setOpen] = useState(false), [seen, setSeen] = useState<Seen>('todas'), home = useLocation().pathname === '/', box = useRef<HTMLElement>(null), all = data?.filter(usual) ?? [], shut = () => box.current?.hidePopover();
  const waiting = all.filter((x) => x.unread > 0 && !x.muted), faces = (waiting.length ? waiting : all).slice(0, 3).map((x) => ({ ...chatFace(x), id: x.id })), list = all.filter((x) => (seen === 'porler' ? x.unread > 0 : seen === 'grupos' ? x.isGroup : true)), late = all.filter((x) => x.unread > 0).length;
  const views: [Seen, string, number?][] = [['todas', t('Todas')], ['porler', t('Por ler'), late], ['grupos', t('Grupos')]];
  return <>
    <button type="button" data-moldura popoverTarget="conversas" data-conversas data-fina={slim || undefined} data-curta={home ? undefined : ''} className={`d-pilula ${deck}`} style={DESK} aria-label={count ? t('Conversas, {n} por ler', { n: count }) : t('Conversas')}>
      <Icon as={MessageCircle} size={22} /><span className="d-rotulo">{t('Mensagens')}</span><span className="d-caras"><Faces who={faces} size={28} on="deck" /></span>
    </button>
    <section ref={box} id="conversas" popover="auto" aria-label={t('Conversas')} className={`d-caixa d-fundo ${agua}`} style={DESK} onToggle={(e) => { const on = e.newState === 'open', r = e.currentTarget.parentElement?.querySelector('[data-conversas]')?.getBoundingClientRect(); setOpen(on); if (r) bloom(e.currentTarget, { x: r.left, y: r.top, w: r.width, h: r.height }, on); }}>
      {open && <>
        <header className={`d-cimo ${dark}`} style={DESK}><div><h2>{t('Mensagens')}</h2><IconButton label={t('Nova conversa')} icon={SquarePen} size={19} onClick={() => { shut(); newChat(openChat); }} /><Go to="/mensagens" aria-label={t('Abrir em página inteira')} data-dica={t('Abrir em página inteira')} style={iconLink} onClick={shut}><Icon as={Maximize2} size={18} /></Go><IconButton label={t('Fechar')} icon={ChevronDown} onClick={shut} /></div>
          <div role="group" aria-label={t('Que conversas mostrar')}>{views.map(([k, name, n]) => <button key={k} type="button" aria-pressed={seen === k} onClick={() => setSeen(k)}>{name}{!!n && <b>{n}</b>}</button>)}</div></header>
        <div className="d-rolo" onClick={(e) => { if ((e.target as Element).closest('.d-perto button')) shut(); }}>{seen === 'todas' && <Near small />}
          <ul>{list.slice(0, 20).map((x) => <Line key={x.id} chat={x} pick={() => { shut(); openChat(x.id); }} />)}</ul>
          {data && !list.length && (seen === 'todas' ? <div className="d-nada"><p>{t('Ainda não tens conversas. Diz olá a alguém.')}</p><Button small icon={SquarePen} onClick={() => { shut(); newChat(openChat); }}>{t('Nova conversa')}</Button></div> : <div className="d-nada"><p>{seen === 'porler' ? t('Não te falta ler nada') : t('Ainda não tens grupos')}</p><Button small onClick={() => setSeen('todas')}>{t('Ver todas')}</Button></div>)}
        </div>
      </>}
    </section>
  </>;
}
function Line({ chat, pick }: { chat: Chat; pick: () => void }) {
  const who = typing.use()[chat.id], busy = !!who || !!chat.typing, fresh = chat.unread > 0;
  return <li><button type="button" className="d-linha" data-nova={fresh || undefined} onClick={pick}><ChatFace chat={chat} size={48} presence /><span className="d-corpo"><strong>{chat.name}</strong><span className="d-fala" data-viva={busy || undefined}>{busy ? chatStatus(chat, who) : <><LastIcon chat={chat} />{lastLine(chat)}</>}</span></span><span className="d-fim">{chat.last && <span className="d-hora">{stamp(chat.last.at)}</span>}{fresh ? <span className="d-conta" data-calada={chat.muted || undefined} aria-label={t('{n} por ler', { n: chat.unread })}>{chat.unread}</span> : !busy && <LastState chat={chat} />}</span></button></li>;
}
