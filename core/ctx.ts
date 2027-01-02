// O que uma operação recebe, e as regras de quem pode ver e fazer o quê. Nenhuma outra peça decide permissões.
import { ligadosA } from './acompanha';
import { Fault, type Check } from './schema';
import type { Db } from './store';
import { DAY, fold, HANDLE, HOUR, MIN, newId } from './text';
import type * as T from './types';
import type { Lost, Weather } from './weather';

export interface Env {
  /** Prefixo opt-in apenas da instância sintética de revisão. */
  reviewPrefix?: true;
  /** Primeira beta real apenas para pessoas adultas; nunca para a demonstração. */
  adultBetaOnly?: boolean;
  /** Fecho de inscrições imposto no arranque; independente das pausas administrativas. */
  registrationClosedByConfig?: boolean;
  /** Gate de aceitação explícita para criação/envio de UGC no servidor real. */
  requireTermsForUgc?: boolean;
  linkedAccounts?(id:string):readonly string[];
  /** Contas reais: nunca ativar nem usar supervisão sem um mecanismo validado de responsabilidade parental. */
  requireGuardianVerification?: boolean;
  trustedReporters?: ReadonlySet<string>;
  backups?: import('./backup').BackupPort;
  /** Quem está ligado agora. */
  online(user: string): boolean;
  /** Entrega um acontecimento a estas pessoas, em todos os dispositivos. */
  emit(to: string[], e: T.Live): void;
  /** Aviso fora da aplicação: push e email. */
  push(user: string, n: { title: string; text: string; href: string; tag: string; group: T.NoticeGroup }): void;
  dropMedia(ids: string[]): void;
  /** Email a quem não tem conta: a resposta a uma denúncia. Só existe quando o servidor envia emails. */
  write?(to: string, subject: string, body: string): void;
  /** Interface legada / testes de isolamento; o adaptador externo está desativado. */
  ai?(system: string, prompt: string, max?: number): Promise<string>;
  /** Quanto um ficheiro parece ter nudez, de 0 a 100. Corre no nosso servidor; sem resposta, uma pessoa vê. Não existe na demonstração. */
  nudez?(m: T.MediaRow): Promise<{ nu: number; marcas?: string[] } | undefined>;
  preview?(url: string): Promise<T.LinkCard | undefined>;
  /** O tempo que faz numa terra. Vai sempre só o nome dela, nunca quem pergunta. */
  weather?(city: string, now: number, on?: { at: number; place: string }): Promise<Weather | Lost | undefined>;
  limits: boolean;
  after(ms: number, fn: () => void): void;
  /** Porta síncrona opcional para preparar, de forma durável, um apagamento autorizado antes de qualquer efeito. Sem acesso a dados além do ID e instante; lançamento depende de custódia validada. */
  prepareAccountErasure?(user: string, at: number): undefined;
  /** Apaga o acesso de uma conta que o motor apagou sem ser a pessoa a pedir. */
  closeAccount?(user: string): void;
  /** Termina as sessões de uma conta e diz quantas eram. */
  signOut?(user: string): number;
  /** Como está protegida uma conta: só números, nunca contactos nem moradas. */
  access?(user: string): { sessions: number; two: boolean; lastAccess?: number };
  /** Só o painel com competências de segurança e menores pode consultar estes agregados. */
  childSafetyAlertStatus?(): {enabled:boolean;mailConfigured:boolean;open:number;unacknowledged:number;overdue:number;deliveryFailure:boolean;noEligibleStaff:boolean;backupDesignated:boolean};
  /** Como está a máquina que serve isto. */
  status?(): Machine;
}
export interface Machine { kind: 'servidor' | 'demonstração'; since: number; store: string; memory?: number; sockets?: number; queue?: number; /** Os últimos sessenta minutos, do mais antigo para o mais novo. */ minutes?: { n: number; bad: number; ms: number; denied?:number; limited?:number }[]; services: [string, boolean][] }
export interface Ctx { db: Db; env: Env; me: string; now: number; staffVerified?: boolean; staffScope?: string; /** O que foi escrito antes de se trocarem palavras, só durante este pedido. */ dito?: Map<string, string>; /** Revalida a sessão e a prova atual antes de efeitos após I/O. */ refreshSession?: () => Ctx }
export interface Op<I = unknown, O = unknown> { topic: T.Topic; check: Check<I>; run: (x: Ctx, i: I) => O; free?: boolean; write?: boolean }
/** Leitura. */
export const read = <I, O>(topic: T.Topic, check: Check<I>, run: (x: Ctx, i: I) => O): Op<I, O> => ({ topic, check, run });
/** Escrita. `free` deixa passar quem ainda espera pela autorização do responsável. */
/** Chave que o aparelho inventa para um pedido que cria algo: repetido, dá sempre no mesmo. O nome de quem pede entra nela, por isso ninguém ocupa a chave de outra pessoa. */
export const onceKey = (v: unknown, n: string): string => { if (typeof v === 'string' && /^[\w-]{12,40}$/.test(v)) return v; throw new Fault(`${n}: chave inválida.`); };
export const idFor = (x: Ctx, kind: string, key?: string) => (key ? `${kind}-${x.me}-${key}` : newId(kind));
export const write = <I, O>(topic: T.Topic, check: Check<I>, run: (x: Ctx, i: I) => O, free = false): Op<I, O> => ({ topic, check, run, write: true, free });

