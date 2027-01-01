// Tabelas em memória com índices. Cada escrita é comunicada para fora, onde fica guardada:
// no navegador em IndexedDB, no servidor em SQLite ou Postgres.
import type * as T from './types';
import type { AdminConfigVersion } from './adminConfig';
import type { AccountReviewRow } from './accountCare';
import type { TrendMeasure } from './adminTrends';
import type { OpsRecordRow, OpsPilotRow } from './opsAdmin';
import type { AdminRuleVersion } from './adminRules';

type Keys = string | string[] | undefined;
const ids = (...values: (string | undefined)[]) => values.filter((v): v is string => !!v);
export type Wrote = (table: string, id: string, row: unknown | null) => void;

export class Table<R extends { id: string }, I extends string = never> {
  private rows = new Map<string, R>();
  private maps = new Map<string, Map<string, Set<string>>>();
  private keys = new Map<string, Map<string, string[]>>();
  constructor(readonly name: string, private indexes: Record<I, (r: R) => Keys>, private wrote: Wrote) { for (const k in indexes) this.maps.set(k, new Map()); }

  get(id: string | undefined): R | undefined { return id === undefined ? undefined : this.rows.get(id); }
  has(id: string) { return this.rows.has(id); }
  all(): R[] { return [...this.rows.values()]; }
  get size() { return this.rows.size; }
  by(index: I, key: string): R[] { const s = this.maps.get(index)!.get(key); return s ? [...s].map((id) => this.rows.get(id)!) : []; }
  count(index: I, key: string) { return this.maps.get(index)!.get(key)?.size ?? 0; }

  put(row: R): R { this.load(row); this.wrote(this.name, row.id, row); return row; }
  patch(id: string, change: Partial<R>): R { return this.put({ ...this.rows.get(id)!, ...change }); }
  del(id: string) { if (this.rows.has(id)) { this.forget(id); this.wrote(this.name, id, null); } }
  /** Entra sem avisar: usado ao arrancar e quando a mudança já vem guardada de outro separador. */
  load(row: R) {
    this.forget(row.id);
    this.rows.set(row.id, row);
    const mine = new Map<string, string[]>();
    for (const k in this.indexes) {
      const v = this.indexes[k](row), list = v === undefined ? [] : Array.isArray(v) ? v : [v], map = this.maps.get(k)!;
      for (const key of list) { let s = map.get(key); if (!s) map.set(key, s = new Set()); s.add(row.id); }
      mine.set(k, list);
    }
    this.keys.set(row.id, mine);
  }
  forget(id: string) {
    for (const [k, list] of this.keys.get(id) ?? []) for (const key of list) { const map = this.maps.get(k)!, s = map.get(key); s?.delete(id); if (s && !s.size) map.delete(key); }
    this.keys.delete(id);
    this.rows.delete(id);
  }
}

