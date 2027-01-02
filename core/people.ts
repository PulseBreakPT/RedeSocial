import { LAST_COVER } from './covers';
import { nomeFeio } from './pudim';
import { canSeeLinks, linkIds } from './lacos';
import { forgetEnding } from './fim';
import { termsPending } from './termsGate';
import { TERMS } from './terms';
import { deletedMessageExport } from './messagePrivacy';
import { forgetOpsUser, ownOpsView } from './opsAdmin';
import { ownerOf, NOTICE_GROUP, active, age, allows, as, audit, ban, blocked, canRequestFriend, changed, DEFAULTS, edgeId, friendIds, friends, groupAssociationVisible, guardEligible, guardOf, has, limit, link, minor, need, notify, own, part, person, protectedProfile, read, seesPost, seesStory, shows, unlink, user, wasCalled, write, type Ctx } from './ctx';
import { outOfChannels } from './groups';
import { quitAlbum, quitCapsule, unsaid } from './juntos';
import { showsBirthday } from './birthdays';
import { eligibleParticipation, eventAssociationVisible, forgetGuest, tripOf } from './events';
import { topicsOf, visibleReaction } from './posts';
import { hiddenLikes } from './ordering';
import { forgetMarks } from './marcas';
import { daPraca, foldCurto } from './recentes';
import { bool, Fault, id, int, list, none, num, obj, one, opt, text, url } from './schema';
import { siteStrips } from './site';
import { permissionsFor } from './staffAccess';
import { storyView } from './stories';
import { forgetRoomUser } from './rooms';
import { DAY, day, fold, HANDLE, HOUR, newId } from './text';
import type * as T from './types';
import type { ProfileView } from './profileView';

const Q = one('todos', 'amigos', 'ninguem');
// Reserva exata da identidade pública; o identificador histórico não volta ao mercado.
const BRAND_HANDLES = new Set(['lusorae', 'lusorae.pt', 'largo']);
export const isReservedBrandHandle = (handle: string) => BRAND_HANDLES.has(handle.trim().toLowerCase());
const TAKEN = new Set(['apagado', 'admin', 'eu', 'todos', 'moderacao', 'moderador', ...BRAND_HANDLES, 'equipa', 'suporte', 'oficial', 'ajuda', 'seguranca']);
/** Dois nomes que se leem igual dão a mesma chave. */
export const twinKey = (h: string) => h.replace(/[._]/g, '').replace(/0/g, 'o').replace(/[1i]/g, 'l').replace(/5/g, 's').replace(/3/g, 'e').replace(/rn/g, 'm').replace(/vv/g, 'w');
export const handleFree = (x: Ctx, handle: string, except?: string) => {
  if (!HANDLE.test(handle)) throw new Fault('O nome de utilizador tem de 3 a 20 letras sem acentos, números, ponto ou _.');
  const u = x.db.users.by('handle', handle)[0];
  if (nomeFeio(handle) && !(except && u?.id === except)) throw new Fault('Esse nome de utilizador não pode ser usado aqui. Escolhe outro.');
  // Não retirar identificadores de contas legadas nem impedir a gravação
  // do perfil sem mudança de nome. A reserva impede apenas novas atribuições.
  if ((u && u.id !== except) || (TAKEN.has(handle) && !(except && u?.id === except))) throw new Fault(`@${handle} já está em uso. Escolhe outro.`, 'conflito');
  const past = wasCalled(x, handle); if (past && past.id !== except) throw new Fault(`@${handle} esteve em uso até há pouco. Escolhe outro.`, 'conflito');
  // Trocar um «o» por um zero ou juntar um ponto não chega para passar por uma conta verificada ou da equipa.
  const like = twinKey(handle), twin = x.db.users.all().find((o) => o.id !== except && (o.verified || o.role !== 'pessoa') && !o.demo && twinKey(o.handle) === like); if (twin) throw new Fault(`@${handle} confunde-se com @${twin.handle}. Escolhe outro.`, 'conflito');
};

/** Cria a pessoa. As credenciais, quando existem, vivem fora do motor. */
export function createUser(x: Ctx, i: { name: string; handle: string; birth: string; city?:string; tone?: number; id?: string; demo?: boolean; privateByDefault?: boolean; /** Quem se regista só mostra a terra quando quiser, tenha-a escrito já ou só depois. */ quietCity?: boolean }): T.UserRow {
  const name = i.name.trim(), handle = i.handle.trim().toLowerCase(), born = new Date(i.birth);
  if (name.length < 2) throw new Fault('Escreve o teu nome.');
  if (name.length > 60) throw new Fault('O nome tem mais de 60 caracteres.');
  handleFree(x, handle);
  if (!Number.isFinite(age(i.birth,x.now)) || Number.isNaN(+born) || +born > x.now) throw new Fault('Escreve a tua data de nascimento.');
  if (age(i.birth, x.now) < 13) throw new Fault('É preciso ter pelo menos 13 anos para criar conta.', 'proibido');
  const young = age(i.birth, x.now) < 18;
  const row = x.db.users.put({
    id: i.id ?? newId('u'), handle, name, bio: '', links: [], tone: i.tone ?? [...handle].reduce((t, k) => t + k.charCodeAt(0), 0) % 6, verified: false, role: 'pessoa', at: x.now, seen: x.now, birth: i.birth.slice(0, 10), status: 'ativa', pinned: [], ...(i.city && { city:i.city }), ...(i.demo && { demo: true }),
    // Até aos 18 a conta nasce fechada: perfil privado, só amigos falam com ela, sem anúncios personalizados.
    settings: { ...DEFAULTS, avisos: { ...DEFAULTS.avisos }, ...(i.privateByDefault && { privado:true, verAmigos:'amigos' as const, seguidores:'amigos' as const, mensagens:'amigos' as const, mencoes:'amigos' as const, convites:'amigos' as const, online:false, lidas:false, novidades:false, aniversario:'ninguem' as const, campos:{ cidade:'ninguem' as const, trabalho:'ninguem' as const, pronomes:'ninguem' as const, ligacoes:'ninguem' as const } }), ...((i.city || i.quietCity) && { campos: { ...(i.privateByDefault && { trabalho:'ninguem' as const, pronomes:'ninguem' as const, ligacoes:'ninguem' as const }), cidade:'ninguem' as const } }), ...(young && { marcas: 'pedir' as const, autoplay: false, lidas: false, esconderGostos: true, privado: true, mensagens: 'amigos' as const, mencoes: 'amigos' as const, comentarios: 'amigos' as const, pedidos: 'amigos' as const, limite: 60, aniversario: 'ninguem' as const, /* À noite nada toca. Muda-se nas definições. */ silencio: { de: 22, ate: 7 } }) },
  });
  return row;
}

// Retirar um pedido não altera nenhuma supervisão ativa e invalida o aviso associado.
function withdrawGuardRequest(x: Ctx, g: T.GuardRow) {
  x.db.guards.del(g.id);
  for (const n of x.db.notices.by('key', `${g.parent}:tutela:${g.child}`)) x.db.notices.del(n.id);
  changed(x, [g.child, g.parent], 'me', 'notices');
}

export const usedToday = (x: Ctx, u: string) => x.db.usage.get(`${u}:${day(x.now)}`)?.secs ?? 0;
/** Porque é que a conta está parada agora, se estiver: autorização em falta, limite de tempo ou hora de dormir. */
export function paused(x: Ctx, u: T.UserRow): string | undefined {
  if(!(age(u.birth,x.now)>=13))return 'A idade desta conta precisa de validação. Podes usar os canais de apoio e exercer os teus direitos.';
  if (!minor(x, u)) return;
  const g = guardOf(x, u.id);
  if (!g || g.state !== 'ativa') return x.env.requireGuardianVerification ? 'Antes de publicares ou conversares, é necessário validar a responsabilidade parental. Podes usar os canais de apoio enquanto aguardas.' : 'Antes de publicares ou conversares, o teu pai, mãe ou responsável tem de autorizar a tua conta.';
  if ((g.extra ?? 0) > x.now) return;
  if (g.limit && usedToday(x, u.id) >= g.limit * 60) return 'Por hoje já chega: é o tempo que combinaste com o teu responsável. Até amanhã!';
  const h = new Date(x.now).getHours();
  if (g.from !== undefined && g.to !== undefined && (g.from <= g.to ? h >= g.from && h < g.to : h >= g.from || h < g.to)) return 'A esta hora é para descansar, como ficou marcado pelo teu responsável.';
  return;
}

