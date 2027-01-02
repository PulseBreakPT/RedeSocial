// O que se guarda à parte para responder depressa, sempre a par do que está nas tabelas.
import type { Db, Table } from './store';
import type * as T from './types';

/** Segue uma tabela: diz o que lá estava e o que passou a estar, venha a mudança de onde vier. */
export function acompanha<R extends { id: string }, I extends string>(t: Table<R, I>, muda: (antes: R | undefined, depois: R | undefined) => void) {
  const load = t.load.bind(t), forget = t.forget.bind(t); let dentro = false;
  t.load = (r) => { const antes = t.get(r.id); dentro = true; try { load(r); } finally { dentro = false; } muda(antes, r); };
  t.forget = (id) => { const antes = dentro ? undefined : t.get(id); forget(id); if (antes) muda(antes, undefined); };
}

/** Quantas pessoas de cada vez ficam com as ligações à mão. */
const MUITAS = 20_000;
type Lados = Map<T.EdgeKind, Map<string, Set<string>>>;
const ligacoes = new WeakMap<Db, Lados>();
/** A quem esta pessoa está ligada desta maneira. «São amigos?» pergunta-se milhares de vezes por pedido, e assim não se escreve uma chave nova de cada vez. */
export function ligadosA(db: Db, kind: T.EdgeKind, from: string): ReadonlySet<string> {
  let all = ligacoes.get(db);
  if (!all) {
    const novo: Lados = new Map(); ligacoes.set(db, all = novo);
    acompanha(db.edges, (was, now) => { if (was && (!now || was.kind !== now.kind || was.from !== now.from || was.to !== now.to)) novo.get(was.kind)?.get(was.from)?.delete(was.to); if (now) novo.get(now.kind)?.get(now.from)?.add(now.to); });
  }
  let de = all.get(kind); if (!de) all.set(kind, de = new Map()); let set = de.get(from);
  if (!set) { if (de.size >= MUITAS) de.clear(); de.set(from, set = new Set(db.edges.by('from', `${kind}:${from}`).map((e) => e.to))); }
  return set;
}