export const need = <V>(v: V | undefined | null, what = 'Isto já não existe.'): V => { if (v === undefined || v === null) throw new Fault(what, 'nada'); return v; };
export const ban = (why: string): never => { throw new Fault(why, 'proibido'); };
export const as = (x: Ctx, me: string): Ctx => ({ ...x, me });

export const DEFAULTS: T.Settings = {
  privado: false, verAmigos: 'todos', mensagens: 'todos', mencoes: 'todos', comentarios: 'todos', pedidos: 'todos', convites: 'todos', online: true, lidas: true, esconderGostos: false, mapa: 'ninguem', aniversario: 'amigos',
  palavras: [], sensivel: false, feed: 'paraTi', temas: {}, avisos: { interacoes: true, mencoes: true, amigos: true, grupos: true, eventos: true, diretos: true, mensagens: true, sistema: true },
  email: false, resumo: false, limite: 0, pausa: 0, lingua: 'pt', som: true, legendas: true, autoplay: true,
};

// ---------- ligações ----------
export const edgeId = (kind: T.EdgeKind, from: string, to: string) => `${kind}:${from}>${to}`;
export const has = (x: Ctx, kind: T.EdgeKind, from: string, to: string) => ligadosA(x.db, kind, from).has(to);
export const link = (x: Ctx, kind: T.EdgeKind, from: string, to: string) => x.db.edges.put({ id: edgeId(kind, from, to), kind, from, to, at: x.now });
export const unlink = (x: Ctx, kind: T.EdgeKind, from: string, to: string) => x.db.edges.del(edgeId(kind, from, to));
/** Desfaz tudo o que liga duas pessoas. */
export function part(x: Ctx, a: string, b: string) {
  for (const [f, t] of [[a, b], [b, a]] as const) { for (const k of ['pedido', 'amigo', 'segue', 'proximo', 'favorito', 'aviso'] as const) unlink(x, k, f, t); if (x.db.users.get(f)?.legacy?.who === t) x.db.users.patch(f, { legacy: undefined }); for (const c of x.db.boxes.by('user', f)) if (c.shared.includes(t)) x.db.boxes.patch(c.id, { shared: c.shared.filter((s) => s !== t) }); }
}
export const friends = (x: Ctx, a: string, b: string) => has(x, 'amigo', a, b);
export const friendIds = (x: Ctx, u: string) => x.db.edges.by('from', `amigo:${u}`).map((e) => e.to);
const blocks = (x:Ctx,from:string,to:string) => has(x,'bloqueia',from,to) ||
  !!x.env.linkedAccounts?.(to).some(id=>id!==to && has(x,'bloqueia',from,id));
export const blocked = (x: Ctx, a: string, b: string) => blocks(x,a,b) || blocks(x,b,a);
export const muted = (x: Ctx, who: string) => has(x, 'silencia', x.me, who);
export const isStaff = (x: Ctx) => { const u=x.db.users.get(x.me); return !!u && active(x,u) && !u.memorial && age(u.birth,x.now)>=18 && x.staffVerified!==false && ['moderador','admin'].includes(u.role) && x.staffScope===x.me; };

// A mesma data de nascimento pergunta-se milhares de vezes por pedido, e a resposta só muda com o dia.
let idades = new Map<string, number>(), idadesDe = NaN;
export const age = (birth: string, now: number): number => {
  const d = Math.floor(now / DAY); if (!Number.isFinite(d)) return anos(birth, now); if (d !== idadesDe) { idades = new Map(); idadesDe = d; }
  let n = idades.get(birth); if (n === undefined) { if (idades.size > 50_000) idades.clear(); idades.set(birth, n = anos(birth, now)); } return n;
};
const anos = (birth: string, now: number) => {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(birth)) return NaN;
  const b = new Date(birth+'T00:00:00Z'), n = new Date(now);
  if(!Number.isFinite(+b)||!Number.isFinite(+n)||b>n||b.toISOString().slice(0,10)!==birth)return NaN;
  const years=n.getUTCFullYear()-b.getUTCFullYear()-Number(n.getUTCMonth()<b.getUTCMonth()||(n.getUTCMonth()===b.getUTCMonth()&&n.getUTCDate()<b.getUTCDate()));
  return years<=120?years:NaN;
};
// NaN não é prova de maioridade. Todas as restrições de proteção aplicam-se também nessa situação.
export const minor = (x: Ctx, u: T.UserRow) => !(age(u.birth, x.now) >= 18);
/** Um adulto só dá com um menor na pesquisa se já tiverem alguém em comum, ou se souber o nome de utilizador inteiro. Escrever «mar» não serve para percorrer crianças. */
export const findable = (x: Ctx, u: T.UserRow, typed: string) => {
  const me = x.db.users.get(x.me); if (u.id === x.me || !minor(x, u) || (!!me && minor(x, me)) || u.handle === typed) return true;
  const near = friendIds(x, x.me); return near.includes(u.id) || near.some((k) => friends(x, k, u.id));
};
export const adultBetaRestricted = (x:Ctx,u:T.UserRow|undefined) => !!x.env.adultBetaOnly && !!u && minor(x,u);
/** Uma supervisão nunca dá acesso depois de maioridade, suspensão, desativação ou bloqueio. Não comprova parentesco. */
export function guardEligible(x: Ctx, g: Pick<T.GuardRow, 'child' | 'parent'> & Partial<Pick<T.GuardRow, 'state'>>) {
  const child = x.db.users.get(g.child), parent = x.db.users.get(g.parent);
  return !(x.env.requireGuardianVerification && g.state === 'ativa') && g.child !== g.parent && active(x, child) && active(x, parent) && !child.memorial && !parent.memorial && age(child.birth,x.now)>=13 && age(child.birth,x.now)<18 && age(parent.birth, x.now) >= 18 && !blocked(x, g.child, g.parent);
}
export const guardOf = (x: Ctx, child: string) => { const eligible = x.db.guards.by('child', child).filter(g => guardEligible(x, g)); return eligible.find(g => g.state === 'ativa') ?? eligible[0]; };

