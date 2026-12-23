import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle, MessagesSquare, Search } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { q } from '../api/queries';
import type { Chat } from '../api/types';
import { chatFace, chatStatus, Thread } from '../features/Thread';
import { Page } from '../layout/Page';
import { ago, firstName, fold } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Avatar, Card, Empty, Go, Icon, iconLink, inputStyle } from '../ui/controls';
import { RowsSkeleton } from '../ui/Skeleton';

type View = 'todas' | 'porler' | 'grupos';
const s = stylex.create({
  inner: { minHeight: 0, display: 'flex', flexDirection: 'column', paddingBottom: { default: 24, [bp.compact]: 'calc(80px + env(safe-area-inset-bottom))' } },
  innerThread: { paddingInline: { default: 40, [bp.phone]: 0 }, paddingTop: { default: 24, [bp.phone]: 0 }, paddingBottom: { default: 24, [bp.phone]: 0 } },
  frame: { flexGrow: 1, flexBasis: 0, minHeight: 0, display: 'grid', gridTemplateColumns: { default: 'minmax(280px, 360px) minmax(0, 1fr)', [bp.compact]: 'minmax(0, 1fr)' }, gridTemplateRows: 'minmax(0, 1fr)', overflow: 'hidden' },
  list: { display: 'flex', flexDirection: 'column', minHeight: 0, borderRightWidth: { default: 1, [bp.compact]: 0 }, borderRightStyle: 'solid', borderRightColor: c.rule },
  thread: { minHeight: 0 },
  offCompact: { display: { default: null, [bp.compact]: 'none' } },
  searchBox: { position: 'relative', padding: 14 },
  search: { paddingRight: 42 },
  searchIcon: { position: 'absolute', right: 28, top: 27, color: c.muted, pointerEvents: 'none' },
  scroll: { overflowY: 'auto', flexGrow: 1, paddingInline: 8, paddingBottom: 8 },
  row: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 72, paddingBlock: 10, paddingInline: 10, borderRadius: 12, backgroundColor: { default: 'transparent', ':hover': c.inset }, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: -2 },
  on: { backgroundColor: { default: c.soft, ':hover': c.soft } },
  live: { color: c.live, fontWeight: 600 },
  fresh: { color: c.link, fontWeight: 650 },
  body: { flexGrow: 1 },
  line: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  name: { fontWeight: 650, fontSize: 15 },
  bold: { fontWeight: 750, color: c.ink },
  cut: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  sub: { color: c.muted, fontSize: 14 },
  when: { flexShrink: 0, color: c.muted, fontSize: 12 },
  unread: { flexShrink: 0, minWidth: 22, height: 22, paddingInline: 6, borderRadius: 11, backgroundColor: c.solid, color: c.onSolid, fontSize: 12, fontWeight: 700, lineHeight: '22px', textAlign: 'center' },
  head: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 68, paddingInline: { default: 20, [bp.phone]: 8 }, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: c.rule },
  back: { display: { default: 'none', [bp.compact]: 'grid' } },
  who: { lineHeight: 1.35 },
  flat: { borderRadius: { default: 14, [bp.phone]: 0 } },
  center: { display: { default: 'grid', [bp.compact]: 'none' }, alignContent: 'center' },
});

function Row({ chat, on }: { chat: Chat; on: boolean }) {
  const m = chat.last, from = m?.mine ? 'Tu: ' : chat.isGroup && m ? `${firstName(m.from.name)}: ` : '';
  return (
    <li>
      <Go to={`/mensagens/${chat.id}`} aria-current={on ? 'page' : undefined} style={[s.row, on && s.on]}>
        <Avatar who={chatFace(chat)} size={48} square={chat.isGroup} presence={!chat.isGroup} />
        <span {...stylex.props(s.body)}>
          <span {...stylex.props(s.line)}><strong {...stylex.props(s.name, s.cut)}>{chat.name}</strong>{m && <span {...stylex.props(s.when, chat.unread > 0 && s.fresh)}>{ago(m.at)}</span>}</span>
          <span {...stylex.props(s.line)}><span {...stylex.props(s.sub, s.cut, chat.unread > 0 && s.bold, !!chat.typing && s.live)}>{chat.typing ? 'A escrever…' : `${from}${m?.text || (m?.photo ? 'Fotografia' : '')}`}</span>{chat.unread > 0 && <span aria-label={`${chat.unread} por ler`} {...stylex.props(s.unread)}>{chat.unread}</span>}</span>
        </span>
      </Go>
    </li>
  );
}

export default function Messages() {
  const { id } = useParams(), { data: chats, error } = useQuery(q.chats);
  const [view, setView] = useState<View>('todas'), [text, setText] = useState('');
  const list = chats?.filter((x) => (view === 'porler' ? x.unread > 0 : view === 'grupos' ? x.isGroup : true) && fold(x.name).includes(fold(text)));
  const unread = chats?.filter((x) => x.unread > 0).length ?? 0;
  return (
    <Page title="Mensagens" tabs={[{ id: 'todas', label: 'Todas', icon: MessagesSquare }, { id: 'porler', label: 'Por ler', count: unread }, { id: 'grupos', label: 'Grupos' }]} tab={view} onTab={setView}
      hideHead={!!id} style={[s.inner, !!id && s.innerThread]}>
      <Card style={[s.frame, !!id && s.flat]}>
        <div {...stylex.props(s.list, !!id && s.offCompact)}>
          <div {...stylex.props(s.searchBox)}><input type="search" aria-label="Procurar conversa" placeholder="Procurar conversa" value={text} onChange={(e) => setText(e.target.value)} {...stylex.props(inputStyle, s.search)} /><Icon as={Search} style={s.searchIcon} /></div>
          <div {...stylex.props(s.scroll)}>
            {error ? <Empty icon={MessageCircle} title="Não foi possível abrir">{error.message}</Empty> : !list ? <RowsSkeleton /> : list.length ? <ul>{list.map((x) => <Row key={x.id} chat={x} on={x.id === id} />)}</ul>
              : <Empty icon={MessageCircle} title={text ? 'Nenhuma conversa com esse nome' : view === 'porler' ? 'Leste tudo' : 'Sem conversas'} />}
          </div>
        </div>
        <div {...stylex.props(s.thread, !id && s.center)}>
          {id ? (
            <Thread key={id} id={id} header={(chat) => (
              <header {...stylex.props(s.head)}>
                <Go to="/mensagens" aria-label="Voltar às conversas" style={[iconLink, s.back]}><Icon as={ArrowLeft} size={22} /></Go>
                {chat && <><Avatar who={chatFace(chat)} size={42} square={chat.isGroup} presence={!chat.isGroup} /><div {...stylex.props(s.who)}>{chat.isGroup ? <strong {...stylex.props(s.name)}>{chat.name}</strong> : <Go to={`/perfil/${chat.id}`} style={s.name}>{chat.name}</Go>}<div aria-live="polite" {...stylex.props(s.sub, (!!chat.typing || (!chat.isGroup && chat.people[0]?.online)) && s.live)}>{chatStatus(chat)}</div></div></>}
              </header>
            )} />
          ) : <Empty icon={MessagesSquare} title="Escolhe uma conversa">As tuas mensagens ficam guardadas neste navegador.</Empty>}
        </div>
      </Card>
    </Page>
  );
}
