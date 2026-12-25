// Quem da equipa pode o quê, e o que está limitado ou desligado. Tudo passa por aqui, antes de a operação correr.
import { as, ban, changed, isStaff, notify, roleOf, staffIds, type Ctx } from './ctx';
import { ALL, CONFIG, FEATURES, MODERA, SCOPES, type Config, type Feature, type Perm, type Scope } from './lista';
import { DAY, HOUR, links, newId } from './text';
import type * as T from './types';

export const permsOf = (x: Ctx, who = x.me): Perm[] => {
  const r = roleOf(x, who); if (r === 'pessoa') return []; if (r === 'admin') return ALL;
  const c = x.db.cargos.get(x.db.staff.get(who)?.cargo); return c && !c.gone ? c.can : MODERA;
};
export const can = (x: Ctx, p: Perm, who = x.me) => permsOf(x, who).includes(p);
/** Trava quem não tem este acesso. A quem é da equipa diz-se porquê; aos outros, só que não é para eles. */
export function allow(x: Ctx, p?: Perm) { if (!isStaff(x)) ban('Só a equipa vê isto.'); if (p && !can(x, p)) ban('O teu cargo não dá acesso a isto.'); twoSteps(x); }
export const canList = (x: Ctx, p: Perm) => staffIds(x).filter((u) => can(x, p, u));

/** O que as operações mais antigas da equipa pedem a quem as usa. */
const NEEDS: Record<string, Perm> = { decide: 'conteudo', purgePost: 'conteudo', reviewCase: 'qualidade', restoreCase: 'conteudo', setCase: 'conteudo', askReporter: 'conteudo', getReports: 'conteudo', getSuspects: 'contas', liftSuspension: 'contas', suspendAccount: 'contas', getAccounts: 'contas', getAccount: 'fichas', staffNote: 'fichas', dropStaffNote: 'fichas', getAppeals: 'recursos', answerAppeal: 'recursos', getClubs: 'comunidades', freezeGroup: 'comunidades', getLog: 'registo', decideMemorial: 'contas', getMemorials: 'contas' };

// ---------- configuração ----------
const read = new WeakMap<object, Config>();
export function config(x: Ctx): Config { const d = x.db.docs.get('config')?.live; if (!d) return CONFIG; let c = read.get(d); if (!c) read.set(d, c = { ...CONFIG, ...d.data as Partial<Config> }); return c; }
/** A mesma pessoa fica sempre do mesmo lado de uma experiência. */
export const lot = (who: string, id: string) => { let h = 2166136261; for (const k of `${id}:${who}`) h = Math.imul(h ^ k.charCodeAt(0), 16777619); return (h >>> 0) % 100; };
export interface Trial { feature: Feature; pct: number; only: boolean }
export const inTrial = (x: Ctx, d: T.DocRow, who = x.me) => { const k = d.live?.data as unknown as Trial | undefined, u = x.db.users.get(who); return !!k && !!u && (!!u.settings.testes || (!k.only && lot(who, d.id) < k.pct)); };
/** Uma função desligada continua aberta à equipa e a quem está a experimentá-la. */
export const isOff = (x: Ctx, f: Feature) => config(x).off.includes(f) && !isStaff(x) && !x.db.docs.by('kind', 'experiencia').some((d) => d.state === 'publicado' && (d.live?.data as unknown as Trial).feature === f && inTrial(x, d));
function twoSteps(x: Ctx) { if (config(x).staffTwo && x.env.access && !x.env.access(x.me).two) ban('Para entrares no painel, liga primeiro a verificação em dois passos em Definições, Segurança.'); }

const S = (i: Record<string, unknown>, k: string) => typeof i[k] === 'string' ? i[k] as string : undefined;
const USES: Partial<Record<string, Feature>> = { addStory: 'historias', editStory: 'historias', planLive: 'diretos', makeCallLink: 'chamadas', planCall: 'chamadas', startGame: 'jogos', saveCapsule: 'capsulas', addToCapsule: 'capsulas', saveAlbum: 'albuns', addToAlbum: 'albuns', saveChallenge: 'desafios', sharePlace: 'mapa', setTrip: 'viagens', wish: 'parabens', addNote: 'contexto', createCircle: 'circulos', ask: 'assistente', assist: 'assistente' };
function featureOf(name: string, i: Record<string, unknown>): Feature | undefined { if (name === 'publish') return i.short || i.words ? 'videos' : i.daily ? 'pergunta' : undefined; if (name === 'startRoom') return i.kind === 'direto' || i.kind === 'sala' ? 'diretos' : 'chamadas'; return USES[name]; }
const TIES: Record<string, Scope> = { publish: 'publicar', repost: 'publicar', copyPost: 'publicar', saveEvent: 'publicar', createGroup: 'publicar', saveChallenge: 'publicar', addNote: 'publicar', comment: 'comentar', sendMessage: 'mensagens', forward: 'mensagens', createChat: 'mensagens', addStory: 'historias', setFriend: 'convites', introduce: 'convites', inviteToGroup: 'convites', inviteToEvent: 'convites', addToChat: 'convites', planLive: 'diretos', wish: 'comentar', sayInRoom: 'comentar' };

