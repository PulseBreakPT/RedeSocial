// Vigia de segurança: repara em quem lê demais, em quem bate a muitas portas fechadas e em ataques à entrada.
// Só guarda contagens em memória. O alerta diz qual é a conta, nunca o que foi lido nem de que endereço.
import type { Db } from '../core/store';

export type SecuritySignal = { kind: 'leitura' | 'recusas'; user: string; count: number } | { kind: 'entrada' | 'sondagem'; count: number };
export const WATCH = { window: 10 * 60_000, reads: 1000, denied: 100, logins: 30, probes: 40 } as const;

/** Registos com dono que saem numa resposta. Listas públicas da aplicação (terras, capas, regras) não contam. */
export function recordIds(db: Db, value: unknown, seen: Set<string>, most: number) {
  const tables = [db.users, db.posts, db.comments, db.messages, db.chats, db.stories, db.events, db.groups, db.albums, db.capsules, db.media, db.reports, db.opsRecords];
  const stack: unknown[] = [value];
  while (stack.length && seen.size < most) {
    const v = stack.pop(); if (typeof v !== 'object' || v === null) continue;
    if (Array.isArray(v)) { for (const k of v) stack.push(k); continue; }
    const id = (v as { id?: unknown }).id;
    if (typeof id === 'string' && !seen.has(id) && tables.some((t) => t.has(id))) seen.add(id);
    for (const k of Object.values(v)) if (typeof k === 'object') stack.push(k);
  }
}

interface Row { until: number; ids: Set<string>; denied: number; toldReads: boolean; toldDenied: boolean }
export function securityWatch(db: Db, alert: (s: SecuritySignal) => void, now = Date.now) {
  const rows = new Map<string, Row>(); let sweep = 0, login = { until: 0, n: 0, told: false }, probe = { until: 0, n: 0, told: false };
  const rowOf = (user: string) => {
    const t = now(); if (sweep <= t) { for (const [k, r] of rows) if (r.until <= t) rows.delete(k); sweep = t + 60_000; }
    let r = rows.get(user); if (!r || r.until <= t) rows.set(user, r = { until: t + WATCH.window, ids: new Set(), denied: 0, toldReads: false, toldDenied: false });
    return r;
  };
  return {
    /** Conta registos diferentes: voltar a abrir a mesma página não soma. */
    read(user: string, value: unknown) {
      const r = rowOf(user); if (r.toldReads) return;
      recordIds(db, value, r.ids, WATCH.reads);
      if (r.ids.size >= WATCH.reads) { r.toldReads = true; r.ids.clear(); alert({ kind: 'leitura', user, count: WATCH.reads }); }
    },
    /** Pedidos recusados ou a coisas que não existem para esta conta: o rasto de quem anda a trocar números. */
    denied(user: string) { const r = rowOf(user); r.denied++; if (r.denied >= WATCH.denied && !r.toldDenied) { r.toldDenied = true; alert({ kind: 'recusas', user, count: r.denied }); } },
    /** Tentativas de entrar travadas pelos limites, somadas de todos os endereços. */
    /** Alguém a bater a portas-isco (/.env, /.git, wp-login): sondagem de robô. Não guarda endereço. */
    probe() { const t = now(); if (probe.until <= t) probe = { until: t + WATCH.window, n: 0, told: false }; probe.n++; if (probe.n >= WATCH.probes && !probe.told) { probe.told = true; alert({ kind: 'sondagem', count: probe.n }); } },
    login() { const t = now(); if (login.until <= t) login = { until: t + WATCH.window, n: 0, told: false }; login.n++; if (login.n >= WATCH.logins && !login.told) { login.told = true; alert({ kind: 'entrada', count: login.n }); } },
  };
}

/** Rota sem identificadores, para os registos internos. */
export const routeOf = (path: string) => /^\/api\/(?:rpc|auth|oauth)\/\w+/.exec(path)?.[0] ?? `/${path.split('/')[1]?.slice(0, 40) ?? ''}`;
/** O que falhou e onde. A mensagem do erro fica de fora: pode trazer dados de pessoas. */
export function internalFault(e: unknown, path: string, ref: string) {
  const err = e instanceof Error ? e : undefined, code = (e as { code?: unknown } | undefined)?.code;
  const where = (err?.stack ?? '').split('\n').filter((l) => /^\s+at .*:\d+:\d+\)?$/.test(l)).slice(0, 4).map((l) => l.trim().slice(0, 200));
  return JSON.stringify({ ref, rota: routeOf(path), erro: err?.name ?? typeof e, ...(typeof code === 'string' && /^\w{1,40}$/.test(code) && { codigo: code }), onde: where });
}
