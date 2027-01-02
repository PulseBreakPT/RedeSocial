// Pesquisa, tendências e ajudas de escrita. As respostas são tiradas do próprio texto, no serviço.
import { alike, named, stem } from './assuntos';
import { trendPaused } from './adminTrends';
import { findable, active, blocked, canSeeGroup, face, filtered, friendIds, friends, has, memberOf, need, person, read, seesPost, shows, write, limit, minor, tooSoon, type Ctx } from './ctx';
import { seat, visible } from './chats';
import { endOf, eventLocationVisible, seesEvent } from './events';
import { groupView } from './groups';
import { recommendable } from './ordering';
import { cut, postView, rate, showComment, topicsOf, visiblePostPlace } from './posts';
import { candidatas, daMinhaGente, daPraca, etiquetas, foldCurto, nomesDeTodos, plano } from './recentes';
import { bool, Fault, id, int, none, obj, one, opt, text } from './schema';
import { sore } from './sinais';
import { flags, seeksHelp } from './palavras';
import { clip, fold, HOUR } from './text';
import type * as T from './types';

const STOP = new Set('a o as os um uma uns umas de do da dos das em no na nos nas por para com sem que e ou se mas como mais muito ja nao sim foi ser esta este isto essa esse isso eu tu ele ela nos eles elas me te lhe meu minha teu tua seu sua ao aos pelo pela quando onde quem qual tem ter ha the and of to in is it'.split(' '));
const words = (t: string) => fold(t).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w));
/** Escolhe as frases que melhor representam o texto, pela ordem original. */
export function extract(texts: string[], n = 3): string[] {
  const parts = texts.flatMap((t) => t.split(/(?<=[.!?…])\s+|\n+/)).map((s) => s.trim()).filter((s) => s.length > 12), freq = new Map<string, number>(); for (const p of parts) for (const w of new Set(words(p))) freq.set(w, (freq.get(w) ?? 0) + 1);
  return parts.map((p, k) => { const w = words(p); return { p, k, s: w.reduce((t, x) => t + (freq.get(x) ?? 0), 0) / Math.sqrt(w.length + 1) }; }).sort((a, b) => b.s - a.s).slice(0, n).sort((a, b) => a.k - b.k).map((r) => r.p);
}
export function replies(last: string): string[] {
  const f = fold(last); if (/parabens|consegui|boa noticia|passei/.test(f)) return ['Parabéns!', 'Que boa notícia!', 'Mereces 👏']; if (/obrigad/.test(f)) return ['De nada!', 'Sempre às ordens', 'Ora essa']; if (/desculpa|atrasad/.test(f)) return ['Não faz mal', 'Sem pressa', 'Tudo bem, avisa quando chegares'];
  if (/jant|almoc|cafe|encontr|combin|vens|vamos/.test(f) && f.includes('?')) return ['Sim, conta comigo', 'Desta vez não consigo', 'A que horas?']; if (/que horas|quando/.test(f)) return ['Logo à noite?', 'Amanhã dá-me jeito', 'Digo-te já']; if (f.includes('?')) return ['Sim', 'Acho que não', 'Deixa-me ver e já te digo']; return ['Combinado', 'Boa ideia', 'Conta-me mais'];
}
/** Uma publicação que esta pessoa pode encontrar. */
const open = (x: Ctx, p: T.PostRow) => p.status === 'publicado' && !p.repost && recommendable(x,p) && p.at <= x.now && seesPost(x, p) && !has(x, 'silencia', x.me, p.author) && !tooSoon(x, p) && !filtered(x, p.text) && !x.db.hides.has(`${x.me}:${p.id}`);
/** Procura em todas, mas só confirma as regras das que servem: `serve` tem de ser barato e nunca chega para mostrar. */
const publicPosts = (x: Ctx, serve: (p: T.PostRow) => boolean) => x.db.posts.all().filter((p) => serve(p) && open(x, p));
const score = (q: string[], t: string) => { const f = fold(t); return q.reduce((n, w) => n + (f.includes(w) ? 1 : 0), 0) / Math.max(1, q.length); };