export const active = (x: Ctx, u: T.UserRow | undefined): u is T.UserRow => !!u && u.status !== 'desativada' && !(u.status === 'suspensa' && (u.until ?? Infinity) > x.now);
/** A pessoa existe, está ativa e não há bloqueio entre nós. */
/** Quem mudou de @ há menos de um mês continua a ser encontrado pelo antigo, que entretanto ninguém pode usar. */
export const OLD_HANDLE = 30 * DAY;
export const wasCalled = (x: Ctx, handle: string) => (HANDLE.test(handle) ? x.db.users.all().find((u) => u.changes?.some((c) => c.what === 'handle' && c.was === handle && c.at > x.now - OLD_HANDLE)) : undefined);
export const user = (x: Ctx, idOrHandle: string): T.UserRow => {
  const u = x.db.users.get(idOrHandle) ?? x.db.users.by('handle', idOrHandle.toLowerCase())[0] ?? wasCalled(x, idOrHandle.toLowerCase());
  if (u && !active(x, u) && (u as T.UserRow).id !== x.me && !isStaff(x)) throw new Fault('Não encontrámos este perfil.', 'nada');
  if (!u || (has(x, 'bloqueia', u.id, x.me) && !isStaff(x))) throw new Fault('Não encontrámos este perfil.', 'nada');
  return u;
};
/** Uma informação do perfil que a pessoa pode ter reservado para os amigos, ou só para si. */
// Os campos de localização/estabelecimento de menores nunca são visíveis a desconhecidos.
// Idade indeterminada recebe a mesma proteção dos campos pessoais que uma conta menor.
export const protectedProfile = (x:Ctx,u:T.UserRow) => !(age(u.birth,x.now)>=18) && u.id!==x.me && !(friends(x,u.id,x.me)&&friends(x,x.me,u.id)&&!blocked(x,x.me,u.id));
export const shows = (x: Ctx, u: T.UserRow, k: T.Campo) => (u.id === x.me || !blocked(x, x.me, u.id) && !protectedProfile(x,u)) && allows(x, u.id, u.settings.campos?.[k] ?? 'todos');
export const visibleCity = (x: Ctx, who: string) => { const u = x.db.users.get(who); return u && active(x,u) && shows(x,u,'cidade') ? u.city : undefined; };
export const allows = (x: Ctx, owner: string, rule: T.Quem) => owner === x.me || rule === 'todos' || (rule === 'amigos' && friends(x, owner, x.me));
// A pending request is not a permanent permission. Protected recipients retain
// the common-friend requirement even if a legacy setting says 'todos'.
export function canRequestFriend(x: Ctx, fromId:string, toId:string) {
  const from=x.db.users.get(fromId),to=x.db.users.get(toId);
  if(fromId===toId||!active(x,from)||!active(x,to)||from.memorial||to.memorial||blocked(x,fromId,toId)||to.settings.pedidos==='ninguem')return false;
  if(to.settings.pedidos==='todos'&&!minor(x,to))return true;
  return friendIds(x,fromId).some(id=>id!==toId&&active(x,x.db.users.get(id))&&!x.db.users.get(id)?.memorial&&friends(x,id,fromId)&&friends(x,id,toId)&&friends(x,toId,id)&&!blocked(x,id,fromId)&&!blocked(x,id,toId));
}
// Independent of legacy settings: an unknown or under-age participant needs mutual friendship.
export function canInvitePerson(x:Ctx,who:string){
 const from=x.db.users.get(x.me),to=x.db.users.get(who);
 return who!==x.me && active(x,from)&&active(x,to)&&!from.memorial&&!to.memorial&&!blocked(x,x.me,who)
  &&allows(x,who,to.settings.convites)&&((age(from.birth,x.now)>=18&&age(to.birth,x.now)>=18)||(friends(x,x.me,who)&&friends(x,who,x.me)));
}


