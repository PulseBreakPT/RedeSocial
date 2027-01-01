import { active, blocked, memberOf, sealedFor, protectedProfile, validGroupInvite, seesPost, seesStory, tooSoon, type Ctx } from './ctx';
import { seat, visible } from './chats';
import { showComment } from './posts';
import { eventPhotoVisible, seesEvent } from './events';
import { canSeeRecording } from './rooms';
import type { PostRow } from './types';

/** Media identifiers are not access tokens. Re-evaluate the current audience on every
 * request. Staff roles never grant global access to raw attachments. */
export function canReadMedia(context: Ctx, id: string): boolean {
  const x = { ...context, staffScope: undefined }, db = x.db, viewer = db.users.get(x.me), file = db.media.get(id);
  if (!file || !active(x, viewer) || viewer.memorial) return false;
  const author = (u: string) => active(x, db.users.get(u)) && !blocked(x, x.me, u);
  const allowedGroup = (group?: string) => !group || db.members.get(`${group}:${x.me}`)?.state !== 'banido';
  const post = (p: PostRow): boolean => {
    if (!allowedGroup(p.group) || !seesPost(x, p) || tooSoon(x, p)) return false;
    if (!p.chain || p.chain.id === p.id || p.author === x.me || p.veil === x.me) return true;
    const root = db.posts.get(p.chain.id);
    return !!root && allowedGroup(root.group) && seesPost(x, root) && !tooSoon(x, root);
  };

  // Legacy recordings can contain the voices/images of other participants. Their
  // current room authorization overrides uploader ownership and all other references.
  const recordings = db.rooms.by('media', id);
  if (recordings.length) return recordings.every(r => allowedGroup(r.group) && canSeeRecording(x, r));

  // A sealed capsule deliberately hides its own contributor's content until opening.
  const capsules = db.capsules.by('media', id);
  const sealed = capsules.some(c => c.open > x.now && c.parts.some(p => p.by === x.me && p.media.some(m => m.id === id)));
  if (file.owner === x.me && !sealed) return true;
  const profiles=db.users.by('media', id);
  // A imagem de perfil/capa de menor ou idade desconhecida não ganha nova audiência
  // por um identificador legado também associado a outro conteúdo.
  if (profiles.some(u=>protectedProfile(x,u))) return false;
  if (profiles.some(u => author(u.id))) return true;
  if (db.posts.by('media', id).some(post)) return true;
  if (db.comments.by('media', id).some(c => { const p = db.posts.get(c.post); return !!p && post(p) && showComment(x, p, c) && (!!c.veil || author(c.author)); })) return true;
  if (db.stories.by('media', id).some(s => {
    if (s.removed || !seesStory(x, s)) return false;
    if (s.once && s.author !== x.me) {
      const view = db.storyViews.get(`${s.id}:${x.me}`);
      return s.until > x.now && !!view && view.at + 60_000 > x.now;
    }
    return s.until > x.now || db.highlights.by('story', s.id).some(h => h.user === s.author);
  })) return true;
  if (db.groups.by('media', id).some(g => allowedGroup(g.id) && (g.privacy !== 'secreto' || !!memberOf(x, g.id) || validGroupInvite(x,g)))) return true;
  if (db.chats.by('media', id).some(c => allowedGroup(c.group) && seat(x, c)?.state === 'ativa')) return true;
  if (db.messages.by('media', id).some(m => {
    const c = db.chats.get(m.chat), access = c && seat(x, c);
    if (!access || !allowedGroup(c?.group) || access.state !== 'ativa' || m.deleted || m.due || !visible(x, m, access) || !author(m.from)) return false;
    if (!m.once) return true;
    const opened = m.openedAt?.[x.me];
    return !!opened && m.opened.includes(x.me) && opened + 60_000 > x.now;
  })) return true;
  if (db.events.by('media', id).some(e => allowedGroup(e.group) && author(e.host) && seesEvent(x, e) && (e.cover === id || e.photos?.some(p => p.media.id === id && eventPhotoVisible(x,e,p.by))))) return true;
  if (db.albums.by('media', id).some(a => allowedGroup(a.group) && author(a.user) && (a.user === x.me || a.with.includes(x.me) || !!a.group && !!memberOf(x, a.group) && a.at >= sealedFor(x, db.groups.get(a.group))) && a.photos.some(p => p.media.id === id && author(p.by)))) return true;
  return capsules.some(c => c.open <= x.now && (c.user === x.me || c.with.includes(x.me)) && c.parts.some(p => author(p.by) && p.media.some(m => m.id === id)));
}