const contest = (x: Ctx, who: string) => { const m = x.db.memorials.by('who', who).filter((k) => k.kind === 'engano').sort((a, b) => b.at - a.at)[0]; return m && { contest: { state: m.state, ...(m.answer && { answer: m.answer }) } }; };
/** Localização do mapa: vigência, idade, estatuto e consentimento válidos no instante da leitura. */
export function mapPlace(x: Ctx, u: T.UserRow | undefined) {
  const p=u?.place;
  if(!u||!p||u.status!=='ativa'||u.memorial||!(age(u.birth,x.now)>=18)||!['amigos','proximos'].includes(u.settings.mapa)||!Number.isFinite(p.at)||p.at>x.now||p.at<=x.now-DAY||!Number.isFinite(p.lat)||Math.abs(p.lat)>90||!Number.isFinite(p.lng)||Math.abs(p.lng)>180)return undefined;
  return {...p,lat:Math.round(p.lat*100)/100,lng:Math.round(p.lng*100)/100};
}
export function meView(x: Ctx): T.Me & { previousTermsVersion?: string } {
  const u = need(x.db.users.get(x.me)), g = guardOf(x, u.id), young = minor(x, u), why = paused(x, u), site = siteStrips(x), place=mapPlace(x,u);
  return {
    ...person(x, u), ...(termsPending(x,u.id)&&{pendingTerms:TERMS,...(u.termsAccepted?.v&&{previousTermsVersion:u.termsAccepted.v})}), settings: young ? { ...u.settings, privado: true, autoplay: false, lidas: false, esconderGostos: true, sensivel: false, mapa: 'ninguem', marcas: 'pedir' } : u.settings, role: u.role, ...(u.role!=='pessoa' && {staffPermissions: x.staffVerified===false?[]:permissionsFor(x,u), staffSessionVerified:x.staffVerified!==false}), birth: u.birth, age: age(u.birth, x.now), minor: young, ...(young && { guard: !g ? 'falta' as const : g.state, ...(g?.ask && { asked: true }) }), limit: g?.state === 'ativa' ? g.limit : u.settings.limite, usedToday: usedToday(x, u.id), ...(why && { blockedNow: why }), ...(site.length && { site }),
    links: u.links, ...(u.pronouns && { pronouns: u.pronouns }), ...(u.cover && { cover: u.cover }), ...(place && { place }), tags: u.tags ?? [], hooks: u.hooks ?? [], ordered: !!u.order, ...(u.memorial && contest(x, u.id)),
  };
}

const badges = (x: Ctx, u: T.UserRow): T.Profile['badges'] => {
  const out: T.Profile['badges'] = [], posts = x.db.posts.by('author', u.id).filter((p) => p.status === 'publicado' && seesPost(x,p)), first = x.db.users.all().sort((a, b) => a.at - b.at).slice(0, 100);
  if (first.some((f) => f.id === u.id) && !u.demo) out.push({ id: 'fundador', name: 'Fundador', why: 'Esteve entre as primeiras 100 pessoas' });
  if (x.db.users.has(x.me)&&!hiddenLikes(x,u.id)&&posts.some(p=>(!p.hideCounts||u.id===x.me)&&x.db.reactions.by('target',p.id).filter(r=>visibleReaction(x,r.user)).length>=100)) out.push({ id: 'cem', name: 'Cem gostos', why: 'Uma publicação passou os 100 gostos' });
  if (x.db.members.by('user', `membro:${u.id}`).some(m=>m.role!=='membro'&&groupAssociationVisible(x,x.db.groups.get(m.group),u.id))) out.push({ id: 'cuida', name: 'Cuida de uma comunidade', why: 'Administra ou modera uma comunidade' });
  return out;
};

/** Do que gosto: o que escolhi, as etiquetas que sigo e os assuntos a que costumo reagir. */
export function likesOf(x: Ctx) { const me = need(x.db.users.get(x.me)), s = x.db.signals.get(x.me); return new Set([...me.tags ?? [], ...Object.keys(me.settings.temas).filter((k) => me.settings.temas[k]! > 0), ...Object.keys(s?.topics ?? {}).filter((k) => s!.topics[k]! > 2 && !(me.settings.temas[k]! < 0))]); }
export const mutuals = (x: Ctx, who: string) => { const o=x.db.users.get(who);if(!canSeeLinks(x,o))return [];const mine=new Set(friendIds(x,x.me));return linkIds(x,o,'amigos').filter(f=>mine.has(f)&&canSeeLinks(x,x.db.users.get(f))); };

/** Quem segue alguém, quando essa lista está à vista e cada um também mostra a sua. */
export const shownFollowers = (x: Ctx, who: string) => { const u = x.db.users.get(who); return canSeeLinks(x, u) && allows(x, u.id, u.settings.seguidores ?? 'todos') ? linkIds(x, u, 'seguidores').filter((f) => allows(x, f, x.db.users.get(f)?.settings.seguidores ?? 'todos')) : []; };
/** Deixa contar aos amigos o que vai fazendo. Até aos 18 anos nunca se conta, diga o que disser a definição. */
export const tellsNews = (x: Ctx, u: T.UserRow | undefined): u is T.UserRow => active(x, u) && !u.memorial && !minor(x, u) && (u.settings.novidades ?? u.settings.verAmigos !== 'ninguem');

/** Ver o meu perfil pelos olhos de outra pessoa: um amigo em concreto, ou quem ainda não me conhece. */
export const eyes = (x: Ctx, by: string) => { if (by !== 'publico' && !friends(x, x.me, by)) ban('Só podes ver o teu perfil como um amigo o vê.'); return as(x, by); };

/** Alguém que não é meu amigo e usa o nome de um amigo meu: diz-se, para não haver enganos. */
export const twinOf = (x: Ctx, u: T.UserRow) => { if (u.id === x.me || friends(x, x.me, u.id)) return; const k = fold(u.name).trim(); return friendIds(x, x.me).map((f) => x.db.users.get(f)).find((f) => !!f && fold(f.name).trim() === k)?.handle; };
/** Mudou de nome nas últimas duas semanas. Diz-se que mudou, nunca o nome que tinha: esse é de quem o deixou. */
const renamed = (x: Ctx, u: T.UserRow) => { const c = u.id === x.me ? undefined : u.changes?.findLast((k) => k.what === 'name'); return c && c.at > x.now - 14 * DAY ? c.at : undefined; };
const profile = (x: Ctx, u: T.UserRow): ProfileView => {
  const mine = u.id === x.me, hidden = protectedProfile(x,u) || (u.settings.privado && !mine && !friends(x, u.id, x.me)), posts = x.db.posts.by('author', u.id).filter((p) => p.status === 'publicado' && !p.chain && seesPost(x, p)), gone = u.memorial, showLinks=canSeeLinks(x,u), follows = showLinks&&allows(x,u.id,u.settings.seguidores??'todos');
  return {
    ...person(x, u), links: shows(x, u, 'ligacoes') ? u.links : [], hooks: hidden ? [] : u.hooks ?? [], ...(x.db.edges.get(edgeId('silencia', x.me, u.id))?.until && { mutedUntil: x.db.edges.get(edgeId('silencia', x.me, u.id))!.until! }), since: u.at, role: u.role, ...(u.pronouns && shows(x, u, 'pronomes') && { pronouns: u.pronouns }), ...(u.cover && !protectedProfile(x,u) && { cover: u.cover }), mutual: mine ? 0 : mutuals(x, u.id).length,
    counts: { posts: posts.length, friends: showLinks ? linkIds(x,u,'amigos').length : null, followers: follows ? linkIds(x,u,'seguidores').length : null, following: follows ? linkIds(x,u,'segue').length : null },
    keeper: !!gone && gone.keeper === x.me, ...(gone?.tribute && { tribute: { ...gone.tribute, ...(gone.keeper && x.db.users.has(gone.keeper) && { by: person(x, gone.keeper) }) } }), canMessage: !mine && !gone && allows(x,u.id,u.settings.mensagens) && !blocked(x, u.id, x.me) && !(minor(x, u) && !friends(x, u.id, x.me)), hidden, blocked: has(x, 'bloqueia', x.me, u.id), muted: has(x, 'silencia', x.me, u.id), restricted: has(x, 'restringe', x.me, u.id), favorite: has(x, 'favorito', x.me, u.id), bell: has(x, 'aviso', x.me, u.id),
    highlights: hidden ? [] : x.db.highlights.by('user', u.id).sort((a, b) => b.at - a.at).flatMap((h) => { const eligible = h.stories.map(id => x.db.stories.get(id)).filter(s => !!s && !s.removed && (s.author === x.me || !s.once) && seesStory(x, s)); const first = eligible.find(s => s?.id === h.cover) ?? eligible[0]; return first ? [{ id: h.id, name: h.name, cover: storyView(x, first) }] : []; }),
    badges: badges(x, u), ...(!protectedProfile(x,u) && showsBirthday(x, u) && { birthday: u.birth.slice(5, 10) }), ...(tripOf(x, u) && { trip: tripOf(x, u)! }), ...(renamed(x, u) && { renamed: renamed(x, u)! }), ...(twinOf(x, u) && { twin: twinOf(x, u)! }),
  };
};