/** A nota de alguém, se ainda valer e se quem pergunta for a própria pessoa ou um amigo. */
export const noteOf = (x: Ctx, u: T.UserRow) => (u.note && (u.note.until ?? u.note.at + DAY) > x.now && (!u.note.close || u.id === x.me || has(x, 'proximo', u.id, x.me)) && u.status === 'ativa' && !u.memorial && (u.id === x.me || friends(x, x.me, u.id)) ? u.note : undefined);
export const face = (x:Ctx,u:T.UserRow): T.Face => ({ id:u.id, name:u.name, tone:u.tone, ...(u.photo && !protectedProfile(x,u) && { photo:u.photo }) });
// ---------- publicar sem nome ----------
// Quem escreve sem nome fica com este autor em tudo o que se guarda e se mostra. O verdadeiro está só em `veil`:
// um ecrã que se esqueça disto mostra alguém sem nome, nunca a pessoa. O hífen não entra num @, por isso ninguém o pode ter.
export const ANON = 'anonimo';
const NOBODY: T.Person = { id: ANON, handle: 'sem-nome', name: 'Alguém sem nome', tone: 5, online: false, verified: false, bio: '', friendship: 'nenhum', following: false, followsMe: false, close: false };
type Signed = { author: string; veil?: string };
/** Quem escreveu mesmo. Só para entregar avisos, moderar e apagar: nunca para mostrar. */
export const ownerOf = (r: Signed) => r.veil ?? r.author;
export const isMine = (x: Ctx, r: Signed) => ownerOf(r) === x.me;
/** O nome que se mostra numa publicação ou nas respostas de quem a fez. */
export const byline = (x: Ctx, p: Signed & { alias?: string }): T.Person => (p.veil ? { ...NOBODY, ...(p.alias && { name: p.alias }) } : person(x, p.author));
/** Está calada nesta comunidade: lê tudo, mas não escreve até passar o prazo. */
export const hushed = (x: Ctx, group: string | undefined, who = x.me) => { const until = group ? memberOf(x, group, who)?.hush : undefined; return until !== undefined && until > x.now ? until : undefined; };

export function person(x: Ctx, u: T.UserRow | string): T.Person {
  if (u === ANON) return NOBODY;
  const r = typeof u === 'string' ? x.db.users.get(u) : u;
  if (!r) return { id: 'apagado', handle: 'apagado', name: 'Conta apagada', tone: 2, online: false, verified: false, bio: '', friendship: 'nenhum', following: false, followsMe: false, close: false };
  const mine = r.id === x.me, /* De quem fechou a conta fica só o nome, para as conversas antigas se perceberem. */ protectedFromViewer=protectedProfile(x,r)||(!mine && r.status==='desativada'), seesOnline = mine || (!protectedFromViewer && !r.memorial && r.settings.online && (x.db.users.get(x.me)?.settings.online ?? true) && !blocked(x, r.id, x.me)), on = seesOnline && x.env.online(r.id), pal = !mine && friends(x, x.me, r.id), note = noteOf(x, r);
  return {
    id: r.id, handle: r.handle, name: r.name, tone: r.tone, verified: r.verified, bio: protectedFromViewer ? '' : r.bio, online: on, ...(r.floor !== undefined && { floor: r.floor }), ...(r.photo && !protectedFromViewer && { photo: r.photo }), ...(r.work && !protectedFromViewer && shows(x, r, 'trabalho') && { work: r.work }), ...(r.city && !protectedFromViewer && shows(x, r, 'cidade') && { city: r.city }), ...(seesOnline && { lastSeen: r.seen }),
    friendship: mine ? 'eu' : pal ? 'amigo' : has(x, 'pedido', r.id, x.me) && canRequestFriend(x,r.id,x.me) ? 'recebido' : has(x, 'pedido', x.me, r.id) ? 'enviado' : 'nenhum',
    following: has(x, 'segue', x.me, r.id), followsMe: has(x, 'segue', r.id, x.me), close: has(x, 'proximo', x.me, r.id),
    hasStory: x.db.stories.by('author', r.id).some((s) => s.until > x.now && !s.removed && seesStory(x, s)), ...(note && { note }), ...(r.memorial && { memorial: true }),
  };
}