export function createDb(wrote: Wrote = () => {}) {
  const t = <R extends { id: string }, I extends string = never>(name: string, indexes = {} as Record<I, (r: R) => Keys>) => new Table<R, I>(name, indexes, wrote);
  return {
    users: t<T.UserRow,  'handle' | 'media'>('users', { media: r => ids(r.photo, r.cover), handle: (r) => r.handle }),
    edges: t<T.EdgeRow, 'from' | 'to'>('edges', { from: (r) => `${r.kind}:${r.from}`, to: (r) => `${r.kind}:${r.to}` }),
    albums: t<T.AlbumRow, 'user' | 'group' | 'media'>('albums', { media: r => r.photos.map(p => p.media.id), user: (r) => [r.user, ...r.with], group: (r) => r.group }),
    capsules: t<T.CapsuleRow, 'user' | 'closed' | 'media'>('capsules', { media: r => r.parts.flatMap(p => p.media.map(m => m.id)), user: (r) => [r.user, ...r.with], closed: (r) => (r.told ? undefined : 'sim') }),
    challenges: t<T.ChallengeRow, 'group'>('challenges', { group: (r) => r.group }),
    lists: t<T.ListRow, 'user'>('lists', { user: (r) => r.user }),
    media: t<T.MediaRow, 'owner'>('media', { owner: (r) => r.owner }),
    posts: t<T.PostRow, 'asked' | 'mirror' | 'veil' | 'author' | 'group' | 'repost' | 'quote' | 'status' | 'tagged' | 'chain' | 'duet' | 'sound' | 'media'>('posts', { asked: (r) => r.asked?.id, mirror: (r) => r.mirror, veil: (r) => r.veil, media: r => r.media.map(m => m.id), chain: (r) => r.chain?.id, duet: (r) => r.duet, sound: (r) => r.sound, author: (r) => [r.author, ...r.co], group: (r) => r.group, repost: (r) => r.repost, quote: (r) => r.quote, status: (r) => (r.status === 'publicado' ? undefined : r.status), tagged: (r) => r.tagged }),
    comments: t<T.CommentRow, 'post' | 'author' | 'media' | 'veil'>('comments', { veil: (r) => r.veil, media: r => r.media?.id, post: (r) => r.post, author: (r) => r.author }),
    reactions: t<T.ReactionRow, 'target' | 'user'>('reactions', { target: (r) => r.target, user: (r) => r.user }),
    votes: t<T.VoteRow, 'target'>('votes', { target: (r) => r.target }),
    saves: t<T.SaveRow, 'user' | 'post'>('saves', { user: (r) => r.user, post: (r) => r.post }),
    boxes: t<T.BoxRow, 'user'>('boxes', { user: (r) => [r.user, ...r.shared] }),
    views: t<T.ViewRow, 'post' | 'user'>('views', { post: (r) => r.post, user: (r) => r.user }),
    hides: t<T.HideRow, 'user'>('hides', { user: (r) => r.user }),
    marks: t<T.MarkRow, 'user' | 'target' | 'due'>('marks', { user: (r) => `${r.user}:${r.kind}`, target: (r) => `${r.kind}:${r.target}`, due: (r) => (r.when ? 'sim' : undefined) }),
    lives: t<T.LiveRow>('lives'),
    signals: t<T.SignalRow>('signals'),
    stories: t<T.StoryRow, 'author' | 'chain' | 'media' | 'chat'>('stories', { chat: (r) => r.chat, media: r => ids(r.media?.id, ...r.stickers.map(k => k.media?.id)), author: (r) => r.author, chain: (r) => r.stickers.find((k) => k.chain)?.chain }),
    storyViews: t<T.StoryViewRow, 'story' | 'user'>('storyViews', { story: (r) => r.story, user: (r) => r.user }),
    highlights: t<T.HighlightRow, 'user' | 'story'>('highlights', { story: r => r.stories, user: (r) => r.user }),
    chats: t<T.ChatRow, 'group' | 'invite' | 'media' | 'club'>('chats', { club: (r) => r.club?.group, media: r => r.photo, group: (r) => r.group, invite: (r) => r.invite }),
    chatMembers: t<T.ChatMemberRow, 'chat' | 'user'>('chatMembers', { chat: (r) => r.chat, user: (r) => r.user }),
    messages: t<T.MessageRow, 'poll' | 'chat' | 'due' | 'until' | 'plan' | 'media'>('messages', { poll: (r) => (r.poll?.until && !r.poll.told && !r.due && !r.deleted ? 'aberta' : undefined), media: r => r.media.map(m => m.id), plan: (r) => (r.plan && !r.plan.cancelled && (!r.plan.reminded || (r.plan.every && !r.plan.next)) ? 'sim' : undefined), chat: (r) => r.chat, due: (r) => (r.due ? 'sim' : undefined), until: (r) => (r.until ? 'sim' : undefined) }),
    groups: t<T.GroupRow, 'media'>('groups', { media: r => ids(r.photo, r.cover) }),
    members: t<T.MemberRow, 'group' | 'user'>('members', { group: (r) => `${r.state}:${r.group}`, user: (r) => `${r.state}:${r.user}` }),
    events: t<T.EventRow, 'group' | 'host' | 'media' | 'chat' | 'open'>('events', { open: (r) => r.open, chat: (r) => r.chat, media: r => ids(r.cover, ...(r.photos ?? []).map(p => p.media.id)), group: (r) => r.group, host: (r) => r.host }),
    rsvps: t<T.RsvpRow, 'event' | 'user'>('rsvps', { event: (r) => r.event, user: (r) => r.user }),
    mentorships: t<T.MentorshipRow, 'group' | 'user'>('mentorships', { group: (r) => r.group, user: (r) => [r.mentor, r.learner] }),
    rooms: t<T.RoomRow, 'live' | 'chat' | 'link' | 'media'>('rooms', { media: r => r.record?.id, link: (r) => (r.ended ? undefined : r.link), live: (r) => (r.ended ? undefined : 'sim'), chat: (r) => (r.ended ? undefined : r.chat) }),
    roomMembers: t<T.RoomMemberRow, 'room' | 'user'>('roomMembers', { room: (r) => r.room, user: (r) => r.user }),
    roomLines: t<T.RoomLineRow, 'room'>('roomLines', { room: (r) => r.room }),
    callLinks: t<T.CallLinkRow, 'user' | 'guest'>('callLinks', { guest: (r) => r.guest, user: (r) => r.user }),
    memorials: t<T.MemorialRow, 'who' | 'by' | 'state'>('memorials', { who: (r) => r.who, by: (r) => r.by, state: (r) => r.state }),
    wishes: t<T.WishRow, 'to' | 'from'>('wishes', { to: (r) => r.to, from: (r) => r.from }),
    notices: t<T.NoticeRow, 'user' | 'key' | 'later' | 'post'>('notices', { post: (r) => /^\/p\/([^?]+)/.exec(r.href)?.[1], user: (r) => r.user, key: (r) => `${r.user}:${r.key}`, later: (r) => (r.until ? 'sim' : undefined) }),
    reports: t<T.ReportRow, 'state' | 'target' | 'by' | 'owner'>('reports', { state: (r) => r.state, target: (r) => r.target, by: (r) => r.by, owner: (r) => r.owner }),
    appeals: t<T.AppealRow, 'user' | 'report' | 'state'>('appeals', { user: (r) => r.user, report: (r) => r.report, state: (r) => r.state }),
    notes: t<T.NoteRow, 'post'>('notes', { post: (r) => r.post }),
    guards: t<T.GuardRow, 'child' | 'parent'>('guards', { child: (r) => r.child, parent: (r) => r.parent }),
    usage: t<T.UsageRow, 'user'>('usage', { user: (r) => r.user }),
    audit: t<T.AuditRow>('audit'),
    staffInvites: t<T.StaffInviteRow,'who'|'by'>('staffInvites',{who:r=>r.who,by:r=>r.by}),
    staffRoles: t<T.StaffRoleRow>('staffRoles'),
    accountReviews: t<AccountReviewRow,'user'>('accountReviews',{user:r=>r.user}),
    memberNotes: t<T.MemberNoteRow, 'about' | 'who' | 'group'>('memberNotes', { about: (r) => `${r.group}:${r.who}`, who: (r) => r.who, group: (r) => r.group }),
    staffNotes: t<T.StaffNoteRow, 'about'>('staffNotes', { about: (r) => r.about }),
    site: t<T.SiteRow>('site'),
    opsRecords: t<OpsRecordRow, 'kind' | 'owner'>('opsRecords', { kind: r => r.kind, owner: r => r.owner }),
    feedStudy:t<{id:string;views:number;yes:number;no:number;participants:number}>('feedStudy'),
    opsPilots: t<OpsPilotRow>('opsPilots'),
    asks: t<T.AskRow, 'scope' | 'user' | 'day'>('asks', { scope: (r) => r.scope, user: (r) => r.user, day: (r) => r.day && `${r.scope}:${r.day}` }),
    trendMeasures: t<TrendMeasure,'tag'>('trendMeasures',{tag:r=>r.tag}),
    adminConfig:t<AdminConfigVersion>('adminConfig'),
    vedadas: t<T.VedadaRow>('vedadas'),
    adminRules: t<AdminRuleVersion,'key'>('adminRules',{key:r=>r.key}),
  };
}
export type Db = ReturnType<typeof createDb>;
export const tableOf = (db: Db, name: string) => (db as unknown as Record<string, Table<{ id: string }>>)[name];