function befriend(x: Ctx, a: string, b: string) {
  for (const [f, t] of [[a, b], [b, a]] as const) { unlink(x, 'pedido', f, t); link(x, 'amigo', f, t); link(x, 'segue', f, t); }
}

const toggles = { silencia: 'silencia', restringe: 'restringe', proximo: 'proximo', favorito: 'favorito', aviso: 'aviso', oculta: 'oculta' } as const;

/** O que se pode levar, por partes. */
export const PARTS = ['perfil', 'publicacoes', 'conversas', 'pessoas', 'atividade'] as const;
// A exportação dos textos enviados não exporta escolhas privadas dos destinatários.
function exportMessage(m:T.MessageRow,who:string){
 if(m.deleted)return deletedMessageExport(m);
 const {opened,openedAt,hiddenFor,starred,plan,game,...sent}=m;
 const own=(items:string[]|undefined)=>(items??[]).filter(id=>id===who);
 const seat=game?.players.indexOf(who)??-1;
 return {...sent,opened:own(opened),hiddenFor:own(hiddenFor),starred:own(starred),...(openedAt?.[who]!==undefined&&{openedAt:{[who]:openedAt[who]}}),
  ...(plan&&{plan:{...plan,going:own(plan.going),not:own(plan.not)}}),
  ...(game&&{game:{kind:game.kind,board:game.board,turn:game.turn,draw:game.draw,line:game.line,
   ...(seat>=0&&{seat,pick:game.picks?.[seat],rounds:game.rounds?.map(r=>r[seat]),...(game.winner!==undefined&&{won:game.winner===seat}),...(seat===0&&game.word&&{word:game.word})}),...(game.palavra&&{tentativas:game.palavra.tries.filter(k=>k.by===who)}),...(game.quem?.said[who]&&{respostas:game.quem.said[who]!.picks})}})};
}
const HOLDS: Record<(typeof PARTS)[number], string[]> = { perfil: ['conta', 'definicoes', 'interesses', 'etiquetas', 'ficheiros', 'pedidosDeConta'], publicacoes: ['publicacoes', 'historias', 'comentarios', 'notasDeContexto', 'albuns', 'capsulas'], conversas: ['mensagens', 'ligacoesDeChamada', 'comentariosDeSalas'], pessoas: ['amigos', 'segue', 'seguidores', 'listas', 'grupos', 'anotacoesDasComunidades', 'mentorias', 'perguntas', 'eventos', 'parabensRecebidos', 'parabensDados'], atividade: ['reacoes', 'votos', 'guardados', 'colecoes', 'vistos', 'historiasVistas', 'tempo', 'pedidosDeApoio'] };
/** Silenciar e restringir por uns dias: passado o prazo, volta tudo ao normal sozinho. */
const swept = new WeakMap<object, number>();
export function endPauses(x: Ctx) { if ((swept.get(x.db) ?? 0) > x.now - 10 * 6e4) return; swept.set(x.db, x.now); for (const e of x.db.edges.all()) if ((e.until && e.until <= x.now) || (/* Um pedido sem resposta há dois meses já não é um pedido. */ e.kind === 'pedido' && e.at < x.now - 60 * DAY)) { x.db.edges.del(e.id); changed(x, e.kind === 'pedido' ? [e.from, e.to] : [e.from], 'people', 'posts', 'reels'); } }
/** Quantas pessoas se pesam a fundo nas sugestões. */
const SUGERE = 600;
const chegados = new WeakMap<object, { at: number; ids: Set<string> }>();
/** Quem chegou há menos tempo. Refaz-se de dez em dez minutos, porque pôr toda a gente por ordem custa caro. */
function novatos(x: Ctx): ReadonlySet<string> {
  const all = x.db.users; if (all.size <= SUGERE) return new Set(all.all().map((u) => u.id)); const had = chegados.get(x.db); if (had && x.now >= had.at && x.now - had.at < 10 * 6e4) return had.ids;
  const ids = new Set(all.all().sort((a, b) => b.at - a.at).slice(0, SUGERE / 2).map((u) => u.id)); chegados.set(x.db, { at: x.now, ids }); return ids;
}
export const people = {
  getMe: read('me', none, (x) => meView(x)),
  getProfile: read('people', obj({ who: text(60, 1), by: opt(id) }), (x, i) => {
    const u = user(x, i.who); if (!i.by) return profile(x, u); if (u.id !== x.me) ban('Isto só dá para fazer no teu perfil.');
    // Mostra o que a pessoa vê, nunca o que ela me fez: se me silenciou, isso é só dela.
    return { ...profile(eyes(x, i.by), u), mutual: 0, muted: false, restricted: false, favorite: false, bell: false, close: false, blocked: false, following: false, followsMe: false, mutedUntil: undefined };
  }),
  getPeople: read('people', none, (x) => {
    const talked = new Map<string, number>(); for (const m of x.db.chatMembers.by('user', x.me)) { const c = x.db.chats.get(m.chat); if (c?.kind === 'privada') for (const o of x.db.chatMembers.by('chat', c.id)) if (o.user !== x.me && x.db.messages.count('chat', c.id)) talked.set(o.user, Math.max(talked.get(o.user) ?? 0, c.last)); }
    const ids = new Set([...friendIds(x, x.me), ...x.db.edges.by('to', `pedido:${x.me}`).filter(e=>canRequestFriend(x,e.from,x.me)).map((e) => e.from), ...x.db.edges.by('from', `pedido:${x.me}`).map((e) => e.to)]);
    return [...ids].map((i) => x.db.users.get(i)).filter((u) => active(x, u)).map((u) => { const e = x.db.edges.get(edgeId('amigo', x.me, u!.id)), request = x.db.edges.get(edgeId('pedido',u!.id,x.me)), ask = request&&canRequestFriend(x,u!.id,x.me)?request:undefined; return { ...person(x, u!), mutual: mutuals(x, u!.id).length, ...(ask && x.now - u!.at < 14 * DAY && !u!.demo && !mutuals(x, u!.id).length && { fresh: true }), ...(e && { since: e.at, talked: talked.get(u!.id) ?? 0 }), ...(ask?.note && { ask: ask.note }) }; }).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  }),
  /** Pessoas que talvez conheças: amigos em comum primeiro, depois grupos, trabalho e cidade. */
  suggestPeople: read('people', none, (x) => {
    const me = need(x.db.users.get(x.me)), score = new Map<string, { n: number; why: string; all: Set<string>; club?: string }>(), add = (u: string, n: number, why: string, club?: string) => { const s = score.get(u); score.set(u, { n: (s?.n ?? 0) + n, why: s && s.n >= n ? s.why : why, all: new Set([...s?.all ?? [], why]), ...((s?.club ?? club) && { club: s?.club ?? club! }) }); };
    // Quem esconde a lista de amigos não serve de ponte: a sugestão diria com quem se dá.
    const open = (f:string) => {const u=x.db.users.get(f);return canSeeLinks(x,u)&&!minor(x,u);};
    for (const f of friendIds(x, x.me)) if (open(f)) {const circle=linkIds(x,x.db.users.get(f)!,'amigos');for(const ff of circle)add(ff, 3 / Math.log2(2+circle.length), 'amigos');}
    for (const r of x.db.rsvps.by('user',x.me)) {
      const e=x.db.events.get(r.event);
      if(!e || e.cancelled || e.at>x.now || !e.here?.includes(x.me) || !eligibleParticipation(x,e,x.me) || !['vou','talvez'].includes(r.state)) continue;
      for(const who of e.here) if(eligibleParticipation(x,e,who)&&eventAssociationVisible(x,e,who)) add(who,4,'encontro');
    }
    for (const m of x.db.members.by('user', `membro:${x.me}`)) for (const o of x.db.members.by('group', `membro:${m.group}`).slice(0, 200)) if(groupAssociationVisible(x,x.db.groups.get(m.group),o.user))add(o.user, 1, 'grupos', m.group);
    // Numa rede pequena, toda a gente entra na conta. Depois, só quem chegou há menos tempo: senão, quem é novo nunca aparecia.
    const fresh = novatos(x), few = fresh.size === x.db.users.size;
    for (const u of x.db.users.all()) if (u.id !== x.me) { if (me.city && u.city && foldCurto(me.city) === foldCurto(u.city) && shows(x,u,'cidade')) add(u.id, 1, 'cidade'); if (me.work && u.work && foldCurto(me.work) === foldCurto(u.work) && shows(x,u,'trabalho')) add(u.id, 1, 'trabalho'); if (!score.has(u.id) && (few || fresh.has(u.id))) add(u.id, 0.1, 'novo'); }
    // Interesses: os meus, contra o que cada um publica à vista de toda a gente. Nada se tira do que é só para amigos.
    const likes = likesOf(x), met = new Map<string, Set<string>>();
    if (likes.size) for (const p of daPraca(x, 3000, (k) => k.author !== x.me && !k.veil && k.audience === 'publico' && !k.group, x.now - 90 * DAY)) if (seesPost(x, p)) for (const k of topicsOf(p.text)) if (likes.has(k)) met.set(p.author, (met.get(p.author) ?? new Set()).add(k));
    for (const [u, l] of met) add(u, Math.min(2.5, 0.8 + l.size * 0.6), 'interesses');
    const fits = (who: string) => { const u = x.db.users.get(who); return active(x, u) && !u.memorial && u.id !== x.me && !friends(x, x.me, u.id) && !has(x, 'pedido', x.me, u.id) && !has(x, 'pedido', u.id, x.me) && !blocked(x, x.me, u.id) && !x.db.hides.has(`${x.me}:${u.id}`) && !minor(x, u); };
    // Contar os amigos de cada pessoa é o que mais demora: só se faz às mais prováveis.
    if (score.size > SUGERE) { const best = [...score].filter(([u]) => fits(u)).sort((a, b) => b[1].n - a[1].n).slice(0, SUGERE); score.clear(); for (const [u, s] of best) score.set(u, s); }
    for(const [who,s] of score) {
      const seen=me.impressions?.[who];
      if(seen && seen.count>=5 && x.now-seen.at<30*DAY) score.delete(who);
      else {const u=x.db.users.get(who);if(canSeeLinks(x,u))s.n+=1/(1+linkIds(x,u,'amigos').length/20);}
    }
    return [...score].filter(([u]) => fits(u)).map(([u, s]) => ({ u: x.db.users.get(u), s }))
      .sort((a, b) => b.s.n - a.s.n).slice(0, 30).map(({ u, s }) => { const both = mutuals(x, u!.id).filter(open), club = x.db.groups.get(s.club); return { ...person(x, u!), mutual: both.length, why: s.why, all: [...s.all], by: both.slice(0, 3).map((k) => person(x, k)), ...(club && { club: club.name }) }; });
  }),
  seenSuggestion: write('people',obj({who:id}),(x,i)=>{
    const u=need(x.db.users.get(x.me)), old=u.impressions?.[i.who];
    if(!x.db.users.has(i.who) || (old && x.now-old.at<HOUR)) return;
    const entries=Object.entries(u.impressions??{}).filter(([k,v])=>k!==i.who && v.at>x.now-30*DAY).slice(-499);
    x.db.users.patch(x.me,{impressions:{...Object.fromEntries(entries),[i.who]:{at:x.now,count:old && old.at>x.now-30*DAY?old.count+1:1}}});
  }),
  friendships: read('people',none,x=>{
    const ids=friendIds(x,x.me).filter(id=>active(x,x.db.users.get(id)) && !blocked(x,id,x.me) && !x.db.users.get(id)?.memorial);
    const rows=ids.map(id=>{
      const since=x.db.edges.get(edgeId('amigo',x.me,id))!.at;
      const chats=x.db.chatMembers.by('user',id).filter(m=>m.state==='ativa' && x.db.chats.get(m.chat)?.kind==='privada' && x.db.chatMembers.by('chat',m.chat).some(s=>s.user===x.me && s.state==='ativa'));
      const messages=chats.flatMap(m=>x.db.messages.by('chat',m.chat)).filter(m=>!m.deleted && !m.due && !m.hiddenFor.includes(x.me) && m.kind!=='sistema');
      return {id,since,last:messages.reduce((a,m)=>Math.max(a,m.at),since),n:messages.filter(m=>m.at>x.now-30*DAY).length};
    });
    const quiet=rows.filter(r=>r.last<x.now-60*DAY).sort((a,b)=>a.id.localeCompare(b.id));
    const close=rows.filter(r=>r.n>=8 && !has(x,'proximo',x.me,r.id)).sort((a,b)=>b.n-a.n)[0];
    const adults=ids.filter(id=>!minor(x,x.db.users.get(id)!)).slice(0,40);
    const pair=minor(x,x.db.users.get(x.me)!)?undefined:adults.flatMap(a=>adults.filter(b=>b>a && !friends(x,a,b) && !blocked(x,a,b)).map(b=>[a,b]))[0];
    return {close:close?.id,hello:quiet[Math.floor(x.now/(7*DAY))%quiet.length]?.id,newest:rows.find(r=>r.since>x.now-30*DAY && r.n<4)?.id,pair,week:rows.filter(r=>r.last>x.now-7*DAY && r.last>r.since).length};
  }),
  hideSuggestion: write('people', obj({ who: id }), (x, i) => { x.db.hides.put({ id: `${x.me}:${i.who}`, user: x.me, target: i.who, at: x.now }); }),
  /** Encontra quem já cá está a partir de uma lista de contactos. Só se comparam nomes de utilizador: a lista não fica guardada. */
  findContacts: read('people', obj({ handles: list(text(60), 2000) }), (x, i) => i.handles.map((h) => x.db.users.by('handle', h.toLowerCase().replace(/^@/, ''))[0]).filter((u) => active(x, u) && u!.id !== x.me && !blocked(x, x.me, u!.id)).map((u) => person(x, u!))),
  getLinks: read('people', obj({ who: id, what: one('amigos', 'seguidores', 'segue', 'comum') }), (x, i) => {
    const u = user(x, i.who);
    if (!canSeeLinks(x,u)) ban('Esta pessoa não partilha as suas ligações.');
    if ((i.what === 'seguidores' || i.what === 'segue') && !allows(x, u.id, u.settings.seguidores ?? 'todos')) ban('Esta pessoa não mostra quem segue nem quem a segue.');
    const ids = i.what==='comum'?mutuals(x,u.id):linkIds(x,u,i.what);
    return ids.map((k) => x.db.users.get(k)).filter((k) => active(x, k) && !blocked(x, x.me, k!.id)).slice(0, 500).map((k) => person(x, k!));
  }),

  /** Dois amigos meus que ainda não se conhecem ficam a saber um do outro. */
  introduce: write('people', obj({ a: id, b: id, text: opt(text(120)) }), (x, i) => {
    const a = user(x, i.a), b = user(x, i.b); if (a.id === b.id || !friends(x, x.me, a.id) || !friends(x, x.me, b.id)) ban('Só dá para apresentar dois amigos teus.'); if (a.memorial || b.memorial) ban('Esta conta está em memória.');
    if (friends(x, a.id, b.id)) throw new Fault('Já são amigos um do outro.', 'conflito'); if (blocked(x, a.id, b.id) || minor(x, a) || minor(x, b)) ban('Não dá para apresentar estas duas pessoas.'); limit(x, 'apresentar', 10, HOUR);
    for (const [to, who] of [[a, b], [b, a]] as const) notify(x, to.id, 'apresentou', { href: `/perfil/${who.handle}`, key: who.id, name: who.name, ...(i.text && { text: i.text }) });
  }),
  setFriend: write('people', obj({ who: id, on: bool, note: opt(text(120)) }), (x, i) => {
    const u = user(x, i.who);
    if (u.id === x.me) ban('Já és a tua melhor companhia.');
    if (!i.on) { /* Um «não» fica guardado um mês, sem dizer nada a ninguém: quem pediu não pode insistir já. */ if (has(x, 'pedido', u.id, x.me)) { link(x, 'recusou', x.me, u.id); x.db.edges.patch(edgeId('recusou', x.me, u.id), { until: x.now + 30 * DAY }); } if (friends(x, x.me, u.id)) x.db.hides.put({ id: `${x.me}:${u.id}`, user: x.me, target: u.id, at: x.now }); /* Quem deixei de ter como amigo não me volta a ser sugerido. */ part(x, x.me, u.id); changed(x, [x.me, u.id], 'people', 'posts', 'notices', 'reels'); return; }
    if (friends(x, x.me, u.id)) return; if (u.memorial) ban('Esta conta está em memória.'); if (has(x, 'bloqueia', x.me, u.id)) ban('Desbloqueia primeiro esta pessoa.');
    if (has(x, 'pedido', u.id, x.me)) { if(!canRequestFriend(x,u.id,x.me))ban('Este pedido já não está autorizado.'); befriend(x, x.me, u.id); notify(x, u.id, 'aceite', { href: `/perfil/${x.db.users.get(x.me)!.handle}`, key: x.me }); changed(x, [x.me, u.id], 'people', 'posts', 'reels'); return; }
    if (has(x, 'pedido', x.me, u.id)) { if(!canRequestFriend(x,x.me,u.id))ban('Desculpa, não podes pedir amizade a esta pessoa.'); if (i.note) x.db.edges.patch(edgeId('pedido', x.me, u.id), { note: i.note }); return; }
    if (has(x, 'recusou', u.id, x.me)) ban('Já fizeste este pedido há pouco tempo. Dá tempo ao tempo e tenta mais tarde.'); unlink(x, 'recusou', x.me, u.id);
    limit(x, 'pedido', 30, 60 * 6e4);
    if (!canRequestFriend(x,x.me,u.id)) ban('Desculpa, não podes pedir amizade a esta pessoa.');
    const sender=need(x.db.users.get(x.me));
    const pending=x.db.edges.by('from','pedido:'+x.me);
    if(pending.length>=15 && pending.some(k=>k.at>x.now-DAY)) ban('Ainda há muitos pedidos sem resposta. Espera um dia.');
    if(!minor(x,sender) && minor(x,u)) {
      const recentRequests=[...(sender.recentRequests??[]).filter(r=>r.at>x.now-DAY && r.who!==u.id),{who:u.id,at:x.now}];
      x.db.users.patch(x.me,{recentRequests});
      if(recentRequests.length>=5 && !x.db.reports.by('target',x.me).some(r=>r.reason==='menores' && r.state==='aberta')) {
        x.db.reports.put({id:newId('rp'),by:'sistema',owner:x.me,what:'pessoa',target:x.me,reason:'menores',at:x.now,state:'aberta',weight:95,auto:true,due:x.now+HOUR,proof:'',note:'Vários pedidos de amizade a menores em 24 horas. Rever o contexto.'});
        changed(x,x.db.users.all().filter(k=>k.role!=='pessoa').map(k=>k.id),'mod');
      }
    }
    link(x, 'pedido', x.me, u.id); if (i.note) x.db.edges.patch(edgeId('pedido', x.me, u.id), { note: i.note });
    notify(x, u.id, 'amizade', { href: '/amigos?ver=pedidos', key: x.me, ...(i.note && { text: i.note }) });
    changed(x, [x.me, u.id], 'people');
  }),
  follow: write('people', obj({ who: id, on: bool }), (x, i) => {
    const u = user(x, i.who);
    if (u.id === x.me) return; if (i.on && u.memorial) ban('Esta conta está em memória.'); if (i.on && has(x, 'bloqueia', x.me, u.id)) ban('Desbloqueia primeiro esta pessoa.');
    if (i.on && (!active(x,u) || blocked(x,x.me,u.id))) ban('Este perfil não está disponível.');
    if (i.on && (protectedProfile(x,u) || (u.settings.privado && !(friends(x,x.me,u.id)&&friends(x,u.id,x.me))))) ban('Este perfil é privado. Envia um pedido de amizade.');
    if (i.on === has(x, 'segue', x.me, u.id)) return;
    if (i.on) { limit(x, 'segue', 60); link(x, 'segue', x.me, u.id); notify(x, u.id, 'seguidor', { href: `/perfil/${x.db.users.get(x.me)!.handle}`, key: 'todos' }); } else unlink(x, 'segue', x.me, u.id);
    changed(x, [x.me, u.id], 'people');
  }),
  removeFollower: write('people', obj({ who: id }), (x, i) => { unlink(x, 'segue', i.who, x.me); changed(x, [x.me], 'people'); }),
  block: write('people', obj({ who: id, on: bool }), (x, i) => {
    if (i.who === x.me) return;
    for(const id of x.env.linkedAccounts?.(i.who)??[i.who]){
      if(id===x.me)continue;
      if(i.on){if(x.db.users.has(id))part(x,x.me,id);if(!has(x,'bloqueia',x.me,id))link(x,'bloqueia',x.me,id);}
      else unlink(x,'bloqueia',x.me,id);
    }
    changed(x, [x.me, i.who, ...(x.env.linkedAccounts?.(i.who)??[])], 'people', 'posts', 'chats', 'reels', 'albums', 'rooms', 'notices');
  }, true),
  setLink: write('people', obj({ who: id, kind: one('silencia', 'restringe', 'proximo', 'favorito', 'aviso', 'oculta'), on: bool, days: opt(int(1, 365)) }), (x, i) => {
    const u = user(x, i.who), k = toggles[i.kind];
    if (i.on && k === 'proximo' && !friends(x, x.me, u.id)) ban('Nos próximos só entram amigos teus.');
    (i.on ? link : unlink)(x, k, x.me, u.id); if (i.on && (k === 'silencia' || k === 'restringe')) x.db.edges.patch(edgeId(k, x.me, u.id), { until: i.days ? x.now + i.days * DAY : undefined });
    changed(x, [x.me], 'people', 'posts', 'reels');
    // Quem saiu dos próximos, ou deixou de ver as minhas histórias, refresca o que tem aberto. Não fica a saber porquê.
    if ((k === 'proximo' && !i.on) || (k === 'oculta' && i.on)) changed(x, [u.id], 'posts', 'reels', 'notices');
  }),
  getBlocked: read('people', obj({ kind: one('bloqueia', 'silencia', 'restringe', 'proximo', 'favorito', 'oculta') }), (x, i) => x.db.edges.by('from', `${i.kind}:${x.me}`).map((e) => ({ ...person(x, e.to), ...(e.until && { until: e.until }) }))),

  getLists: read('people', none, (x) => x.db.lists.by('user', x.me).sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((l) => ({ id: l.id, name: l.name, people: l.people.map((p) => person(x, p)) }))),
  saveList: write('people', obj({ id: opt(id), name: text(40, 1), people: list(id, 500) }), (x, i) => {
    const old = i.id ? need(x.db.lists.get(i.id)) : undefined;
    if (old && old.user !== x.me) ban('Esta lista não é tua.');
    x.db.lists.put({ id: old?.id ?? newId('l'), user: x.me, name: i.name, people: i.people, at: old?.at ?? x.now });
    changed(x, [x.me], 'people', 'posts');
  }),
  deleteList: write('people', obj({ id }), (x, i) => { if (x.db.lists.get(i.id)?.user === x.me) x.db.lists.del(i.id); changed(x, [x.me], 'people'); }),

  updateProfile: write('me', obj({ name: opt(text(60, 2)), handle: opt(text(20)), bio: opt(text(200)), work: opt(text(60)), city: opt(text(60)), pronouns: opt(text(30)), links: opt(list(obj({ label: text(40), url }), 5)), hooks: opt(list(obj({ q: text(60, 1), a: text(140, 1) }), 3)), photo: opt(text(200)), cover: opt(text(200)), tone: opt(int(0, 5)), floor: opt(int(0, LAST_COVER)) }), (x, i) => {
    const u = need(x.db.users.get(x.me)), next: Partial<T.UserRow> = { ...i };
    if (i.handle !== undefined) { next.handle = i.handle.toLowerCase(); handleFree(x, next.handle, x.me); if (next.handle !== u.handle && (u.changes ?? []).filter((c) => c.what === 'handle' && c.at > x.now - 14 * DAY).length >= 2) throw new Fault('Já mudaste de @ duas vezes nas últimas duas semanas. Fica com este mais uns dias, para quem te procura não se perder.', 'limite'); }
    own(x, [i.photo, i.cover].filter((m): m is string => !!m && m !== u.photo && m !== u.cover));
    for (const k of ['photo', 'cover', 'work', 'city', 'pronouns'] as const) if (next[k] === '') next[k] = undefined;
    const was = (['name', 'handle', 'bio', 'work', 'city', 'pronouns', 'photo', 'cover'] as const).filter((k) => k in next && (next[k] ?? '') !== (u[k] ?? '')).map((what) => ({ at: x.now, what, was: what === 'photo' || what === 'cover' ? '' : u[what] ?? '' }));
    x.db.users.patch(x.me, { ...next, ...(was.length && { changes: [...u.changes ?? [], ...was].slice(-60) }) });
    changed(x, [x.me, ...friendIds(x, x.me)], 'me', 'people', 'posts');
    return meView(x);
  }),
  getMyChanges: read('me', none, (x) => [...need(x.db.users.get(x.me)).changes ?? []].reverse()),
  updateSettings: write('me', obj({
    prioridade: opt(one('equilibrio','amigos','assuntos','terra')), resumoHora: opt(int(-1,23)), soProximos: opt(bool), privado: opt(bool), verAmigos: opt(Q), mensagens: opt(Q), mencoes: opt(Q), comentarios: opt(Q), pedidos: opt(Q), convites: opt(Q), online: opt(bool), lidas: opt(bool), esconderGostos: opt(bool), mapa: opt(one('ninguem', 'amigos', 'proximos')), aniversario: opt(one('ninguem', 'amigos', 'proximos')), palavras: opt(list(text(40, 2), 100)), sensivel: opt(bool), feed: opt(one('paraTi', 'recente')),
    avisos: opt(obj({ interacoes: bool, mencoes: bool, amigos: bool, grupos: bool, eventos: bool, diretos: bool, mensagens: bool, sistema: bool })), email: opt(bool), resumo: opt(bool), silencio: opt(obj({ de: int(-1, 23), ate: int(-1, 23) })), sossego: opt(int(0, Number.MAX_SAFE_INTEGER)), limite: opt(int(0, 1440)), pausa: opt(int(0, 240)), lingua: opt(text(5, 2)), som: opt(bool), legendas: opt(bool), autoplay: opt(bool), marcas: opt(one('logo', 'pedir')), dueto: opt(Q), historico: opt(bool), novidades: opt(bool), vistos: opt(bool), todos: opt(bool), temporarias: opt(int(0, 90 * 24)), semSugestoes: opt(int(0, 9e15)), seguidores: opt(Q), campos: opt(obj({ cidade: opt(Q), trabalho: opt(Q), pronomes: opt(Q), ligacoes: opt(Q) })),
  }), (x, i) => {
    const u = need(x.db.users.get(x.me)), young = minor(x, u);
    if (young && (i.privado === false || i.mensagens === 'todos' || i.pedidos === 'todos' || i.sensivel === true || i.autoplay || i.lidas || i.vistos || i.esconderGostos === false || i.marcas === 'logo' || (i.mapa && i.mapa !== 'ninguem'))) ban('Isto é só a partir dos 18 anos.');
    const { silencio, campos, ...rest } = i, settings: T.Settings = { ...u.settings, ...rest, ...(campos && { campos: { ...u.settings.campos, ...campos } }) } as T.Settings;
    if (silencio) { if (silencio.de < 0) delete settings.silencio; else settings.silencio = silencio as { de: number; ate: number }; }
    if (i.sossego !== undefined) { if (i.sossego > x.now) settings.sossego = Math.min(i.sossego, x.now + 7 * DAY); else delete settings.sossego; }
    // Nunca amplia silenciosamente a audiência de uma localização já partilhada.
    if (u.place && (settings.mapa === 'ninguem' || (i.mapa==='amigos' && u.settings.mapa!=='amigos'))) x.db.users.patch(x.me, { place: undefined });
    x.db.users.patch(x.me, { settings });
    changed(x, [x.me], 'me', 'people', 'posts');
    // Fechar o perfil vale logo para quem o seguia sem ser amigo.
    if (settings.privado && !u.settings.privado) changed(x, x.db.edges.by('to', `segue:${x.me}`).map((e) => e.from).filter((k) => !friends(x, x.me, k)), 'people', 'posts', 'reels', 'notices');
    return meView(x);
  }, true),

  // ---------- mapa de amigos: só quem escolhe partilhar aparece, e só enquanto quiser ----------
  sharePlace: write('people', obj({ lat: num(-90, 90), lng: num(-180, 180), label: opt(text(60)) }), (x, i) => {
    const u = need(x.db.users.get(x.me));
    if (!(age(u.birth,x.now)>=18)||u.status!=='ativa'||u.memorial) ban('O mapa é só para contas ativas a partir dos 18 anos.');
    if (!['amigos','proximos'].includes(u.settings.mapa)) ban('Escolhe primeiro quem pode ver onde estás.');
    // Arredonda a cerca de um quilómetro: chega para saber a zona, não para saber a porta.
    x.db.users.patch(x.me, { place: { lat: Math.round(i.lat * 100) / 100, lng: Math.round(i.lng * 100) / 100, at: x.now, ...(i.label && { label: i.label }) } });
    changed(x, [x.me, ...friendIds(x, x.me)], 'people', 'me');
  }),
  /** Uma frase por cima da cara durante um dia. Vazia, apaga a que lá estiver. */
  setNote: write('people', obj({ text: text(60), hours: opt(int(1, 24)), close: opt(bool) }), (x, i) => { limit(x, 'nota', 30); x.db.users.patch(x.me, { note: i.text ? { text: i.text, at: x.now, ...(i.hours && { until: x.now + i.hours * HOUR }), ...(i.close && { close: true }) } : undefined }); changed(x, [x.me, ...friendIds(x, x.me)], 'people', 'me', 'chats'); }),
  stopPlace: write('people', none, (x) => { x.db.users.patch(x.me, { place: undefined }); changed(x, [x.me, ...friendIds(x, x.me)], 'people', 'me'); }, true),
  getMap: read('people', none, (x) => {
    const me=need(x.db.users.get(x.me));if(me.status!=='ativa'||me.memorial||!(age(me.birth,x.now)>=18))return [];
    return [x.me,...new Set(friendIds(x,x.me))].flatMap(id=>{const u=x.db.users.get(id),p=mapPlace(x,u);if(!u||!p)return [];if(id!==x.me&&(!friends(x,id,x.me)||blocked(x,id,x.me)||(u.settings.mapa!=='amigos'&&!(u.settings.mapa==='proximos'&&has(x,'proximo',id,x.me)))))return [];return [{person:person(x,u),...p}];});
  }),

  // ---------- supervisão de menores ----------
  askGuard: write('me', obj({ parent: text(20, 3) }), (x, i) => {
    const me = need(x.db.users.get(x.me)), p = user(x, i.parent.replace(/^@/, ''));
    if (!minor(x, me)) ban('Só contas de menores de 18 anos precisam de responsável.');
    if (!(age(p.birth,x.now)>=18)) ban('O responsável tem de ter 18 anos ou mais.');
    if (!guardEligible(x, { child: me.id, parent: p.id })) ban('Não é possível pedir supervisão a esta conta.');
    const existing = x.db.guards.by('child', x.me);
    if (existing.some(g => g.state === 'ativa' && guardEligible(x, g))) ban('Já tens uma supervisão ativa. Usa o apoio se precisares de a alterar.');
    if (existing.some(g => g.state === 'pedido' && g.parent === p.id)) return;
    limit(x, 'pedido-supervisao', 3, HOUR);
    for (const g of existing) if (g.state === 'pedido') withdrawGuardRequest(x, g);
    x.db.guards.put({ id: `${x.me}:${p.id}`, child: x.me, parent: p.id, state: 'pedido', limit: 60, from: 22, to: 7, at: x.now });
    notify(x, p.id, 'tutela', { href: '/definicoes/familia', key: x.me, text: `${me.name} pede-te autorização para usar a conta.` });
    changed(x, [x.me, p.id], 'me');
  }, true),
  cancelGuard: write('me', obj({ parent: id }), (x, i) => {
    const g = x.db.guards.get(`${x.me}:${i.parent}`);
    if (!g) return;
    if (g.state !== 'pedido') ban('Só podes retirar um pedido pendente. Se precisares de ajuda com uma supervisão ativa, usa o apoio.');
    withdrawGuardRequest(x, g);
  }, true),
  getFamily: read('me', none, (x) => ({
    verificationRequired: !!x.env.requireGuardianVerification,
    parents: x.db.guards.by('child', x.me).filter(g => guardEligible(x, g)).map((g) => ({ ...g, person: person(x, g.parent) })),
    children: x.db.guards.by('parent', x.me).filter(g => guardEligible(x, g)).map((g) => ({
      ...g, person: person(x, g.child), usedToday: g.state === 'ativa' ? usedToday(x, g.child) : 0, week: g.state === 'ativa' ? Array.from({ length: 7 }, (_, k) => { const d = day(x.now - (6 - k) * DAY); return { day: d, secs: x.db.usage.get(`${g.child}:${d}`)?.secs ?? 0 }; }) : [],
      friends: g.state === 'ativa' ? friendIds(x, g.child).map((f) => person(x, f)) : [], pending: g.state === 'ativa' ? x.db.edges.by('to', `pedido:${g.child}`).filter(e=>canRequestFriend(x,e.from,g.child)).map((e) => person(x, e.from)) : [],
    })),
  })),
  setGuard: write('me', obj({ child: id, on: bool, limit: opt(int(0, 1440)), from: opt(int(-1, 23)), to: opt(int(-1, 23)) }), (x, i) => {
    const g = need(x.db.guards.get(`${i.child}:${x.me}`), 'Não tens supervisão desta conta.');
    if (i.on && x.env.requireGuardianVerification) ban('A responsabilidade parental ainda precisa de validação. O pedido não dá acesso à conta.');
    if (!guardEligible(x, g)) { if (!i.on) { x.db.guards.del(g.id); return; } ban('Esta supervisão já não é permitida.'); }
    if (!i.on) { if (g.state === 'pedido') withdrawGuardRequest(x, g); else x.db.guards.del(g.id); }
    else x.db.guards.put({ ...g, state: 'ativa', limit: i.limit ?? g.limit, from: i.from === undefined ? g.from : i.from < 0 ? undefined : i.from, to: i.to === undefined ? g.to : i.to < 0 ? undefined : i.to });
    notify(x, i.child, 'tutela', { href: '/definicoes/familia', key: x.me, text: i.on ? 'O teu responsável atualizou a supervisão da conta.' : 'O teu responsável retirou a autorização.' });
    changed(x, [x.me, i.child], 'me');
  }),
  /** Quem está parado pelo limite ou pelo descanso pede mais um bocado; quem supervisiona responde. */
  askTime: write('me', obj({ mins: int(5, 120) }), (x, i) => { const g = guardOf(x, x.me); if (g?.state !== 'ativa') return ban('Ninguém supervisiona esta conta.'); limit(x, 'mais-tempo', 3, HOUR); x.db.guards.patch(g.id, { ask: { mins: i.mins, at: x.now } }); notify(x, g.parent, 'tutela', { href: '/definicoes/familia', key: `tempo:${x.me}`, text: `${x.db.users.get(x.me)!.name} pede mais ${i.mins} minutos.` }); changed(x, [x.me, g.parent], 'me'); }, true),
  giveTime: write('me', obj({ child: id, mins: int(0, 180) }), (x, i) => { const g = x.db.guards.get(`${i.child}:${x.me}`); if (g?.state !== 'ativa' || !guardEligible(x, g)) return ban('Não tens supervisão desta conta.'); x.db.guards.patch(g.id, { ask: undefined, ...(i.mins && { extra: x.now + i.mins * 6e4 }) }); notify(x, i.child, 'tutela', { href: '/', key: `tempo:${x.me}`, text: i.mins ? `Tens mais ${i.mins} minutos.` : 'Hoje não há mais tempo. Fica para amanhã.' }); changed(x, [x.me, i.child], 'me'); }),
  childFriend: write('me', obj({ child: id, who: id, on: bool }), (x, i) => { const g = x.db.guards.get(`${i.child}:${x.me}`); if (g?.state !== 'ativa' || !guardEligible(x, g)) ban('Não tens supervisão desta conta.'); people.setFriend.run(as(x, i.child), { who: i.who, on: i.on }); changed(x, [x.me], 'me'); }),

  /** Tempo passado na aplicação, para o limite diário. */
  usage: write('me', obj({ secs: int(0, 120) }), (x, i) => {
    const k = `${x.me}:${day(x.now)}`, r = x.db.usage.get(k);
    x.db.usage.put({ id: k, user: x.me, day: day(x.now), secs: (r?.secs ?? 0) + i.secs });
    const was = need(x.db.users.get(x.me)).seen; x.db.users.patch(x.me, { seen: x.now, ...(x.now - was > 8 * 36e5 && { away: { from: was, back: x.now } }) });
    return { used: (r?.secs ?? 0) + i.secs };
  }, true),
  getUsage: read('me', none, (x) => ({ /** A soma dos sete dias anteriores, para comparar. */ before: Array.from({ length: 7 }, (_, k) => x.db.usage.get(`${x.me}:${day(x.now - (7 + k) * DAY)}`)?.secs ?? 0).reduce((a, b) => a + b, 0), week: Array.from({ length: 7 }, (_, k) => { const d = day(x.now - (6 - k) * DAY); return { day: d, secs: x.db.usage.get(`${x.me}:${d}`)?.secs ?? 0 }; }) })),

  // ---------- sair, exportar, apagar ----------
  exportData: read('me', obj({ parts: opt(list(one(...PARTS), PARTS.length)) }), (x, i) => {
    const d = x.db, mine = <R>(rows: R[]) => rows, { settings, ...account } = need(d.users.get(x.me));
    const all = {
      feitoEm: new Date(x.now).toISOString(), conta: account, definicoes: settings, amigos: friendIds(x, x.me).map((f) => d.users.get(f)?.handle), segue: d.edges.by('from', `segue:${x.me}`).map((e) => d.users.get(e.to)?.handle), seguidores: d.edges.by('to', `segue:${x.me}`).map((e) => d.users.get(e.from)?.handle), listas: d.lists.by('user', x.me), albuns: d.albums.by('user', x.me).map((a) => ({ ...a, photos: a.photos.filter((p) => p.by === x.me) })), capsulas: d.capsules.by('user', x.me).map((c) => ({ titulo: c.title, abre: new Date(c.open).toISOString(), partes: c.parts.filter((p) => p.by === x.me || c.open <= x.now && !blocked(x, x.me, p.by)) })),
      publicacoes: mine([...d.posts.by('author', x.me), ...d.posts.by('veil', x.me)]), comentarios: [...d.comments.by('author', x.me), ...d.comments.by('veil', x.me)], notasDeContexto:d.notes.all().filter(n=>n.author===x.me), reacoes: d.reactions.by('user', x.me), votos:d.votes.all().filter(v=>v.user===x.me), guardados: d.saves.by('user', x.me), colecoes: d.boxes.by('user', x.me), historias: d.stories.by('author', x.me),
      mensagens: d.chatMembers.by('user', x.me).flatMap((m) => d.messages.by('chat', m.chat).filter((k) => k.from === x.me).map(k=>exportMessage(k,x.me))), grupos: d.members.by('user', `membro:${x.me}`), anotacoesDasComunidades: d.memberNotes.by('who', x.me).map((n) => ({ comunidade: d.groups.get(n.group)?.name, texto: n.text, quando: new Date(n.at).toISOString() })), mentorias: d.mentorships.by('user', x.me).map((m) => ({ comunidade: d.groups.get(m.group)?.name, papel: m.mentor === x.me ? 'mentor' : 'aprende', estado: m.state, ...(m.learner === x.me && { pedido: m.note }), ...(m.goals?.length && { objetivos: m.goals.map((g) => g.text) }), ...(m.sessions?.length && { sessoes: m.sessions.map((s) => ({ quando: new Date(s.at).toISOString(), sobre: s.about })) }), quando: new Date(m.at).toISOString() })), perguntas: d.asks.by('user', x.me).map((q) => ({ pergunta: q.text, estado: q.state, quando: new Date(q.at).toISOString() })), eventos: d.rsvps.by('user', x.me), parabensRecebidos: d.wishes.by('to', x.me).map((w) => ({ de: d.users.get(w.from)?.handle, ano: w.year, texto: w.text })), parabensDados: d.wishes.by('from', x.me), tempo: d.usage.by('user', x.me), interesses: d.signals.get(x.me), etiquetas: account.tags ?? [], vistos: d.views.by('user', x.me).filter((v) => !v.off), historiasVistas: d.storyViews.by('user', x.me), ligacoesDeChamada: d.callLinks.by('user', x.me), comentariosDeSalas: d.roomLines.all().filter(l=>l.user===x.me).map(({id,room,text,at,ask,done})=>({id,room,text,at,ask,done})), ficheiros: d.media.by('owner', x.me), pedidosDeApoio: d.opsRecords.by('owner', x.me).map(ownOpsView), pedidosDeConta: d.accountReviews.by('user', x.me).filter(r=>r.source==='pessoa').map(({id,kind,state,at,updated,note,conversation})=>({id,kind,state,at,updated,note,conversation})),
    };
    if (!i.parts?.length) return all; const keep = new Set<string>(['feitoEm', ...i.parts.flatMap((p) => HOLDS[p])]); return Object.fromEntries(Object.entries(all).filter(([k]) => keep.has(k))) as Partial<typeof all>;
  }),
  deactivate: write('me', none, (x) => { x.db.users.patch(x.me, { status: 'desativada' }); x.env.signOut?.(x.me); changed(x, friendIds(x, x.me), 'people', 'posts', 'chats'); }, true),
  verify: write('people', obj({ who: id, on: bool }), (x, i) => { if (x.db.users.get(x.me)?.role !== 'admin' || i.who===x.me) ban('Só a administração atribui selos, nunca à própria conta.'); x.db.users.patch(need(x.db.users.get(i.who)).id, { verified: i.on }); audit(x, i.on ? 'Deu o selo' : 'Tirou o selo', i.who); changed(x, [i.who, x.me], 'people', 'me', 'mod'); }),
  setRole: write('people', obj({ who: id, role: one('pessoa', 'moderador', 'admin') }), (x, i) => { if (x.db.users.get(x.me)?.role !== 'admin' || i.who === x.me) ban('Só a administração muda cargos, e não o próprio.'); const u = need(x.db.users.get(i.who)); if (u.role === i.role && u.staffRoles===undefined) return; if (i.role !== 'pessoa' && !(age(u.birth,x.now)>=18)) ban('A equipa é só para maiores de 18 anos.'); if (i.role !== 'pessoa' && (!active(x, u)||u.memorial)) ban('Esta conta não está ativa.'); if(i.role!=='pessoa' && x.staffVerified===true && !x.env.access?.(u.id)?.two) ban('A pessoa deve proteger a conta antes de entrar na equipa.'); x.db.users.patch(u.id, { role: i.role, staffRoles:undefined }); x.env.signOut?.(u.id); /* Quem sai da equipa larga os casos que tinha. */ if (i.role === 'pessoa') for (const r of x.db.reports.by('state', 'aberta')) if (r.on === u.id) x.db.reports.patch(r.id, { on: undefined }); audit(x, i.role === 'pessoa' ? 'Saiu da equipa' : `Passou a ${i.role === 'admin' ? 'administrar' : 'moderar'}`, u.id); changed(x, x.db.users.all().filter((k) => k.role !== 'pessoa' || k.id === u.id).map((k) => k.id), 'people', 'me', 'mod'); }),
};