const FALADO = new WeakMap<T.PostRow, { tags: readonly string[]; names: { key: string; label: string }[] } | null>();
/** As etiquetas e os nomes próprios de um texto, lidos uma só vez. Nada, se não tiver nenhum ou se falar de coisas que não são para a praça. */
function falado(p: T.PostRow) { let f = FALADO.get(p); if (f === undefined) { const tags = etiquetas(p), names = named(p.text).filter((n) => !flags(n.label).length); FALADO.set(p, f = (tags.length || names.length) && !sore(p.text) ? { tags, names } : null); } return f; }

export function trending(x: Ctx) {
  const now = new Map<string, Set<string>>(), before = new Map<string, number>(), posts = new Map<string, number>();
  // Só o que se escreveu para toda a gente: o que é para amigos ou de uma comunidade fechada não anda na praça, mesmo para quem o pode ler.
  const all = daPraca(x, 3000, (p) => p.audience === 'publico' && !p.repost && (!p.group || x.db.groups.get(p.group)?.privacy === 'publico') && !!falado(p) && open(x, p)).reverse();
  const count = (h: string, p: T.PostRow) => { if (p.at > x.now - 72 * HOUR) { if (!now.has(h)) now.set(h, new Set()); now.get(h)!.add(p.author); } else before.set(h, (before.get(h) ?? 0) + 1); posts.set(h, (posts.get(h) ?? 0) + 1); }, label = new Map<string, string>(), ours = nomesDeTodos(x.db);
  for (const p of all) { const { tags, names } = falado(p)!; for (const h of tags) count(h, p); const flat = new Set(tags.map((h) => h.replaceAll('_', ''))); for (const n of names) if (!flat.has(n.key.replaceAll('_', '')) && !n.key.split('_').some((w) => ours.has(w))) { label.set(n.key, n.label); count(n.key, p); } }
  // Um nome sem etiqueta só conta com quatro pessoas, para nunca se expor o que duas ou três disseram entre si. Se a etiqueta já lá está, é ela que vale.
  for (const k of label.keys()) if ((now.get(k)?.size ?? 0) < 4) now.delete(k); const joined = new Set([...now.keys()].filter((k) => !label.has(k)).map((k) => k.replaceAll('_', ''))); for (const k of label.keys()) if (joined.has(k.replaceAll('_', ''))) now.delete(k);
  // Conta pessoas e não publicações: uma conta sozinha não faz uma tendência.
  return [...now].filter(([tag]) => !trendPaused(x,tag) && !x.db.marks.has(`${x.me}:semTendencia:${tag}`)).map(([tag, who]) => ({ tag, /** Um nome de que se fala sem etiqueta: lê-se assim e abre a pesquisa. */ ...(label.has(tag) && { word: label.get(tag)! }), posts: posts.get(tag)!, people: who.size, who: [...who].sort((a, b) => Number(friends(x, x.me, b)) - Number(friends(x, x.me, a))).slice(0, 3).flatMap((u) => { const r = x.db.users.get(u); return r ? [face(x,r)] : []; }), heat: who.size / Math.sqrt((before.get(tag) ?? 0) + 1) })).sort((a, b) => b.heat - a.heat || b.posts - a.posts).slice(0, 12);
}
/** Quantas respostas de uma pesquisa se ordenam pelo gosto de quem procura. */
const CHEGAM = 800;
/** Mais folgada: aceita um engano por palavra e palavras com o mesmo sentido. Só se usa quando a procura exata não dá nada. */
const loose = (q: string[], t: string) => { const all = new Set(words(t)), roots = new Set([...all].map(stem)); return q.filter((w) => { const same = alike(w); return [...roots].some((k) => same.has(k)) || [...all].some((k) => (w.length > 4 && apart(w, k) < 2) || k.startsWith(w)); }).length / Math.max(1, q.length); };
const find = (x: Ctx, q: string, n = 30, only = false) => { const w = words(q).length ? words(q) : [fold(q)], min = w.length > 2 ? 0.5 : 1;
  // O texto já preparado diz quais podem servir; o sítio, que nem toda a gente vê, só conta a sério em `look`.
  const near = (p: T.PostRow) => { const f = plano(p), name = foldCurto(x.db.users.get(p.author)?.name ?? ''), place = p.place || p.pendingPlace ? fold(`${p.place ?? ''} ${p.pendingPlace ?? ''}`) : ''; let hits = 0; for (const k of w) if (k.includes(' ') || f.includes(k) || name.includes(k) || place.includes(k)) hits++; return hits / w.length >= min; };
  const look = (by: typeof score, all: T.PostRow[]) => all.map((p) => ({ p, s: by(w, `${p.text} ${p.words?.lines.join(' ') ?? ''} ${visiblePostPlace(x,p) ?? ''} ${p.media.map((m) => m.alt ?? '').join(' ')} ${x.db.users.get(p.author)?.name}`) })).filter((r) => r.s >= min), exact = look(score, w.length > 1 ? publicPosts(x, near) : /* Com uma só palavra, as que servem valem todas o mesmo: bastam as mais recentes. */ [...new Set([...daMinhaGente(x).filter((p) => near(p) && open(x, p)), ...daPraca(x, CHEGAM, (p) => near(p) && open(x, p), undefined, Infinity)])]), all = exact.length || only ? exact : look(loose, candidatas(x).filter((p) => open(x, p)));
  // Entre as que servem por igual, só se dá nota às mais recentes: pesar milhares delas parava a rede.
  const best = all.length > CHEGAM ? all.sort((a, b) => b.s - a.s || b.p.at - a.p.at).slice(0, CHEGAM) : all, note = new Map(best.length > 1 ? best.map((r) => [r.p.id, rate(x, r.p).score]) : []);
  return best.sort((a, b) => b.s - a.s || note.get(b.p.id)! - note.get(a.p.id)!).slice(0, n).map((r) => r.p); };