/** As medidas que valem agora sobre uma pessoa. */
export const limitsOf = (x: Ctx, who = x.me) => x.db.reports.by('owner', who).filter((r) => r.decision === 'limitar' && r.state === 'fechada' && !r.lifted && (r.until ?? 0) > x.now);
const until = (at: number) => new Date(at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'Europe/Lisbon' });

/** Tudo o que se pede ao motor passa por aqui: cargo, funções desligadas, medidas sobre a pessoa e limites gerais. */
export function fence(x: Ctx, name: string, data: unknown, write: boolean) {
  const i = (data ?? {}) as Record<string, unknown>, perm = NEEDS[name]; if (perm && isStaff(x)) allow(x, perm); if (isStaff(x)) return;
  const f = featureOf(name, i); if (f && isOff(x, f)) ban(`${FEATURES[f]}: esta parte está desligada por agora.`); if (!write) return;
  const tie = name === 'startRoom' ? (i.kind === 'direto' || i.kind === 'sala' ? 'diretos' : 'mensagens') : TIES[name], d = x.db;
  if (tie && (name !== 'setFriend' || i.on !== false)) for (const r of limitsOf(x)) {
    if (r.scope?.includes(tie)) ban(`Não podes fazer isto até ${until(r.until!)}: ${SCOPES[tie].toLowerCase()}. Vê porquê em Definições, Denúncias e recursos.`);
    if (tie === 'mensagens' && r.scope?.includes('contacto') && r.with) { const chat = d.chats.get(S(i, 'chat')); if (chat?.kind === 'privada' && d.chatMembers.has(`${chat.id}:${r.with}`)) ban(`Não podes falar com esta pessoa até ${until(r.until!)}.`); }
  }
  if (name === 'comment' && d.posts.get(S(i, 'post'))?.lock) ban('As respostas a esta publicação estão fechadas.');
  if (name !== 'publish' && name !== 'comment' && name !== 'setFriend') return;
  const c = config(x), fresh = x.now - (d.users.get(x.me)?.at ?? 0) < c.newDays * DAY && x.env.limits;
  if (name === 'publish') { const words = S(i, 'text') ?? '', media = Array.isArray(i.media) ? i.media.length : 0; if (words.length > c.textMax) ban(`Cada publicação leva até ${c.textMax} letras.`); if (media > c.photos) ban(`Cada publicação leva até ${c.photos} ficheiros.`); if (x.env.limits && d.posts.by('author', x.me).filter((p) => p.created > x.now - HOUR).length >= c.hourPosts) ban('Já publicaste muito nesta hora. Volta daqui a pouco.'); if (fresh && links(words).length > c.newLinks) ban(`Nos primeiros dias, cada publicação leva até ${c.newLinks} ligações.`); }
  if (name === 'comment' && x.env.limits && d.comments.by('author', x.me).filter((k) => k.at > x.now - HOUR).length >= c.hourComments) ban('Já comentaste muito nesta hora. Volta daqui a pouco.');
  if (name === 'setFriend' && fresh && d.edges.by('from', `pedido:${x.me}`).filter((e) => e.at > x.now - DAY).length >= c.newInvites) ban('Já fizeste muitos pedidos hoje. Amanhã há mais.');
}

// ---------- alertas ----------
/** Põe um alerta à vista de quem o pode tratar. Alertas iguais juntam-se num só, com a conta de quantas vezes. */
export function raise(x: Ctx, key: string, a: { title: string; text: string; level: 1 | 2 | 3; area: Perm; who?: string; links?: string[] }) {
  const old = x.db.work.by('key', key).sort((p, q) => q.at - p.at)[0]; if (old?.mute && old.mute > x.now) return;
  if (old && (old.state === 'aberto' || old.state === 'espera')) { x.db.work.patch(old.id, { n: (old.n ?? 1) + 1, last: x.now, text: a.text, level: Math.max(old.level, a.level) as 1 | 2 | 3, links: [...new Set([...old.links, ...a.links ?? []])].slice(-40) }); return; }
  x.db.work.put({ id: newId('wk'), kind: 'alerta', title: a.title, text: a.text, level: a.level, state: 'aberto', by: 'sistema', at: x.now, last: x.now, n: 1, key, area: a.area, links: a.links ?? [], log: [], due: x.now + [72, 24, 2][a.level - 1]! * HOUR, ...(a.who && { who: a.who }) });
  const to = canList(x, a.area); changed(x, to, 'mod'); if (a.level === 3) for (const u of to) notify(as(x, 'sistema'), u, 'moderacao', { href: '/administracao?ver=alertas', key: `alerta:${key}`, text: a.title });
}
