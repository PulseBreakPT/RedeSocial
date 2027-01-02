// Chegar depressa ao que interessa: as publicações abertas por ordem de data e as de quem conheço.
// Com poucas publicações lê-se tudo, como sempre. Só numa rede maior é que se escolhe por onde procurar.
// Nada aqui decide quem vê o quê: quem chama continua a passar cada publicação pelas regras de `ctx.ts`.
import { acompanha } from './acompanha';
import { friendIds, type Ctx } from './ctx';
import type { Db } from './store';
import { fold, hashtags } from './text';
import type * as T from './types';

/** Até aqui lê-se tudo. */
export const POUCAS = 2500;
/** Quantas das mais recentes entram na escolha: da minha gente e da praça. */
const GENTE = 1500, PRACA = 1000, LIDAS = 20_000;

type Marca = { at: number; id: string };
const antes = (a: Marca, b: Marca) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** O que pode interessar a quem não conhece o autor. As que são só para amigos chegam pela lista dos amigos. */
const aberta = (p: T.PostRow) => p.status === 'publicado' && (p.audience === 'publico' || !!p.group);
const ordens = new WeakMap<Db, Marca[]>();
/** As publicações abertas, da mais antiga para a mais nova. Mantém-se em dia sozinha. */
function ordem(db: Db): Marca[] {
  const had = ordens.get(db); if (had) return had;
  const l: Marca[] = db.posts.all().filter(aberta).map(({ at, id }) => ({ at, id })).sort(antes); ordens.set(db, l);
  // O sítio de uma marca. Quase sempre é a última: uma publicação nova entra no fim.
  const sitio = (m: Marca) => { let a = 0, b = l.length; if (b && antes(l[b - 1]!, m) < 0) return b; while (a < b) { const k = (a + b) >> 1; if (antes(l[k]!, m) < 0) a = k + 1; else b = k; } return a; };
  acompanha(db.posts, (was, now) => {
    const era = !!was && aberta(was), fica = !!now && aberta(now); if (era && fica && was.at === now.at) return;
    if (era) { const k = sitio(was); if (l[k]?.id === was.id) l.splice(k, 1); } if (fica) l.splice(sitio(now), 0, { at: now.at, id: now.id });
  });
  return l;
}
/** As mais recentes da praça que servem, da mais nova para a mais antiga. Para quando chega às `n`, à data `desde` ou ao fim de `lidas`. */
export function daPraca(x: Ctx, n = PRACA, serve: (p: T.PostRow) => boolean = () => true, desde = -Infinity, lidas = LIDAS): T.PostRow[] {
  const l = ordem(x.db), out: T.PostRow[] = [];
  for (let k = l.length - 1, fim = Math.max(0, l.length - lidas); k >= fim && out.length < n; k--) { const m = l[k]!; if (m.at <= desde) break; const p = m.at <= x.now ? x.db.posts.get(m.id) : undefined; if (p && serve(p)) out.push(p); }
  return out;
}
/** O que publicou esta gente. */
export const deles = (x: Ctx, quem: Iterable<string>) => { const all = new Set<T.PostRow>(); for (const u of new Set(quem)) for (const p of x.db.posts.by('author', u)) all.add(p); return all; };
/** O meu, o dos amigos, o de quem sigo e o das comunidades onde estou. */
export function daMinhaGente(x: Ctx): T.PostRow[] {
  const all = deles(x, [x.me, ...friendIds(x, x.me), ...x.db.edges.by('from', `segue:${x.me}`).map((e) => e.to)]);
  for (const m of x.db.members.by('user', `membro:${x.me}`)) for (const p of x.db.posts.by('group', m.group)) all.add(p);
  return [...all];
}
/** Por onde se escolhe o «Para ti» e o que se sugere: tudo, se for pouco; senão, o mais recente da minha gente e da praça. */
export function candidatas(x: Ctx): T.PostRow[] {
  if (x.db.posts.size <= POUCAS) return x.db.posts.all();
  let perto = daMinhaGente(x); if (perto.length > GENTE) perto = perto.sort((a, b) => antes(b, a)).slice(0, GENTE);
  return [...new Set([...perto, ...daPraca(x)])];
}

// ---------- o que se tira de um texto, uma vez só ----------
const ETIQUETAS = new WeakMap<T.PostRow, string[]>(), PLANO = new WeakMap<T.PostRow, string>(), NENHUMA: string[] = [];
/** As etiquetas de uma publicação. Quase nenhuma tem, e isso vê-se sem ler o texto todo. */
export function etiquetas(p: T.PostRow): readonly string[] { if (!p.text.includes('#')) return NENHUMA; let l = ETIQUETAS.get(p); if (!l) ETIQUETAS.set(p, l = hashtags(p.text)); return l; }
/** O texto de uma publicação pronto a comparar, com o que a acompanha. O sítio vai à parte, porque nem toda a gente o pode ver. */
export function plano(p: T.PostRow): string { let f = PLANO.get(p); if (f === undefined) PLANO.set(p, f = fold(`${p.text} ${p.words?.lines.join(' ') ?? ''} ${p.media.map((m) => m.alt ?? '').join(' ')}`)); return f; }
const curtos = new Map<string, string>();
/** Nomes, terras e profissões repetem-se em milhares de pessoas: cada um só se prepara uma vez. */
export function foldCurto(s: string): string { let f = curtos.get(s); if (f === undefined) { f = fold(s); if (s.length <= 80) { if (curtos.size > 50_000) curtos.clear(); curtos.set(s, f); } } return f; }

const nomes = new WeakMap<Db, Set<string>>();
/** As palavras dos nomes de toda a gente, para o nome de alguém nunca virar tema. Quem sai ou muda de nome continua protegido até ao próximo arranque. */
export function nomesDeTodos(db: Db): ReadonlySet<string> {
  const had = nomes.get(db); if (had) return had; const all = new Set<string>(), junta = (u: T.UserRow) => { for (const w of fold(u.name).split(/\s+/)) all.add(w); }; db.users.all().forEach(junta); nomes.set(db, all);
  acompanha(db.users, (was, now) => { if (now && was?.name !== now.name) junta(now); }); return all;
}