// ---------- quem vê o quê ----------
export const memberOf = (x: Ctx, group: string, who = x.me) => { const m = x.db.members.get(`${group}:${who}`); return m?.state === 'membro' ? m : undefined; };
const RANK: Record<T.GroupRole, number> = { dono: 3, admin: 2, moderador: 1, membro: 0 };
export const rank = (m?: T.MemberRow) => (m ? RANK[m.role] : -1);
// Um convite pendente não é uma capacidade permanente: valida a origem e a preferência atual.
export function validGroupInvite(x:Ctx,g:T.GroupRow|undefined,who=x.me){
 if(!g)return false;
 const m=x.db.members.get(g.id+':'+who);
 if(m?.state!=='convidado'||!m.by||m.at>x.now||m.at<=x.now-30*DAY)return false;
 const from=memberOf(x,g.id,m.by);
 return !!from&&(!g.circle||rank(from)>=2)&&canInvitePerson(as(x,m.by),who);
}
/** A pausa que me impede de escrever. A que a própria equipa pôs não a trava a ela. */
export const frozenFor = (x: Ctx, g: T.GroupRow | undefined, who = x.me) => { const f = g?.frozen; return !f || (f.until ?? Infinity) <= x.now || (f.own && rank(memberOf(x, g!.id, who)) >= 1) ? undefined : f; };
/** A comunidade já foi fechada: o que é de antes desta altura só se mostra a quem já lá estava, ou à equipa. */
export const sealedFor = (x: Ctx, g: T.GroupRow | undefined, who = x.me) => { if (!g?.sealed) return 0; const m = memberOf(x, g.id, who); return m && (m.at < g.sealed || rank(m) >= 1) ? 0 : g.sealed; };
/** A primeira expressão da lista que aparece no texto. */
export const wordIn = (terms: string | undefined, value: string) => { const flat = (s: string) => ` ${fold(s).replace(/[^a-z0-9]+/g, ' ').trim()} `, body = terms ? flat(value) : ''; return terms?.split(',').map((t) => t.trim()).find((t) => flat(t).trim() && body.includes(flat(t))); };
export const canSeeGroup = (x: Ctx, g: T.GroupRow) => isStaff(x) || (x.db.members.get(`${g.id}:${x.me}`)?.state !== 'banido' && (g.privacy === 'publico' || !!memberOf(x, g.id)));
// A associação a uma comunidade não equivale a uma autorização para divulgar a identidade de todos os membros.
// A gestão local tem uma via separada; recomendações e diretórios normais usam a mesma decisão.
export function groupAssociationVisible(x:Ctx,g:T.GroupRow|undefined,who:string){
 const u=x.db.users.get(who);
 if(!g||!active(x,u)||u.memorial||blocked(x,x.me,who)||!memberOf(x,g.id,who))return false;
 if(x.db.members.get(g.id+':'+x.me)?.state==='banido'||(g.privacy!=='publico'&&!memberOf(x,g.id)))return false;
 return who===x.me||(friends(x,x.me,who)&&friends(x,who,x.me))||(age(u.birth,x.now)>=18&&!u.settings.privado);
}
export const seesStory = (x: Ctx, s: T.StoryRow) => s.author === x.me || (!blocked(x, s.author, x.me) && !s.but?.includes(x.me) && !has(x, 'oculta', s.author, x.me) && active(x, x.db.users.get(s.author)) && (s.audience === 'publico' ? (!minor(x,x.db.users.get(s.author)!) && !x.db.users.get(s.author)!.settings.privado) || friends(x, s.author, x.me) : s.audience === 'amigos' ? friends(x, s.author, x.me) : s.audience === 'grupo' ? sharesGroup(x, s) : has(x, 'proximo', s.author, x.me)));
/** Uma história para um grupo vê-se enquanto os dois lá estiverem. Quem entrou depois só a vê se o grupo mostra o que ficou para trás. */
function sharesGroup(x: Ctx, s: T.StoryRow) {
  const c = s.chat ? x.db.chats.get(s.chat) : undefined; if (!c || c.kind !== 'conversa' || c.group || c.secret || (c.expires ?? Infinity) <= x.now) return false;
  const seat = (u: string) => { const m = x.db.chatMembers.get(`${c.id}:${u}`); return m?.state === 'ativa' ? m : undefined; }, mine = seat(x.me); return !!mine && !!seat(s.author) && (!!c.history || mine.at <= s.at);
}

export function communityWords(x:Ctx, group:string|undefined, value:string) {
  if(group && wordIn(x.db.groups.get(group)?.excluded, value)) ban('Este texto contém uma expressão que a comunidade não permite.');
}
export function seesPost(x: Ctx, p: T.PostRow): boolean {
  if (isMine(x, p) || p.co.includes(x.me)) return p.status !== 'removido';
  if (p.status === 'pendente' && p.group) return rank(memberOf(x, p.group)) >= 1;
  if (p.status !== 'publicado' || p.at > x.now) return isStaff(x) && p.status !== 'rascunho' && p.status !== 'agendado';
  const a = x.db.users.get(ownerOf(p));
  // Um bloqueio não esconde o que saiu sem nome: bastava bloquear uma pessoa de cada vez para descobrir quem foi.
  if (!active(x, a) || (!p.veil && blocked(x, p.author, x.me))) return false;
  if (p.but?.includes(x.me)) return false;
  // O que sai sem nome fica entre quem é da comunidade, mesmo quando ela é pública.
  if (p.veil && !memberOf(x, p.group ?? '') && !isStaff(x)) return false;
  if (p.group) { const g = x.db.groups.get(p.group); return !!g && canSeeGroup(x, g) && (p.created >= sealedFor(x, g) || isStaff(x)); }
  if (p.audience === 'eu') return false;
  if (p.audience === 'proximos') return has(x, 'proximo', p.author, x.me);
  if (p.audience === 'amigos') return friends(x, p.author, x.me);
  return p.audience === 'publico' && ((!minor(x,a) && !a.settings.privado) || friends(x, p.author, x.me));
}
export const postRow = (x: Ctx, id: string) => { const p = x.db.posts.get(id); if (!p || !seesPost(x, p)) throw new Fault('Esta publicação já não está cá.', 'nada'); return p; };
/** Até aos 18 anos, o que está marcado como sensível não é sugerido nem encontrado, a não ser que venha de um amigo. */
export const tooSoon = (x: Ctx, p: T.PostRow) => { const me = !!p.sensitive && !isMine(x, p) && x.db.users.get(x.me); return !!me && minor(x, me) && !friends(x, x.me, p.author); };
/** Palavras que a pessoa pediu para não ver. */
export const filtered = (x: Ctx, t: string) => { const w = x.db.users.get(x.me)?.settings.palavras ?? []; if (!w.length) return false; const f = fold(t); return w.some((k) => f.includes(fold(k))); };