/** Quantos enganos separam duas palavras: letra a mais, a menos, trocada, ou duas vizinhas ao contrário. Para em 3. */
export function apart(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3; let row = Array.from({ length: b.length + 1 }, (_, k) => k), up: number[] = [];
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1]), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? up[j - 2]! + 1 : 9); up = row; row = next; } return Math.min(3, row[b.length]!);
}
// A pesquisa pode mostrar os metadados de comunidades privadas, mas nunca a quem foi afastado.
const searchableGroup = (x: Ctx, g: T.GroupRow) => x.db.members.get(`${g.id}:${x.me}`)?.state !== 'banido' && (g.privacy !== 'secreto' || !!memberOf(x, g.id));
/** O nome ou a palavra mais parecida com o que se escreveu. */
function meant(x: Ctx, q: string) {
  const f = fold(q).replace(/^[@#]/, ''); if (f.length < 4) return; const all = new Map<string, string>(), put = (k: string) => { const w = fold(k); if (w.length > 3 && !all.has(w)) all.set(w, k); };
  for (const u of x.db.users.all().slice(0, 3000)) if (active(x, u) && !blocked(x, x.me, u.id) && findable(x, u, f)) { put(u.name); u.name.split(' ').forEach(put); if (u.city && shows(x, u, 'cidade')) put(u.city); } for (const g of x.db.groups.all()) if (g.privacy !== 'secreto' && searchableGroup(x, g)) put(g.name); for (const p of candidatas(x).filter((k) => open(x, k))) for (const w of [...etiquetas(p), ...words(p.text)]) put(w);
  let best: string | undefined, d = f.length > 6 ? 3 : 2; for (const [w, k] of all) { const n = apart(f, w); if (n && n < d) { d = n; best = k; } } return best;
}
// Nenhuma publicação, mesmo pública, é enviada a IA externa: o texto pode conter
// dados de outras pessoas sem fundamento para partilha com o fornecedor.
/** Só nas publicações: de quem, de quando, com imagem e por que ordem. */
const SIEVE = { q: text(80, 1), who: opt(one('amigos', 'eu')), days: opt(int(1, 366)), media: opt(bool), fresh: opt(bool), /** Só de uma pessoa, ou só de uma comunidade. */ by: opt(id), group: opt(id), /** Entre duas datas. */ from: opt(int(0, 9e15)), to: opt(int(0, 9e15)), kind: opt(one('foto', 'video')) };
/** Tudo o que responde a uma pesquisa, já com os filtros e pela ordem pedida. */
function found(x: Ctx, i: { q: string; who?: 'amigos' | 'eu' | undefined; days?: number | undefined; media?: boolean | undefined; fresh?: boolean | undefined; by?: string | undefined; group?: string | undefined; from?: number | undefined; to?: number | undefined; kind?: 'foto' | 'video' | undefined }) {
  const f = fold(i.q).replace(/^[@#]/, ''), fine = (p: T.PostRow) => (!i.who || (i.who === 'eu' ? p.author === x.me : friends(x, x.me, p.author))) && (!i.days || p.at > x.now - i.days * 24 * HOUR) && (!i.media || p.media.some((m) => m.kind === 'foto' || m.kind === 'video')) && (!i.by || p.author === i.by || p.co.includes(i.by)) && (!i.group || p.group === i.group) && (!i.from || p.at >= i.from) && (!i.to || p.at < i.to) && (!i.kind || p.media.some((m) => m.kind === i.kind) || (i.kind === 'video' && !!p.short)), byTime = (a: T.PostRow, b: T.PostRow) => b.at - a.at || (a.id < b.id ? 1 : -1);
  const all = (i.q.startsWith('#') ? publicPosts(x, (p) => etiquetas(p).includes(f)).sort(byTime) : find(x, i.q, 500)).filter(fine); return i.fresh ? all.sort(byTime) : all;
}
/** Etiquetas parecidas com o que se escreveu: primeiro as da tua gente, depois as mais usadas. */
function tagsLike(x: Ctx, f: string) {
  const all = new Map<string, { mine: Set<string>; who: Set<string> }>(); for (const p of publicPosts(x, (k) => etiquetas(k).some((t) => t.includes(f)))) for (const t of etiquetas(p)) if (t.includes(f)) { const k = all.get(t) ?? { mine: new Set(), who: new Set() }; all.set(t, k); k.who.add(p.author); if (p.author === x.me || friends(x, x.me, p.author)) k.mine.add(p.author); }
  return [...all].sort(([a, m], [b, n]) => Number(b === f) - Number(a === f) || n.mine.size - m.mine.size || n.who.size - m.who.size || a.localeCompare(b, 'pt')).slice(0, 60).map(([t]) => t);
}
const WHAT = opt(one('perto', 'fotos', 'videos', 'conversas'));
/** Quantas se pesam no Explorar. */
const FORA = 1500;
/** O que há fora do meu círculo, do que mais me pode interessar para o que menos. */
function outside(x: Ctx, what?: 'perto' | 'fotos' | 'videos' | 'conversas', order?: 'recentes', topic?: string) {
  const city = fold(x.db.users.get(x.me)?.city ?? ''), talk = (p: T.PostRow) => x.db.comments.count('post', p.id), kinds = { perto: (p: T.PostRow) => !!city && ((foldCurto(x.db.users.get(p.author)?.city ?? '') === city && shows(x, x.db.users.get(p.author)!, 'cidade')) || fold(visiblePostPlace(x,p) ?? '').includes(city)), fotos: (p: T.PostRow) => p.media.some((m) => m.kind === 'foto'), videos: (p: T.PostRow) => !!p.short || p.media.some((m) => m.kind === 'video'), conversas: (p: T.PostRow) => talk(p) > 1 };
  return daPraca(x, FORA, (p) => p.audience === 'publico' && !p.chain && !p.repost && p.author !== x.me && !friends(x, x.me, p.author) && (!what || kinds[what](p)) && (!topic || topicsOf(p.text).includes(topic)) && !sore(p.text) && (!p.group || canSeeGroup(x, x.db.groups.get(p.group)!)) && open(x, p)).map((p) => ({ p, id: p.id, ...rate(x, p) })).sort((a, b) => (order ? b.p.at - a.p.at : 0) || (what === 'conversas' ? talk(b.p) - talk(a.p) : 0) || b.score - a.score || (a.id < b.id ? 1 : -1));
}

export const discover = {
  /** As publicações de uma pesquisa, página a página, até ao fim. */
  getFound: read('search', obj({ ...SIEVE, after: opt(id) }), (x, i): T.Page<T.Post> => { const { page, next } = cut(found(x, i), i.after, 20); return { items: page.map((p) => postView(x, p)), ...(next && { next }) }; }),
  /** O Explorar, página a página. */
  getOutside: read('posts', obj({ what: WHAT, order: opt(one('recentes')), topic: opt(text(40)), after: opt(id) }), (x, i): T.Page<T.Post> => { const { page, next } = cut(outside(x, i.what, i.order, i.topic), i.after, 24); return { items: page.map((r) => postView(x, r.p, { why: r.why })), ...(next && { next }) }; }),
  /** As imagens mais recentes de quem conheço, das minhas comunidades e de quem sigo. */
  getShots: read('posts', none, (x): T.Post[] => { const met = new Map<string, number>(); return daMinhaGente(x).filter((p) => p.author !== x.me && !p.chain && !p.sensitive && p.at > x.now - 30 * 24 * HOUR && p.media.some((m) => m.kind === 'foto' || m.kind === 'video') && (friends(x, x.me, p.author) || has(x, 'segue', x.me, p.author) || (!!p.group && !!memberOf(x, p.group))) && open(x, p)).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))
    // Duas de cada pessoa chegam: a fila é de toda a gente.
    .filter((p) => { const n = met.get(p.author) ?? 0; met.set(p.author, n + 1); return n < 2; }).slice(0, 12).map((p) => postView(x, p)); }),
  search: read('search', obj(SIEVE), (x, i) => {
    const f = fold(i.q).replace(/^[@#]/, ''), hit = (t: string) => foldCurto(t).includes(f), named = (u: T.UserRow) => hit(u.name) || hit(u.handle), posts = found(x, i), out = {
      people: x.db.users.all().filter((u) => (named(u) || hit(u.work ?? '') || hit(u.city ?? '')) && active(x, u) && !blocked(x, x.me, u.id) && findable(x, u, f) && (named(u) || ((!minor(x, u) || friends(x, x.me, u.id)) && ((shows(x, u, 'trabalho') && hit(u.work ?? '')) || (shows(x, u, 'cidade') && hit(u.city ?? '')))))).sort((a, b) => Number(friends(x, x.me, b.id)) - Number(friends(x, x.me, a.id)) || Number(fold(b.name).startsWith(f)) - Number(fold(a.name).startsWith(f)) || x.db.edges.count('to', `segue:${b.id}`) - x.db.edges.count('to', `segue:${a.id}`)).slice(0, 40).map((u) => person(x, u)),
      groups: x.db.groups.all().filter((g) => searchableGroup(x, g) && (hit(g.name) || hit(g.about) || hit(g.topic))).map((g) => groupView(x, g)).sort((a, b) => Number(b.joined) - Number(a.joined) || Number(fold(b.name).startsWith(f)) - Number(fold(a.name).startsWith(f)) || b.friends.length - a.friends.length || b.members - a.members).slice(0, 30), posts: posts.slice(0, 6).map((p) => postView(x, p)), total: posts.length, photos: posts.filter((p) => p.media.some((m) => m.kind === 'foto')).length, videos: posts.filter((p) => p.short || p.media.some((m) => m.kind === 'video')).length,
      tags: tagsLike(x, f), events: x.db.events.all().filter((e) => !e.cancelled && seesEvent(x, e) && (hit(e.name) || (eventLocationVisible(x,e) && hit(e.place)) || hit(e.about))).sort((a, b) => Number(b.at > x.now) - Number(a.at > x.now) || Math.abs(a.at - x.now) - Math.abs(b.at - x.now)).slice(0, 60).map((e) => ({ id: e.id, name: e.name, at: e.at, place: eventLocationVisible(x,e) ? e.place : '', over: endOf(e) < x.now })),
    }, none = !out.people.length && !out.groups.length && !find(x, i.q, 1, true).length && !out.tags.length && !out.events.length, maybe = none ? meant(x, i.q) : undefined;
    return { ...out, ...(maybe && { maybe }) };
  }),
  getExplore: read('posts', none, (x) => ({ trends: trending(x), groups: x.db.groups.all().filter((g) => g.privacy !== 'secreto' && !x.db.members.has(`${g.id}:${x.me}`)).map((g) => groupView(x, g)).sort((a, b) => b.friends.length - a.friends.length || b.members - a.members).slice(0, 6), topics: [...new Set(outside(x).slice(0, 80).flatMap((r) => topicsOf(r.p.text)))].slice(0, 10) })),
  getTrends: read('posts', none, (x) => trending(x)),
  suggest: read('search', obj({ q: text(40), kind: one('pessoa', 'etiqueta') }), (x, i) => { const f = fold(i.q); return i.kind === 'pessoa' ? { people: [...friendIds(x, x.me).map((k) => x.db.users.get(k)!), ...x.db.users.all().slice(0, 2000)].filter((u, k, a) => active(x, u) && u.id !== x.me && a.indexOf(u) === k && !blocked(x, x.me, u.id) && findable(x, u, f) && (fold(u.name).includes(f) || u.handle.includes(f))).slice(0, 6).map((u) => person(x, u)), tags: [] } : { people: [], tags: [...new Set([...trending(x).filter((t) => !t.word).map((t) => t.tag), ...candidatas(x).filter((p) => !!etiquetas(p).length && open(x, p)).flatMap((p) => etiquetas(p))])].filter((t) => t.startsWith(f)).slice(0, 6) }; }),

  /** Pergunta em linguagem normal, respondida só com o que esta pessoa pode ver, e com as fontes à vista. */
  ask: write('search', obj({ q: text(300, 3) }), async (x, i) => {
    limit(x, 'perguntar', 20, 10 * 6e4); if(seeksHelp(i.q)) return {text:'Para procuras de apoio, consulta a ajuda do Lusorae e os recursos de apoio humano. Em Portugal, se existe perigo imediato, liga 112.',sources:[],ai:false}; const posts = find(x, i.q, 8), sources = posts.map((p) => ({ id: p.id, who: x.db.users.get(p.author)?.name ?? '', text: clip(p.text || p.words?.lines.join(' ') || 'Publicação', 140) })); if (!posts.length) return { text: 'Não encontrei nada sobre isso. Tenta com outras palavras.', sources, ai: false };
    // A pergunta é texto livre, podendo conter dados pessoais mesmo quando as fontes são públicas.
    // Não existe um filtro capaz de provar que esse texto pode sair do serviço com segurança.
    return { text: extract(posts.map(p => p.text), 3).join(' ') || sources[0]!.text, sources, ai: false };
  }),
  assist: write('search', obj({ do: one('resumir', 'responder', 'traduzir', 'legenda'), text: opt(text(8000)), chat: opt(id), post: opt(id), lang: opt(text(5)) }), async (x, i) => {
    limit(x, 'ajuda', 30, 10 * 6e4); if ([i.text!==undefined,!!i.chat,!!i.post].filter(Boolean).length!==1) throw new Fault('Escolhe uma única origem de texto.'); let body = i.text ?? '', last = body, lines: string[] = [];
    if (i.chat) { const c = need(x.db.chats.get(i.chat)), s = seat(x, c); if (!s) throw new Fault('Não estás nesta conversa.', 'proibido'); if (c.secret) throw new Fault('As conversas secretas não saem deste aparelho, por isso não há ajudas aqui.', 'proibido'); const ms = x.db.messages.by('chat', c.id).filter((m) => m.text && !m.deleted && !m.due && m.kind !== 'sistema' && visible(x,m,s)).sort((a, b) => a.at - b.at).slice(-60); last = ms.filter((m) => m.from !== x.me).at(-1)?.text ?? ''; lines = ms.map((m) => `${m.from === x.me ? 'Eu' : x.db.users.get(m.from)?.name.split(' ')[0]}: ${m.text}`); body = lines.join('\n'); }
    if (i.post) { const p = need(x.db.posts.get(i.post)); if (!seesPost(x, p)) throw new Fault('Esta publicação já não está cá, ou não a podes ver.', 'nada'); lines = [p.text, ...x.db.comments.by('post', p.id).filter((c) => showComment(x, p, c) && !c.hidden).map((c) => c.text)]; body = i.do === 'traduzir' ? p.text : lines.join('\n'); last = p.text; } if (!body.trim()) throw new Fault('Não há texto para trabalhar.');
    // Sugestões de concordância não são seguras perante sinais de crise ou abuso.
    // Isto só retira sugestões: não restringe a conversa, não denuncia nem classifica a pessoa.
    if (i.do === 'responder') return { ai: false, text: '', options: !last.trim() || seeksHelp(last.replace(/[?!]+(?=\s*$)/u, '.')) || sore(last) || flags(last).length ? [] : replies(last) }; if (i.do === 'resumir') return { ai: false, text: extract(lines.length ? lines : [body], 3).join('\n') || clip(body, 200), options: [] };
    throw new Fault(i.do==='traduzir' ? 'A tradução local não está disponível neste dispositivo. Nenhum texto é enviado a uma IA externa.' : 'Esta ajuda não está disponível sem enviar texto a um fornecedor externo.', 'nada');
  }),
};