/** Apaga a pessoa e tudo o que é só dela. As mensagens que enviou ficam para quem as recebeu, sem autor. */
export function eraseUser(x: Ctx, who: string, before?: () => void) {
  // A preparação pode falhar: nenhum efeito local da eliminação deve precedê-la. Não registar novamente uma conta já ausente.
  if (x.db.users.has(who)) {
    try { if (x.env.prepareAccountErasure?.(who, x.now) !== undefined) throw new Error(); }
    catch { throw new Fault('Não foi possível preparar o apagamento em segurança. Volta a tentar ou contacta o suporte.', 'conflito'); }
  }
  before?.();
  forgetOpsUser(x, who);
  forgetRoomUser(x, who);
  const d = x.db, seen = new Set(friendIds(x, who)), drop = <R extends { id: string }>(t: { del(id: string): void }, rows: R[]) => rows.forEach((r) => t.del(r.id));
  for (const p of d.posts.by('author', who)) if (p.author === who) erasePost(x, p.id); else d.posts.patch(p.id, { co: p.co.filter((c) => c !== who) });
  for (const p of d.posts.by('veil', who)) erasePost(x, p.id);
  for (const c of [...d.comments.by('author', who), ...d.comments.by('veil', who)]) {
    const post = d.posts.get(c.post); if (post) seen.add(ownerOf(post));
    drop(d.reactions, d.reactions.by('target', c.id)); d.comments.del(c.id); dropNotices(x, `/p/${c.post}?c=${c.id}`);
  }
  for (const n of d.notes.all()) if (n.author === who) {
    const post = d.posts.get(n.post); if(post) seen.add(ownerOf(post));
    drop(d.votes, d.votes.by('target', n.id)); d.notes.del(n.id);
  }
  for (const v of d.votes.all()) if (v.user === who) {
    const voted = d.posts.get(v.target.replace(/^fim:/, '')), owner = (voted && ownerOf(voted)) ?? d.notes.get(v.target)?.author ?? d.events.get(v.target)?.host;
    if(owner) seen.add(owner); d.votes.del(v.id);
  }
  for (const k of ['amigo', 'pedido', 'segue', 'bloqueia', 'silencia', 'restringe', 'proximo', 'favorito', 'aviso', 'recusou', 'aceno', 'oculta'] as const) { drop(d.edges, d.edges.by('from', `${k}:${who}`)); drop(d.edges, d.edges.by('to', `${k}:${who}`)); }
  for (const a of d.albums.by('user', who)) quitAlbum(x, a, who); for (const a of d.albums.all()) if (a.photos.some((p) => p.by === who || p.sayBy === who) || a.moments?.some((m) => m.by === who)) d.albums.patch(a.id, { photos: unsaid(a.photos.filter((p) => p.by !== who), who), ...(a.moments && { moments: a.moments.map((m) => (m.by === who ? { ...m, by: a.user } : m)) }) }); for (const c of d.capsules.by('user', who)) quitCapsule(x, c, who); drop(d.challenges, d.challenges.all().filter((c) => c.by === who));
  drop(d.lists, d.lists.by('user', who)); drop(d.reactions, d.reactions.by('user', who)); drop(d.saves, d.saves.by('user', who)); for(const b of d.boxes.by('user', who)) { if(b.user===who){for(const member of b.shared)seen.add(member); d.boxes.del(b.id);}else {seen.add(b.user); d.boxes.patch(b.id,{shared:b.shared.filter(s=>s!==who)});} } drop(d.views, d.views.by('user', who)); drop(d.hides, d.hides.by('user', who));
  for (const s of d.stories.by('author', who)) { drop(d.storyViews, d.storyViews.by('story', s.id)); d.stories.del(s.id); } drop(d.storyViews, d.storyViews.by('user', who)); drop(d.highlights, d.highlights.by('user', who)); drop(d.notices, d.notices.by('user', who)); drop(d.usage, d.usage.by('user', who)); drop(d.staffNotes, d.staffNotes.by('about', who)); drop(d.memberNotes, d.memberNotes.by('who', who)); drop(d.mentorships, d.mentorships.by('user', who)); drop(d.asks, d.asks.by('user', who)); for (const p of d.posts.all()) if (p.poll?.options.some((o) => o.by === who)) d.posts.patch(p.id, { poll: { ...p.poll, options: p.poll.options.map(({ by, ...o }) => (by && by !== who ? { ...o, by } : o)) } }); drop(d.staffInvites,d.staffInvites.by('who',who)); for(const i of d.staffInvites.by('by',who))if(i.state==='pending')d.staffInvites.patch(i.id,{state:'cancelled',answered:x.now}); drop(d.accountReviews,d.accountReviews.by('user',who)); for(const r of d.accountReviews.all())if(r.on===who)d.accountReviews.patch(r.id,{on:undefined,state:r.state==='analise'?'novo':r.state,version:r.version+1}); drop(d.guards, [...d.guards.by('child', who), ...d.guards.by('parent', who)]);
  for (const s of ['membro', 'pedido', 'convidado', 'banido']) for (const m of d.members.by('user', `${s}:${who}`)) {
    d.members.del(m.id); outOfChannels(x, who, m.group);
    // Um grupo nunca fica sem dono: passa a quem tem mais responsabilidade ou, em igualdade, a quem lá está há mais tempo.
    if (m.role === 'dono') { const next = d.members.by('group', `membro:${m.group}`).sort((a, b) => ['admin', 'moderador', 'membro'].indexOf(a.role) - ['admin', 'moderador', 'membro'].indexOf(b.role) || a.at - b.at)[0]; if (next) d.members.patch(next.id, { role: 'dono' }); }
  }
  for (const m of d.chatMembers.by('user', who)) d.chatMembers.del(m.id);
  drop(d.callLinks, d.callLinks.by('user', who)); drop(d.memorials, [...d.memorials.by('who', who), ...d.memorials.by('by', who), ...d.memorials.all().filter((m) => m.letter?.to === who)]); for (const u of d.users.all()) if (u.legacy?.who === who || u.memorial?.keeper === who) d.users.patch(u.id, { ...(u.legacy?.who === who && { legacy: undefined }), ...(u.memorial?.keeper === who && { memorial: { ...u.memorial, keeper: undefined } }) });
  drop(d.wishes, [...d.wishes.by('to', who), ...d.wishes.by('from', who)]); forgetGuest(x, who); forgetMarks(x, who); d.signals.del(who);
  const files = d.media.by('owner', who).map((m) => m.id);
  files.forEach((m) => d.media.del(m)); x.env.dropMedia(files);
  d.users.del(who);
  changed(x, [...seen].filter(id=>id!==who&&d.users.has(id)), 'people', 'posts', 'chats', 'events');
}
/** Os avisos de uma publicação ou de um comentário que já não existe saem da lista. O que a moderação decidiu fica. */
export function dropNotices(x: Ctx, href: string) { const [path = '', q] = href.split('?'); for (const n of x.db.notices.by('post', path.slice(3))) if ((!q || n.href === href) && NOTICE_GROUP[n.kind] !== 'sistema') { x.db.notices.del(n.id); changed(x, [n.user], 'notices'); } }
export function erasePost(x: Ctx, postId: string) {
  const d = x.db, p = d.posts.get(postId); if (!p) return;
  for (const c of d.comments.by('post', postId)) { d.reactions.by('target', c.id).forEach((r) => d.reactions.del(r.id)); d.comments.del(c.id); }
  d.reactions.by('target', postId).forEach((r) => d.reactions.del(r.id)); d.votes.by('target', postId).forEach((r) => d.votes.del(r.id)); d.saves.by('post', postId).forEach((r) => d.saves.del(r.id)); d.views.by('post', postId).forEach((r) => d.views.del(r.id)); d.notes.by('post', postId).forEach((r) => {d.votes.by('target',r.id).forEach(v=>d.votes.del(v.id));d.notes.del(r.id);});
  d.posts.by('repost', postId).forEach((r) => d.posts.del(r.id));
  // A mesma fotografia pode estar noutra comunidade ou na repetição que vem a seguir: só se apaga com a última.
  const files = p.media.map((m) => m.id).filter((m) => d.posts.by('media', m).every((k) => k.id === postId)); files.forEach((m) => d.media.del(m)); x.env.dropMedia(files);
  forgetEnding(x, postId); dropNotices(x, `/p/${postId}`); d.posts.del(postId); if (!p.chain) d.posts.by('chain', postId).forEach((k) => erasePost(x, k.id));
}