// ---------- avisos ----------
export const NOTICE_GROUP: Record<T.NoticeKind, T.NoticeGroup> = {
  edicao:'interacoes', acolher:'grupos', grupoDestaque:'grupos', grupoAlerta:'grupos', grupoMudou:'grupos', gosto: 'interacoes', comentario: 'interacoes', resposta: 'interacoes', gostoComentario: 'interacoes', republicou: 'interacoes', citou: 'interacoes', escolhida: 'interacoes', rajada: 'interacoes', sondagem: 'interacoes', guardado: 'sistema', historia: 'interacoes', mencao: 'mencoes', marcado: 'mencoes', coautor: 'mencoes',
  amizade: 'amigos', apresentou: 'amigos', aceite: 'amigos', seguidor: 'amigos', publicou: 'amigos', memoria: 'amigos', grupoConvite: 'grupos', grupoPedido: 'grupos', grupoAceite: 'grupos', grupoPublicou: 'grupos', grupoPendente: 'grupos', nivel: 'grupos', aniversario: 'amigos', parabens: 'amigos', aceno: 'amigos', dueto: 'interacoes', somUsado: 'interacoes', chamadaMarcada: 'mensagens', confianca: 'sistema', memorial: 'sistema', capsula: 'amigos', capsulaCom: 'amigos', capsulaFalta: 'amigos', desafioFim: 'grupos', desafioEquipa: 'grupos', mentoriaSessao: 'grupos', mentoriaFim: 'grupos', perguntaResposta: 'interacoes', perguntaProposta: 'grupos', perguntaSaiu: 'interacoes', apoio: 'sistema', escudo: 'sistema', album: 'amigos', albumFotos: 'amigos',
  evento: 'eventos', lembrete: 'eventos', vespera: 'eventos', eventoMudou: 'eventos', vaga: 'eventos', alinhou: 'eventos', podeNosDias: 'eventos', terra: 'amigos', juntou: 'interacoes', contagem: 'eventos', direto: 'diretos', chamada: 'mensagens', moderacao: 'sistema', recurso: 'sistema', nota: 'sistema', tutela: 'sistema', resumo: 'sistema', termos: 'sistema',
};
export const NOTICE_TEXT: Record<T.NoticeKind, string> = {
  edicao:'editou uma publicação que partilhaste', acolher:'entrou na comunidade', grupoDestaque:'pôs em destaque na comunidade', grupoAlerta:'escreveu algo a que a equipa está atenta', grupoMudou:'Há mudanças na comunidade',
  gosto: 'reagiu à tua publicação', comentario: 'comentou a tua publicação', resposta: 'respondeu ao teu comentário', gostoComentario: 'reagiu ao teu comentário', mencao: 'mencionou-te', marcado: 'marcou-te numa publicação', republicou: 'republicou o que escreveste', citou: 'citou a tua publicação', escolhida: 'escolheu a tua resposta', rajada: 'reagiu a várias publicações tuas', sondagem: 'A sondagem terminou:', guardado: 'Pediste para te lembrar disto',
  coautor: 'convidou-te para coautoria', amizade: 'enviou-te um pedido de amizade', apresentou: 'quer apresentar-te a', aceite: 'aceitou o teu pedido de amizade', seguidor: 'começou a seguir-te', publicou: 'publicou', memoria: 'Há uma recordação tua neste dia', grupoConvite: 'convidou-te para uma comunidade', grupoPedido: 'quer entrar na comunidade', grupoAceite: 'Já fazes parte da comunidade',
  grupoPublicou: 'publicou na comunidade', grupoPendente: 'tem uma publicação à espera de aprovação', nivel: 'Já tens mais confiança por cá', evento: 'convidou-te para um encontro', juntou: 'juntou uma história a', contagem: 'Chegou a hora:', lembrete: 'Está quase a começar', vespera: 'É amanhã:', eventoMudou: 'tem novidades sobre', vaga: 'Abriu um lugar para ti em', alinhou: 'vai ao teu encontro', podeNosDias: 'disse em que dias pode ir a', terra: 'vai estar em', historia: 'reagiu à tua história', direto: 'está em direto', chamada: 'tentou ligar-te',
  moderacao: 'Há uma decisão da moderação', recurso: 'Já respondemos ao teu recurso', nota: 'A comunidade juntou contexto à tua publicação', tutela: 'Há novidades na supervisão da conta', resumo: 'O teu resumo do dia', aniversario: 'faz anos hoje', parabens: 'deu-te os parabéns', aceno: 'acenou-te',
  dueto: 'fez um dueto com o teu vídeo', somUsado: 'usou o som do teu vídeo', chamadaMarcada: 'A chamada marcada está quase a começar', confianca: 'escolheu-te como contacto de confiança', memorial: 'Há novidades sobre uma conta em memória', capsula: 'Já podes abrir a cápsula do tempo', capsulaCom: 'guardou uma cápsula do tempo contigo:', capsulaFalta: 'Ainda vais a tempo de pôr alguma coisa na cápsula', desafioFim: 'O desafio acabou:', desafioEquipa: 'quer fazer contigo o desafio', mentoriaSessao: 'marcou uma sessão de mentoria em', mentoriaFim: 'terminou a mentoria em', perguntaResposta: 'respondeu à tua pergunta', perguntaProposta: 'propôs uma pergunta para', perguntaSaiu: 'A tua pergunta foi a escolhida', apoio: 'Há quem te queira ouvir', escudo: 'Não tens de aguentar isto', album: 'partilhou um álbum contigo:', albumFotos: 'juntou fotografias a', termos: 'Mudámos os Termos ou a Política de privacidade',
};
/** O que o aviso diz, quando o destino muda o sentido: o final de uma história e um café têm palavras suas. */
export const noticeSays = (kind: T.NoticeKind, href: string) => (href.endsWith('?fim=1') ? (kind === 'memoria' ? 'Então, como correu? Há quem queira saber' : 'contou como acabou') : kind === 'evento' && href.startsWith('/eventos/cafe') ? 'desafia-te para um café' : kind === 'alinhou' && href.startsWith('/mensagens/') ? 'alinha no teu café' : NOTICE_TEXT[kind]);
/** O mesmo, quando foi mais do que uma pessoa. */
export const NOTICE_MANY: Partial<Record<T.NoticeKind, string>> = {
  gosto: 'reagiram à tua publicação', comentario: 'comentaram a tua publicação', resposta: 'responderam ao teu comentário', gostoComentario: 'reagiram ao teu comentário', mencao: 'mencionaram-te', marcado: 'marcaram-te numa publicação', republicou: 'republicaram o que escreveste', citou: 'citaram a tua publicação', historia: 'reagiram à tua história', seguidor: 'começaram a seguir-te', albumFotos: 'juntaram fotografias a', amizade: 'enviaram-te um pedido de amizade', aceite: 'aceitaram o teu pedido de amizade', parabens: 'deram-te os parabéns', grupoPedido: 'querem entrar na comunidade', grupoPublicou: 'publicaram na comunidade', perguntaResposta: 'responderam à tua pergunta', perguntaProposta: 'propuseram perguntas para', publicou: 'publicaram', dueto: 'fizeram um dueto com o teu vídeo', somUsado: 'usaram o som do teu vídeo', juntou: 'juntaram uma história a', aceno: 'acenaram-te', evento: 'convidaram-te para um encontro', grupoConvite: 'convidaram-te para uma comunidade',
};
export const quiet = (x: Ctx, s: T.Settings) => { if ((s.sossego ?? 0) > x.now) return true; if (!s.silencio) return false; const h = new Date(x.now).getHours(), { de, ate } = s.silencio; return de <= ate ? h >= de && h < ate : h >= de || h < ate; };

