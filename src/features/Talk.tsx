// No computador, as conversas estão sempre à mão no canto do ecrã.
import * as stylex from '@stylexjs/stylex';
import { ChevronDown, Maximize2, MessageCircle, SquarePen } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';
import type { Chat } from '../../core/types';
import { useGet } from '../api/queries';
import { typing } from '../layout/live';
import { t } from '../lib/i18n';
import { ago } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { c } from '../theme/tokens.stylex';
import { Button, Go, Icon, IconButton, iconLink } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { ChatFace, LastState } from './ChatFace';
import { chatFace, chatStatus, lastLine } from './chat-lib';
import { newChat } from './forms';
import { openChat } from './dock-state';
import { Near } from './Near';
import { INK } from './rows';
import './desk.css';

export const DESK = { ...INK, '--deck': c.deck, '--solid': c.solid, '--on-solid': c.onSolid, '--float': c.float } as CSSProperties;
const deck = stylex.props(deckTheme).className ?? '';
const usual = (x: Chat) => !x.request && !x.archived && !x.locked;

export function Talk({ count, slim }: { count: number; /** Já há conversas abertas ao lado: fica só o símbolo. */ slim: boolean }) {
  const { data } = useGet('getChats'), [open, setOpen] = useState(false), box = useRef<HTMLElement>(null), list = data?.filter(usual) ?? [], shut = () => box.current?.hidePopover();
  const waiting = list.filter((x) => x.unread > 0 && !x.muted), faces = (waiting.length ? waiting : list).slice(0, 3).map((x) => ({ ...chatFace(x), id: x.id }));
  return <>
    <button type="button" data-moldura popoverTarget="conversas" data-conversas data-fina={slim || undefined} className={`d-pilula ${deck}`} style={DESK} aria-label={count ? t('Conversas, {n} por ler', { n: count }) : t('Conversas')}>
      <Icon as={MessageCircle} size={22} /><span className="d-rotulo">{t('Mensagens')}</span>{count > 0 && <span className="d-conta">{Math.min(count, 99)}</span>}<span className="d-caras"><Faces who={faces} size={24} on="deck" /></span>
    </button>
    <section ref={box} id="conversas" popover="auto" aria-label={t('Conversas')} className="d-caixa d-fundo" style={DESK} onToggle={(e) => setOpen(e.newState === 'open')}>
      {open && <>
        <header className={`d-topo ${deck}`} style={DESK}><h2>{t('Mensagens')}</h2><IconButton label={t('Nova conversa')} icon={SquarePen} size={19} onClick={() => { shut(); newChat(openChat); }} /><Go to="/mensagens" aria-label={t('Abrir em página inteira')} data-dica={t('Abrir em página inteira')} style={iconLink} onClick={shut}><Icon as={Maximize2} size={18} /></Go><IconButton label={t('Fechar')} icon={ChevronDown} onClick={shut} /></header>
        <div className="d-rolo" onClick={(e) => { if ((e.target as Element).closest('.d-perto button')) shut(); }}><Near small />
          <ul>{list.slice(0, 20).map((x) => <Line key={x.id} chat={x} pick={() => { shut(); openChat(x.id); }} />)}</ul>
          {data && !list.length && <div className="d-nada"><p>{t('Ainda não tens conversas. Diz olá a alguém.')}</p><Button small icon={SquarePen} onClick={() => { shut(); newChat(openChat); }}>{t('Nova conversa')}</Button></div>}
        </div>
      </>}
    </section>
  </>;
}
function Line({ chat, pick }: { chat: Chat; pick: () => void }) {
  const who = typing.use()[chat.id]?.who, busy = !!who || !!chat.typing, fresh = chat.unread > 0;
  return <li><button type="button" className="d-linha" data-nova={fresh || undefined} onClick={pick}><ChatFace chat={chat} size={48} presence /><span className="d-corpo"><strong>{chat.name}</strong><span className="d-fala"><span data-viva={busy || undefined}>{busy ? chatStatus(chat, who) : lastLine(chat)}</span>{chat.last && !busy && <span className="d-hora">{ago(chat.last.at)}</span>}</span></span>{fresh && <span className="d-conta" aria-label={t('{n} por ler', { n: chat.unread })}>{chat.unread}</span>}{!busy && <LastState chat={chat} />}</button></li>;
}
