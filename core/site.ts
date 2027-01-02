import type { Ctx as MaintenanceCtx } from './ctx';
const maintenanceStaff=(x:MaintenanceCtx)=>{const u=x.db.users.get(x.me);return !!u && u.role!=='pessoa' && u.staffRoles===undefined && u.status==='ativa' && !u.memorial && x.staffVerified!==false;};
// O que vale para o Largo inteiro: um recado a toda a gente e aquilo que está em pausa. Só a administração mexe aqui.
import { ban, frozenFor, hushed, type Ctx } from './ctx';
import type * as T from './types';

/** O que se pode pôr em pausa, e o que se diz a quem bate com o nariz na porta. */
export const BRAKES: Record<T.Brake, string> = { contas: 'Criar contas novas', publicar: 'Publicar e comentar', ficheiros: 'Enviar fotografias e vídeos', diretos: 'Diretos' };
const running = (x: Ctx, id: string) => { const r = x.db.site.get(id); return r && (r.until ?? Infinity) > x.now ? r : undefined; };
export const brake = (x: Ctx, k: T.Brake) => running(x, k);
export const registrationClosed = (x:Ctx) => x.env.registrationClosedByConfig===true || !!brake(x,'contas');
export function haltRegistration(x:Ctx) { if(x.env.registrationClosedByConfig===true)ban('As inscrições estão temporariamente fechadas.'); halt(x,'contas'); }
/** Para tudo o que passa por fora das operações do motor: criar conta e enviar ficheiros. */
export function halt(x: Ctx, k: T.Brake) { const r = running(x, k); if (r && !maintenanceStaff(x)) ban(`Em pausa por agora: ${BRAKES[k].toLowerCase()}. ${r.text}`); }
/** Um recurso tem de ser visto por outra pessoa. Com menos de duas, fica parado: a equipa tem de o saber. */
export const reviewers = (x: Ctx) => x.db.users.all().filter((u) => u.role !== 'pessoa' && u.staffRoles === undefined && u.status === 'ativa' && !u.memorial).length;
const alone = (x: Ctx): T.SiteStrip[] => x.env.requireTermsForUgc && maintenanceStaff(x) && reviewers(x) < 2 ? [{ id: 'revisor', text: 'Só há uma pessoa a moderar. Os recursos ficam à espera até haver outra que os possa rever.', href: '/moderacao', fixed: true }] : [];
/** O que se mostra no topo de todas as páginas. */
export const siteStrips = (x: Ctx): T.SiteStrip[] => { const a = running(x, 'aviso'); return [...alone(x), ...(a ? [{ id: `${a.id}:${a.at}`, text: a.text, ...(a.href && { href: a.href }) }] : []), ...(['publicar', 'ficheiros', 'diretos'] as const).flatMap((k) => { const r = running(x, k); return r ? [{ id: k, text: `Em pausa: ${BRAKES[k].toLowerCase()}. ${r.text}`, fixed: true }] : []; })]; };

const POSTING = new Set(['publish', 'comment', 'repost', 'addStory', 'createGroup', 'greet', 'addOption']);
/** A comunidade em que esta operação ia mexer, se for alguma. */
function clubOf(x: Ctx, name: string, i: Record<string, unknown>): string | undefined {
  const s = (k: string) => (typeof i[k] === 'string' ? i[k] as string : undefined), d = x.db;
  if (name === 'publish') return s('group') ?? d.posts.get(s('after'))?.group; if (name === 'comment') return d.posts.get(s('post'))?.group; if (['joinGroup', 'inviteToGroup', 'greet'].includes(name)) return s('id'); if (name === 'addOption') return d.posts.get(s('id'))?.group;
  if (name === 'sendMessage') return d.chats.get(s('chat'))?.group; if (['saveEvent', 'startRoom', 'planLive', 'saveChallenge', 'saveChannel'].includes(name)) return s('group') ?? d.chats.get(s('chat'))?.group; return undefined;
}
/** Passa por aqui tudo o que se escreve. A equipa continua a poder publicar, para explicar o que se passa. */
export function gate(x: Ctx, name: string, data: unknown) {
  const i = (data ?? {}) as Record<string, unknown>;
  if ((POSTING.has(name) && !i.draft && i.on !== false) || (name === 'saveEvent' && !i.id)) halt(x, 'publicar'); if (name === 'planLive' || (name === 'startRoom' && i.kind === 'direto')) halt(x, 'diretos');
  const g = clubOf(x, name, i), f = g && frozenFor(x, x.db.groups.get(g)); if (f && !maintenanceStaff(x)) ban(`Esta comunidade está em pausa. ${f.why}`);
  const quiet = name !== 'joinGroup' && !i.draft ? hushed(x, g ?? (name === 'editPost' ? x.db.posts.get(String(i.id))?.group : name === 'editComment' ? x.db.posts.get(x.db.comments.get(String(i.id))?.post)?.group : undefined)) : undefined; if (quiet) ban(`A equipa desta comunidade pediu-te uma pausa: podes ler, mas só voltas a escrever a ${new Date(quiet).toLocaleDateString('pt-PT')}.`);
}