const TOGGLES = new Set<T.NoticeKind>(['gosto', 'gostoComentario', 'seguidor', 'republicou', 'amizade', 'historia', 'alinhou']);
const SOFT = new Set<T.NoticeKind>(['gosto', 'rajada', 'gostoComentario', 'seguidor', 'republicou', 'publicou', 'grupoPublicou', 'somUsado', 'albumFotos']);
export function notify(x: Ctx, to: string, kind: T.NoticeKind, o: { href: string; key?: string; text?: string; name?: string; from?: string }) {
  const from = o.from ?? x.me, u = x.db.users.get(to);
  // Decisões e respostas processuais do sistema têm uma entrada privada, mesmo numa conta suspensa
  // ou com interrupções desligadas. Não dão acesso a outras funções nem enviam texto fora da aplicação.
  const procedural = from==='sistema' && (kind==='moderacao'||kind==='recurso');
  if (!u || u.memorial || (!procedural && !active(x, u)) || (from === to && !['memoria', 'resumo', 'nivel', 'lembrete', 'vespera', 'chamadaMarcada', 'contagem', 'sondagem', 'guardado'].includes(kind)) || (!procedural && kind!=='termos' && !u.settings.avisos[NOTICE_GROUP[kind]])) return;
  if (!procedural && from && from !== to && (blocked(x, from, to) || has(x, 'silencia', to, from) || has(x, 'restringe', to, from))) return;
  // Avisos iguais por ver juntam-se num só: "Inês e mais 3 gostaram".
  const key = `${kind}:${o.key ?? newId('')}`, past = x.db.notices.by('key', `${to}:${key}`), old = past.find((n) => !n.read);
  // Pôr, tirar e voltar a pôr não avisa outra vez: a pessoa já soube disto hoje.
  if (from !== to && TOGGLES.has(kind) && past.some((n) => n.at > x.now - DAY && n.who.includes(from))) return;
  // Quem percorre o meu perfil a reagir a tudo dá um aviso, não uma dúzia.
  if (kind === 'gosto' && from !== to) { const more = x.db.notices.by('user', to).filter((n) => !n.read && n.at > x.now - HOUR && n.who[0] === from && ((n.kind === 'gosto' && n.who.length === 1 && n.key !== key) || n.kind === 'rajada')); if (more.length >= 2 || more.some((n) => n.kind === 'rajada')) { more.filter((n) => n.kind === 'gosto').forEach((n) => x.db.notices.del(n.id)); if (old?.who.length === 1 && old.who[0] === from) x.db.notices.del(old.id); return notify(x, to, 'rajada', { href: `/perfil/${u.handle}`, key: from, from }); } }
  const row: T.NoticeRow = { id: old?.id ?? newId('n'), user: to, kind, who: from && from !== to && from !== 'sistema' ? [from, ...(old?.who ?? []).filter((w) => w !== from)] : [], key, at: x.now, read: false, href: o.href, ...(o.text && { text: o.text }), ...(o.name && { name: o.name }) };
  const hour=u.settings.resumoHora??-1;
  if(SOFT.has(kind) && hour>=0) {
    const due=new Date(x.now);
    due.setHours(hour,0,0,0);
    if(+due<=x.now)due.setDate(due.getDate()+1);
    row.until=+due;
    row.digest=true;
  }
  x.db.notices.put(row);
  const by = row.who.length ? x.db.users.get(from) : undefined, name = by?.name ?? (row.who[0] === ANON ? NOBODY.name : ''), says = noticeSays(kind, o.href), text = `${name} ${says}${o.name && says === NOTICE_TEXT[kind] ? ` (${o.name})` : ''}`.trim();
  x.env.emit([to], { t: 'mudou', topics: ['notices'] });
  // A sugestão de apoio e as decisões processuais podem revelar informação privada, até num ecrã bloqueado.
  // Fica na lista autenticada, sem toast, push nem email (nem conteúdo nem indicação sensível).
  if (procedural || kind === 'apoio' || kind === 'escudo' || (kind==='termos' && !u.settings.avisos.sistema)) return;
  if (!old && !row.digest && (!u.settings.soProximos || from==='sistema' || has(x,'proximo',to,from)) && !quiet(x, u.settings)) {
    x.env.emit([to], { t: 'aviso', notice: row.id, who: name, what: says, ...(o.name && says === NOTICE_TEXT[kind] && { name: o.name }), ...(by && { face: face(as(x,to),by) }), href: o.href });
    // Um gosto não vale interromper alguém a toda a hora: passados cinco num dia, os mais leves ficam só na lista.
    if (!SOFT.has(kind) || x.db.notices.by('user', to).filter((n) => SOFT.has(n.kind) && n.at > x.now - DAY).length <= 5) x.env.push(to, { title: text, text: o.text ?? '', href: o.href, tag: key, group: NOTICE_GROUP[kind] });
  }
}
export const changed = (x: Ctx, to: string[], ...topics: T.Topic[]) => x.env.emit([...new Set(to)], { t: 'mudou', topics });

/** Quem via uma destas publicações e deixou de ver recebe ordem para refrescar. Chama-se depois da mudança, com as linhas de antes.
 * A ordem não diz o que mudou nem quem mudou, e só chega a aparelhos ligados: os outros perguntam tudo de novo quando voltarem. */
export function shut(x: Ctx, before: readonly T.PostRow[]) {
  const moved = before.map((was) => [was, x.db.posts.get(was.id)] as const).filter(([was, now]) => was !== now); if (!moved.length) return;
  changed(x, x.db.users.all().filter((u) => u.id !== x.me && x.env.online(u.id)).filter((u) => { const y = as(x, u.id); return moved.some(([was, now]) => seesPost(y, was) && !(now && seesPost(y, now))); }).map((u) => u.id), 'posts', 'notices');
}

// ---------- limites de abuso ----------
const hits = new WeakMap<Db, Map<string, number[]>>();
const REACH = new Set(['pedido', 'segue', 'desconhecidos', 'convite', 'conversa-pessoas', 'reencaminhar', 'evento']);
/** O custo é o número de operações efetivas; um lote reserva o orçamento de uma só vez. */
export function limit(x: Ctx, what: string, max: number, per = MIN, cost = 1) {
  if (!x.env.limits || cost===0) return;
  if(!Number.isSafeInteger(cost)||cost<0)throw new Fault('Operação inválida.','invalido');
  // No primeiro dia de uma conta, chegar a muita gente de seguida leva mais tempo. A conversa com amigos não muda.
  if (REACH.has(what) && (x.db.users.get(x.me)?.at ?? 0) > x.now - DAY) max = Math.ceil(max / 3);
  let m = hits.get(x.db); if (!m) hits.set(x.db, m = new Map());
  const key = `${what}:${x.me}`, list = (m.get(key) ?? []).filter((t) => t > x.now - per);
  if (list.length + cost > max) throw new Fault('Calma, vais depressa demais. Espera um bocadinho e tenta outra vez.', 'limite');
  for(let n=0;n<cost;n++)list.push(x.now); m.set(key, list);
  if (m.size > 20_000) m.clear();
}

export function own(x: Ctx, ids: string[]) {
  for (const id of ids) { const m = x.db.media.get(id); if (!m || m.owner !== x.me) throw new Fault('Esse ficheiro não é teu ou já não existe.', 'proibido'); if(x.db.rooms.by('media',id).length)throw new Fault('Uma gravação de sala não pode ser reutilizada noutro conteúdo.','proibido'); }
}
/** Fica escrito na comunidade o que fez quem a modera. Guardam-se as últimas cem ações. */
export const groupLog = (x: Ctx, gid: string, what: string, who?: string) => { const g = x.db.groups.get(gid); if (g) x.db.groups.patch(gid, { log: [...(g.log ?? []), { at: x.now, by: x.me, do: what, ...(who && { who }) }].slice(-100) }); };
export const audit = (x: Ctx, what: string, target: string) => x.db.audit.put({ id: newId('au'), at: x.now, who: x.me, what, target });
